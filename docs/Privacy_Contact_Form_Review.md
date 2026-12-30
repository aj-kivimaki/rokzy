# Privacy notice: changes required for the contact form

> **Status: internal review document, not privacy-notice copy.** Nothing here is
> published. The privacy pages (`/fi/tietosuoja`, `/en/privacy`) are still
> placeholders. The final notice must be written and approved by ROKZY EVENTS (and
> checked by a privacy professional if needed) before launch. The short note under the
> contact form is also a marked `[PLACEHOLDER]` until then.

## What the implementation actually processes

| Data                                    | Where                                                    | How long                                                                                                                                  |
| --------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Name, email, phone (optional), subject, message, page language | **Netlify Forms**: stored as a form submission       | Until deleted. Netlify sets no automatic retention period. **Decision needed.**                                                           |
| Submission metadata (e.g. IP address, user agent, referrer) | Netlify Forms (collected by Netlify; not used by our code) | Same as above. **Confirm with Netlify's documentation which metadata is stored.**                                                         |
| Same fields, rendered into two emails   | **Brevo** (transactional email): sent to the company and to the visitor | Brevo keeps transactional logs and may keep content for a period. **Verify in Brevo's documentation / account settings.**                   |
| Validated copy of the submission        | **Netlify Blobs** (`eu-central-1`), only while emails are pending | Deleted once both emails are accepted (normally seconds). At most about 72 hours on repeated failure.                                    |
| Delivery status (submission id, state, Brevo message id, error code) | Netlify Blobs                                            | No direct personal data. Deleted automatically 30 days after the last change, once no pending copy exists (daily `cleanup-contact-data` function).                                               |
| Function logs                           | Netlify                                                  | Contain submission ids and error codes only; never names, addresses or message text.                                                      |
| Emails in the company mailbox           | The company's email provider                             | Company practice. **Decision needed.**                                                                                                    |
| Language preference                     | Visitor's browser: `nf_lang` cookie (`fi`/`en`) and `localStorage` | Set only when the visitor switches language; the cookie lets Netlify redirect `/`. Must be mentioned in the notice (cookie-banner assessment is a separate open item). |

## Items the privacy notice must cover

1. **Controller**: ROKZY EVENTS' legal name, business ID and contact details.
   _Client to supply._
2. **Purpose**: answering enquiries sent through the contact form and sending the
   automatic confirmation. No marketing use. No newsletter (not implemented).
3. **Legal basis**: proposal for the company to confirm:
   - Enquiries about services or bookings: steps at the data subject's request
     before entering a contract (GDPR art. 6(1)(b)).
   - Other enquiries: legitimate interest in answering messages sent to the
     company (art. 6(1)(f)).
   - The confirmation email is part of handling the request; it is not marketing.
4. **Recipients / processors**:
   - **Netlify, Inc.** (hosting, Netlify Forms, Functions, Blobs, logs). US company.
     Check Netlify's DPA and its transfer mechanism (EU–US Data Privacy Framework
     and/or Standard Contractual Clauses) and **accept the DPA** for the account.
   - **Brevo** (Sendinblue SAS, France, as commonly stated; **verify the current legal
     entity**). Transactional email. Brevo was chosen for EU data storage.
     **Verify from Brevo's current DPA and sub-processor list** where data is stored
     and whether any sub-processors are outside the EU. Do **not** state that all
     processing happens in the EU unless the DPA confirms it. Accept the DPA in the
     Brevo account if it is not part of the terms automatically.
   - The company's own email provider (receives notifications).
5. **International transfers**: describe the actual transfers and safeguards after
   reviewing both DPAs. Netlify is US-based, so at least that transfer must be
   described.
6. **Retention**: **not decided**. Needs decisions for (a) Netlify Forms submissions
   (Netlify recommends regular export and deletion), (b) notification emails in the
   company mailbox, (c) Brevo logs. Delivery-status records are deleted
   automatically after 30 days. Proposal for discussion: delete enquiries 12 months
   after the matter is closed, unless a contract requires longer retention.
7. **Data-subject rights**: access, rectification, erasure, restriction, objection
   (for legitimate-interest processing), and the right to complain to the Finnish
   supervisory authority (Tietosuojavaltuutetun toimisto). Erasure has to cover
   Netlify Forms (manual deletion in the UI/API), the company mailbox and, where
   possible, Brevo logs.
8. **Voluntariness**: name, email, subject and message are needed to answer; phone is
   optional.
9. **Automated decisions**: none.
10. **Security**: HTTPS. Spam filtering (Netlify) and honeypot. Server-side
    validation. API keys only in Netlify environment variables. No personal data in
    application logs.

## Verification status

The Brevo legal pages (terms/DPA, GDPR, privacy policy) could not be read
automatically while this was prepared: they render client-side, or block automated
access. **Nothing about Brevo's data locations, sub-processors, DPA mechanism or log
retention has been verified here.** Check these items manually in Brevo's legal
documentation and the account's security/GDPR settings before writing the notice.

## Abuse consideration

The confirmation email repeats the visitor's message to the address they entered.
Someone could therefore use the form to send text to a third party's address.
Netlify's spam filter and the honeypot reduce this. The sender is clearly
ROKZY EVENTS. If abuse appears, options are: rate limiting, removing the message
copy from the confirmation (this would change the requirement), or adding CAPTCHA
(deliberately not used now).
