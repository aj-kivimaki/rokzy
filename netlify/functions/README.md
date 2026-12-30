# Netlify Functions: contact form email

```text
Browser ──POST /fi (urlencoded)─▶ Netlify Forms ──spam filter + honeypot──▶ verified submission
                                                                              │
                                   submission-created (event function) ◀──────┘
                                      │ Zod validation, dedup via Netlify Blobs
                                      ├──▶ Brevo: company notification
                                      └──▶ Brevo: visitor confirmation
retry-contact-emails (hourly) ──▶ resends emails Brevo has not yet accepted
cleanup-contact-data (daily)  ──▶ deletes delivery records no longer needed (30 days)
```

| File                                 | Role                                                             |
| ------------------------------------ | ---------------------------------------------------------------- |
| `submission-created.mts`             | Event function. Netlify invokes it for each verified submission. |
| `retry-contact-emails.mts`           | Scheduled function (`@hourly`). Retries failed sends.            |
| `cleanup-contact-data.mts`           | Scheduled function (`@daily`). Retention clean-up of Blobs.      |
| `../lib/contact/processSubmission`   | Validation, dedup claims, sending, retry, expiry (all logic).    |
| `../lib/contact/deliveryStore`       | Netlify Blobs records, plus an in-memory twin for tests.         |
| `../lib/contact/cleanup`             | Deletes delivery records past retention (see below).             |
| `../lib/contact/brevoProvider`       | Brevo SDK adapter (`EmailProvider` interface) and error mapping. |
| `../lib/contact/templates/`          | HTML and plain-text emails, escaping.                            |
| `../lib/contact/config`              | Environment variable validation.                                 |
| `src/features/contact/contactSchema` | Zod schema shared with the React form.                           |

There is **no public endpoint** that sends email. The browser only posts to Netlify
Forms. Netlify signs event invocations and verifies the signature before it invokes
the function.

## Netlify behaviour this relies on

Checked against Netlify docs and the `@netlify/functions` 6.2 types (December 2026):

- **Event trigger by file name.** Netlify's current docs describe a typed
  `formSubmitted` handler. Its event type (`FormSubmittedEvent`) contains only `data`
  and **no submission id**, so it cannot support id-based deduplication. The function
  therefore uses the legacy file-name convention (`submission-created`). The docs say
  this convention "continues to work". The body is `{ payload: { id, form_name, data, … } }`.
  Only `id`, `form_name` and `data` are used. If `id` is ever missing, a SHA-256
  hash of the submitted fields is used as the dedup key, and `submission.missing_id`
  is logged. **Confirm the payload shape in the first production test** (below).
- **Verified submissions only.** The event fires when "a form submission is verified".
  Submissions flagged as spam stay in the Forms → Spam list. Honeypot rejections are
  dropped by Netlify entirely. The function still re-checks the honeypot and
  re-validates the data.
- **Retries are not documented** for event functions. Nothing here assumes Netlify
  retries. A non-2xx response is returned on delivery failure in case it does, and
  the dedup records make a retry safe. Actual retries are done by the scheduled
  function.
- **Static form blueprint.** Netlify detects forms in deployed HTML. The React form is
  client-rendered, so `index.html` contains a hidden `<form name="contact"
data-netlify="true" netlify-honeypot="bot-field">` whose field names must match the
  React form. A unit test (`contactBlueprint.test.ts`) and an e2e test (against
  `dist/index.html`) enforce this. Submissions are posted to `/`, which is the static
  `index.html`.

## Duplicate protection

Brevo's `sendTransacEmail` has no idempotency key, so deduplication uses durable
records in Netlify Blobs: store `contact-email-delivery`, site-wide, region
`eu-central-1`, strong consistency.

- `delivery/<submissionId>/notification` and `delivery/<submissionId>/confirmation`:
  one record per email: `state` (`sending` | `sent` | `failed` | `abandoned`),
  `attempts`, `messageId`, `lastError` and timestamps. **No personal data.** Deleted
  after 30 days by the daily clean-up (see [Retention clean-up](#retention-clean-up)).
- Before sending, an invocation **claims** the email with a conditional write
  (`onlyIfNew` / `onlyIfMatch` ETag). Two concurrent invocations cannot both claim it.
  A claim lasts 2 minutes (`LEASE_MS`) and carries a random `claimId`.
- An email is marked `sent` **only after Brevo accepts it**. Acceptance means Brevo
  has queued the email. It does not mean the email reached the inbox.
- The result (`sent` / `failed` / `abandoned`) is written **only if the invocation
  still owns its claim** (`onlyIfMatch` with the ETag of its own claim write). An
  invocation that outlived its lease, after another one took over, logs
  `email.claim_lost` and leaves the newer record alone. Each claim has a unique
  `claimId`, so its record, and therefore its ETag, is unique: an old ETag can never
  match a later record that happens to have the same content. How production Blobs
  computes ETags is not documented. The local test server uses an MD5 of the content,
  so the tests cover the strictest case. Ownership relies on `claimId`, not on how
  ETags are generated.
- The two emails of a submission are processed with `Promise.allSettled`, so a storage
  error on one never cuts the other off mid-send.
- Because each email has its own record, a failed confirmation never causes the
  notification to be resent, and vice versa.
- The Brevo SDK's own retries are disabled (`maxRetries: 0`), because an SDK retry
  after a timeout could send a duplicate that the records would not know about.

**Remaining duplicate risk (accepted):** if an invocation dies, stalls past its lease,
or cannot write to Blobs after Brevo accepted an email, the claim expires and that
email is sent again. This is at-least-once delivery, not exactly-once. A rare duplicate
is preferred to a lost enquiry. A failed write after acceptance is logged as
`email.record_failed` with Brevo's `messageId`.

### Known limitations

- **At-least-once, never exactly-once.** A crash or timeout after Brevo accepted an
  email but before its `sent` record is stored leads to a duplicate once the claim's
  lease expires. Brevo offers no idempotency key that could prevent this.
- **Blobs client retries can exceed the execution budget.** `@netlify/blobs` retries
  failed requests itself (on 429, 5xx and network errors, several times with a delay
  of a few seconds). While Blobs or the network is degraded, a single storage call can
  therefore take longer than the function's execution limit, and the 20-second retry
  budget is only checked before each read, expiry and delivery, not during a
  storage call. The invocation is then stopped without logging `email.record_failed`;
  its claim expires and the email is retried (and, if Brevo had already accepted it,
  sent again). These retries are deliberately left as
  they are.
- **An ambiguous conditional write delays a claim.** If a claim write succeeds but its
  response is lost, the client's retry of the same conditional write is rejected, and
  the invocation treats the email as claimed by someone else. The claim then belongs
  to no running invocation, so the email waits until its lease has expired and the
  next hourly retry sends it. An ambiguous result write is harmless, but logs a
  misleading `email.claim_lost`.
- **Atomicity is Netlify's guarantee.** The local Blobs server used in tests does not
  make parallel conditional writes atomic, so the race tests step through
  interleavings explicitly. That two concurrent conditional writes cannot both succeed
  in production is not tested locally.

## Failure handling

| Case                                      | Behaviour                                                                                                                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Notification OK, confirmation fails       | Notification `sent`, confirmation `failed`. Only the confirmation is retried.                                                                      |
| Confirmation OK, notification fails       | Mirror image of the above.                                                                                                                         |
| Brevo unavailable / timeout / 5xx / 429   | Both `failed`. Retried hourly.                                                                                                                     |
| Invalid sender, bad API key (400/401/403) | `failed` with `lastError` such as `rejected:invalid_parameter` or `unauthorized`. Retried hourly, so it recovers once the configuration is fixed.  |
| Missing/invalid env variables             | Nothing is claimed and no attempts are used. `email.config_invalid` lists the variable **names**. Retried hourly once fixed.                       |
| Duplicate event                           | Emails already `sent` are skipped. `in-progress` claims are respected.                                                                             |
| Invalid payload / failed validation       | No email. Returns 200, because a retry cannot fix it. `submission.invalid` logs the failing **field names** only.                                  |
| Honeypot filled                           | No email.                                                                                                                                          |
| Netlify Blobs unavailable                 | Returns 500 and logs `submission.processing_error`. No email is sent without a dedup record.                                                       |
| Blobs write fails after a send            | `email.record_failed` (with `messageId` if Brevo accepted). Returns 500. The claim stays `sending` and is retried after its lease (at-least-once). |

**Retry limits.** Each email gets `MAX_ATTEMPTS` = 5 tries: the first, then hourly
retries. After that it is marked `abandoned` and `email.abandoned` is logged at error
level. Submissions still pending after 72 hours (`PENDING_MAX_AGE_MS`) are abandoned
as well. Expiry also uses conditional writes: an email whose claim is still active, or
whose record changed in the meantime, is not abandoned. The submission is then kept
and `retry.expiry_deferred` is logged; the next run looks at it again.

**Expiry without an ETag.** If an expired email's record is read without an ETag (and
has no active claim), it cannot be changed safely, because an unconditional write
could overwrite a newer claim. The record is then left as it is: it keeps its state
(for example `failed`) and is **not** marked `abandoned`. `email.claim_missing_etag` is
logged as a warning and `email.expired_record_unchanged` at error level, with the
attempt count and the last error code. `email.abandoned` is not logged, because it
always means the record says `abandoned`. The stored submission copy is still deleted,
so no further retries happen. The email was not sent and needs the same follow-up as
an abandoned one.

**Scheduled retry limits.** Netlify runs scheduled functions only on the published
production deploy (not on deploy previews), with a 30-second execution limit. Each run
works in two passes:

1. **Expiry first.** All pending copies are read (a few in parallel). Submissions older
   than 72 hours are expired, oldest first. This pass only uses Netlify Blobs: it
   never sends and does not load the email configuration, so neither slow Brevo
   requests nor `email.config_invalid` can keep an expired copy stored.
2. **Then retries,** oldest `receivedAt` first, with the submission id as tie-breaker.
   The order therefore never depends on how Netlify Blobs lists keys.

No new expiry or delivery starts after 20 seconds (`RETRY_TIME_BUDGET_MS`). The check
runs directly before each delivery, so a delivery that starts (claims plus one Brevo
request of at most 8 seconds) still ends within the limit, and no claim or attempt is
used for a submission that is not started. `retry.budget_exhausted` logs how many were
left; they are handled in the next hourly run. A stored copy that cannot be read is
logged as `retry.processing_error` and skipped, so it cannot block the rest. Because
every retry uses up one attempt, a submission that keeps failing leaves the front of
the queue after at most `MAX_ATTEMPTS` runs. Already accepted emails are never resent
by a retry.

**Known limit:** every run first reads all pending copies. With a very large backlog
(roughly 3,000 or more at typical Blobs latency), reading alone can use the whole
budget; that run then expires and retries nothing, logs `retry.budget_exhausted`, and
the backlog has to be cleared by hand. The enquiries stay in Netlify Forms.

**Stored submission copy.** To be able to retry, the function stores the validated
submission at `pending/<submissionId>` before sending. It is **deleted as soon as both
emails are accepted** (normally within seconds), or when they are abandoned or expire. It is
kept for at most about 72 hours plus one retry interval. Exceptions are an active claim
(`retry.expiry_deferred`, looked at again in the next run) and a copy that cannot be
read (`retry.processing_error`). **No enquiry is discarded.**
The original submission always stays in Netlify Forms, independently of email.

## Retention clean-up

`cleanup-contact-data` runs once a day (`@daily`, i.e. midnight UTC) on the published
production deploy and deletes **delivery records** (`delivery/<id>/<kind>`) that are no
longer needed. After a submission's pending copy is gone, its records are no longer
used for retries; they only stop a late duplicate `submission-created` event from
resending an email. That protection is not needed for long.

A delivery record is deleted only if **all** of these hold, checked per record:

- it has the shape the delivery logic writes: a known `state`, an integer `attempts`
  and an `updatedAt` in `toISOString()` format;
- its `updatedAt` is **more than 30 days** old (`DELIVERY_RETENTION_MS`); exactly 30
  days is kept;
- **no `pending/<id>` exists** for its submission. This is checked last, directly
  before the delete. While a pending copy exists, its records are kept however old
  they are, so retries and duplicate protection work exactly as before.

Anything that cannot be evaluated safely is left untouched and looked at again the
next day: a malformed record (`cleanup.record_malformed`), an unreadable record or
pending copy, or a failed delete (`cleanup.processing_error`). Pending copies are
never deleted by the clean-up: the submission and retry functions own them (above).
The clean-up never sends email and never loads the email configuration. It runs in
its own function, so a failure there cannot affect submissions or retries. Like the
retry, it starts no new submission after 20 seconds (`cleanup.budget_exhausted`);
the rest wait for the next day. Each run ends with `cleanup.finished` (`count` =
records deleted); each deleted record is logged as `cleanup.record_deleted` with the
submission id and email kind only.

**Remaining duplicate risk (accepted):** the Blobs client has no conditional delete.
The clean-up reads a record, then checks for a pending copy, then deletes the record;
nothing stops another writer in between. If a duplicate `submission-created` event for
the submission arrives more than 30 days after its last delivery change, it can race
with that sequence anywhere between the clean-up's reads and its delete: if it writes
its pending copy after the pending check, or claims the record after the clean-up read
it, the delete removes a record the event relies on, and that email is sent again
(directly, or by the next hourly retry). The window is the few milliseconds of those
reads, and Netlify does not document event retries at all, so this is not expected in
practice. It is the same at-least-once trade-off as above.

Retention of the other contact data (Netlify Forms submissions, Brevo logs) is not
handled by code; see `docs/Privacy_Contact_Form_Review.md`.

### Admin runbook: finding and recovering failed sends

1. **Find failures.** Netlify → Logs → Functions → `submission-created` /
   `retry-contact-emails`. Search for `email.failed`, `email.abandoned`,
   `email.expired_record_unchanged`, `email.record_failed`, `email.config_invalid` or
   `submission.processing_error`.
   (`email.claim_lost` is a warning: a slower invocation was overtaken, which can mean
   a duplicate email was sent, or after an ambiguous write is a false alarm.
   `retry.expiry_deferred` means expiry was deferred because an active claim or a
   concurrent record change prevented safe expiry. `cleanup.*` events come from the
   daily retention clean-up and never concern sending.) Each entry has the
   Netlify submission id (`submission`), the email kind and an error code. Entries
   never contain names, addresses or message text.
2. **Read the code.** `unauthorized` / `forbidden`: check `BREVO_API_KEY`, and check
   whether Brevo's "authorised IPs" restriction is on (it must be off for Netlify).
   `rejected:*`: check the sender address and domain authentication in Brevo.
   `rate_limited` / `server_error` / `timeout` / `network`: transient; the hourly retry
   usually resolves these. `config_invalid`: set the listed variables, then redeploy
   so functions pick them up.
3. **Find the enquiry.** Netlify → Forms → `contact` → find the submission
   (the CSV export includes the id). The submission is there regardless of email
   status.
4. **Recover.**
   - _Notification abandoned_: the company has not been told about the enquiry.
     Handle it from Netlify Forms and reply to the visitor directly.
   - _Confirmation abandoned_: the visitor got no automatic confirmation. Reply
     personally if appropriate.
   - `email.expired_record_unchanged` is handled exactly like `email.abandoned` for
     the same email kind. Only the stored delivery record differs (it keeps its
     previous state).
   - Brevo → Transactional → Logs shows what Brevo accepted, bounced or blocked. Filter
     by tag `contact-notification` / `contact-confirmation`, or search by `messageId`
     from `email.sent` logs.
5. **No manual resend tool exists** (by design: no endpoint that sends email). Once
   an email is abandoned, follow up by hand from the Netlify Forms entry. If needed
   later, a resend tool can be added that reads the submission from the Netlify Forms
   API by id.

## Configuration

See [`/.env.example`](../../.env.example). Set the variables in Netlify → Site
configuration → Environment variables, with the **Functions** scope, and mark
`BREVO_API_KEY` as a secret. Redeploy after changing them.

## Manual setup before production (not done in code)

**Netlify**

1. Forms → **Enable form detection**, then redeploy. Check that the `contact` form
   appears under Forms.
2. Set the environment variables above.
3. Leave Netlify's built-in form email notifications **off** for `contact`, or the
   company gets two notifications.
4. Netlify Blobs needs no setup. The store is created on first write.

**Brevo** (domain owner)

1. Create the Brevo account. Check that Brevo's DPA is accepted. See
   `docs/Privacy_Contact_Form_Review.md`.
2. Senders, Domains & Dedicated IPs → **Domains** → add the sending subdomain, for
   example `mail.<production-domain>`.
3. Add **exactly the DNS records that Brevo's dashboard shows** for that domain:
   typically a Brevo verification TXT record, DKIM record(s) and a DMARC record. No
   values are invented here. Do **not** change existing records for the main domain,
   and keep its existing SPF record. Using a subdomain keeps Brevo's records separate
   from the main domain's mail setup.
4. Wait for Brevo to show the domain as authenticated. Then add the sender
   `ROKZY EVENTS <noreply@mail.<production-domain>>`.
5. Create an API key (SMTP & API → API keys). Keep the "authorised IPs" restriction
   off: Netlify Functions have no fixed outgoing IP.

## Production verification (required; not covered by automated tests)

Automated tests use a mock provider and never send email. Passing them **does not**
show that production email works. After the Brevo and Netlify setup:

1. Submit the live form once in Finnish and once in English, using addresses you
   control.
2. Check: the notification arrives at `COMPANY_NOTIFICATION_ADDRESS`, and replying
   reaches the visitor address. The confirmation arrives in the right language with
   the subject and message. The HTML renders on desktop and mobile clients. The plain
   text part is readable.
3. Check the function logs: two `email.sent` entries per submission, and **no**
   `submission.missing_id`. That confirms Netlify still sends `payload.id`.
4. Check the Blobs store: no `pending/` entries remain.
5. Check the logs of `cleanup-contact-data` the next day: one `cleanup.finished`
   entry (`count` 0 until records are older than 30 days) and no
   `cleanup.processing_error`.
6. Optional failure drill: set an invalid `BREVO_API_KEY`, redeploy and submit. You
   should see `email.failed` with `unauthorized`. Restore the key, redeploy, and check
   that the next hourly retry sends both emails. Scheduled retries run only on the
   published production deploy, not on deploy previews.

## Tests

`npm test` runs `netlify/**/*.test.ts` in the Node environment with
`createMemoryDeliveryStore` and `createMockProvider` (see `lib/contact/testSupport.ts`).
`cleanup.test.ts` covers the retention rules, also against the production Blobs
adapter, and `../cleanupContactData.test.ts` the scheduled function.
`deliveryStore.test.ts` and `deliveryRaces.test.ts` also run against the production
Blobs adapter on a local `BlobsServer` (`startLocalBlobs`). The local server does not
make parallel conditional writes atomic, so race tests interleave steps explicitly.
Atomicity under real concurrency is Netlify's guarantee and is not covered locally.
