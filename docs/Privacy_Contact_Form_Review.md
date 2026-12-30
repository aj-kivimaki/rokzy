# Privacy notice and contact form: review record

> **Status: internal review document.** The privacy notice is published at
> `/fi/tietosuoja` and `/en/privacy` (copy: `src/features/privacy/data/privacyNotice.ts`),
> and the short note under the contact form is final (`contact.privacyNote` in the
> locale files). The notice describes only what is verified below. Items under
> [Still requiring company confirmation](#still-requiring-company-confirmation) are
> left out of it or described as pending. The privacy pages stay `noindex` until those
> items are settled; then update the notice and its `updated` date, and set
> `contentStatus: 'ready'` for `privacy` in `src/seo/pageMetadata.ts`. A privacy
> professional may review the notice if the company wants.

This document separates three kinds of statements:

- **Verified implementation facts**: checked in this repository's code and tests.
- **Proposals**: suggestions that the company has **not** approved.
- **Unverified provider settings**: depend on Netlify or Brevo accounts, contracts or
  documentation that have not been checked.

## Confirmed company details

- Legal name: **ROKZY EVENTS OY**, company form **osakeyhtiö** (limited company).
- Website: **https://www.rokzyevents.com**.
- Privacy enquiries and requests: through the website contact form. The notice calls
  the form the easiest way to reach the company and says explicitly that it is not the
  only way to make a request. No email address is published in the notice:
  an internal address exists, but it has not been published as the company's contact
  address.

## Verified implementation facts

| Data | Where | How long |
| --- | --- | --- |
| Name, email, phone (optional), subject, message, page language | **Netlify Forms**: stored as a form submission | Not deleted by our code. Stays until deleted in Netlify (UI or API). |
| Spam filtering | Netlify Forms. Netlify's docs (spam filters page, read December 2026) state that "all form submissions are filtered for spam using Akismet". Flagged submissions are kept in a separate spam list. Honeypot rejections are dropped. **Not verified:** what data Netlify sends to Akismet and where Akismet processes it (the docs do not say). The notice states both parts separately. | Spam-list entries stay until deleted. |
| Submission metadata (IP address, user agent, referrer) | Netlify's Forms docs **do not state** which metadata is stored. Our code does not read any. | Unverified. The notice only says Netlify "may process other technical data related to the submission". |
| Same fields, rendered into two emails | **Brevo**, transactional email | See Brevo below (unverified). |
| Validated copy of the submission | **Netlify Blobs**, store `contact-email-delivery`, region `eu-central-1` | Deleted once both emails are accepted or given up on (normally seconds). Expired after 72 hours by the hourly retry, plus up to one retry interval. Exceptions: an active claim or an unreadable copy is looked at again in the next run. |
| Delivery status (submission id, state, attempts, timestamps, Brevo message id, error code) | Netlify Blobs | No name, address, phone or message. Deleted by the daily `cleanup-contact-data` function once more than 30 days old and no pending copy exists. |
| Function logs | Netlify | Submission ids, error codes and Brevo message ids only. Never names, addresses or message text (`netlify/lib/contact/log.ts`). |
| Emails in the company mailbox | The company's email provider | Company practice (not decided). |
| Language preference | Visitor's browser | `nf_lang` cookie (`fi`/`en`, `Max-Age` one year, `SameSite=Lax`, `Secure` on HTTPS), renewed on each switch, and `localStorage` key `rokzy.language` (no expiry). Written only when the visitor uses the language switcher. If only the `localStorage` value exists, it is copied into the cookie on the next visit. |

Email contents (`netlify/lib/contact/templates/emails.ts`):

- **Company notification** (Finnish) to `COMPANY_NOTIFICATION_ADDRESS`: name, email
  (marked unverified), phone or "–", subject, form language, message, Netlify
  submission id. Reply-To is the visitor's address.
- **Visitor confirmation** (visitor's language) to the address entered in the form:
  greeting with the name, confirmation text, subject, a copy of the message. No phone.
  Reply-To is `EMAIL_REPLY_TO_ADDRESS`.

Other facts used in the notice:

- No analytics code, third-party scripts, fonts, embeds, pixels or social widgets are
  loaded by the site. Social links are currently empty.
- Server-side validation (shared Zod schema), Netlify spam filter and honeypot, API key
  only in Netlify environment variables, no personal data in application logs.
- The site is served over HTTPS (`https://www.rokzyevents.com`; `PUBLIC_SITE_URL` must
  be `https`).
- Netlify is a US company. Netlify Blobs data for this site is stored in
  `eu-central-1` (set in `deliveryStore.ts`).

## Legal basis (proposal, used cautiously in the notice)

**Not formally approved by the company.** The notice uses this proposal, because it
matches the actual purposes and no consent is collected:

- Responding to enquiries, customer communication, spam prevention and operating the
  form: legitimate interest (GDPR art. 6(1)(f)).
- Enquiries about bookings and services: steps taken at the data subject's request
  before entering into a contract, or performance of a contract (art. 6(1)(b)).
- The confirmation email is part of handling the request; it is not marketing.

The notice says explicitly that the processing is not based on consent. The company
must confirm these bases (see below).

## Proposals not approved

- Retention: delete enquiries 12 months after the matter is closed, unless a contract
  requires longer retention. **Proposal only. Not used in the notice.**
- A regular routine to export and delete Netlify Forms submissions (Netlify's own
  docs recommend this for personal data).

## Still requiring company confirmation

| Item | Status | Where it affects the notice |
| --- | --- | --- |
| Business ID (Y-tunnus) | Missing | Controller section: add when supplied. |
| Postal address | Missing | Controller section: add when supplied. |
| Published contact email for privacy requests (optional) | Not published | Controller and rights sections. |
| Legal basis confirmation | Proposal above, not approved | Legal basis section. |
| Retention period for Netlify Forms submissions | Not decided; nothing deletes them automatically | Retention section says "not decided yet". |
| Retention period for the company mailbox | Not decided | Retention section says "not decided yet". |
| Company email provider and its processing location | Unknown | Recipients and transfers sections. |
| Brevo: contracting entity, DPA, data locations, sub-processors, log/content retention | Not verified (Brevo's legal pages could not be read automatically) | Retention and transfers sections say "still being checked". |
| Akismet (used by Netlify for spam filtering): data sent, processing location, transfer safeguards | Not verified (Netlify's docs only state that Akismet is used) | Data section says this is not verified yet; transfers section lists it as still being confirmed. |
| Netlify: DPA accepted, transfer mechanism (EU–US Data Privacy Framework and/or SCCs), Forms storage location, function region, metadata and log retention | Not verified | Transfers section says "still being confirmed". |
| Whether Netlify Web Analytics is enabled | Unknown (required by the spec, not visible in code) | If enabled, add a short analytics paragraph. Netlify Web Analytics is not mentioned now. |
| Whether enquiries are shared with the venue (e.g. Live & Lauteet) or other parties (accountant, partners) | Unknown | Recipients section: add any such recipients. |
| Who has access to the Netlify, Brevo and mailbox accounts (e.g. the developer) | Unknown | Recipients section, if needed. |
| Production email checklist run (`netlify/functions/README.md`) | No record in the repo | Confirms that the retry and clean-up functions run in production. |

When these are settled, update `privacyNotice.ts` (both languages and `updated`), this
document, and the README open items.

## Data-subject rights (implementation notes)

Erasure has to cover Netlify Forms (manual deletion in the UI or API, including the
spam list), the company mailbox and, where possible, Brevo logs. Blobs data is removed
automatically as described above. The notice says identity may be verified where
necessary.

## Abuse consideration

The confirmation email repeats the visitor's message to the address they entered.
Someone could therefore use the form to send text to a third party's address.
Netlify's spam filter and the honeypot reduce this. The sender is clearly
ROKZY EVENTS. If abuse appears, options are: rate limiting, removing the message
copy from the confirmation (this would change the requirement), or adding CAPTCHA
(deliberately not used now).
