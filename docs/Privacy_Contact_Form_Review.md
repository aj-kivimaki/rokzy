# Privacy notice and contact form: review record

> **Status: internal review document. Not shown to visitors.** The privacy notice is
> published at `/fi/tietosuoja` and `/en/privacy` (copy:
> `src/features/privacy/data/privacyNotice.ts`). The short note under the contact form
> (`contact.privacyNote` in the locale files) is unchanged. The notice is the initial
> production version, to be reviewed with the company's founder before the public
> launch on 4 January 2027.
>
> The notice states confirmed company information (A) and verified implementation
> behaviour (B) as facts. Provider details based only on published documentation (C)
> are worded with a qualifier ("according to…", "may"). Open questions (D) are kept
> **here only**; they are not shown on the page and do not block publication. The
> privacy pages stay `noindex` (`contentStatus: 'placeholder'` for `privacy` in
> `src/seo/pageMetadata.ts`) until the company approves the notice after the review.

## A. Confirmed company information and operational practices

Confirmed by the company (December 2026).

**Controller**

- **ROKZY EVENTS OY**, osakeyhtiö (limited company). Business ID **3659458-4**.
  Domicile **Joutsa**. Website **www.rokzyevents.com**.
- Privacy questions and requests: the **website contact form** is the preferred
  channel; **rokzyevents@gmail.com** is offered as an alternative. The notice does not
  say the form is the only channel.
- A company postal address exists, but the company does **not** want it used for privacy
  correspondence. It is deliberately **not** in the notice.

**Legal bases (intended by the company)**

- Legitimate interests (GDPR art. 6(1)(f)): general enquiries, customer
  communication, business-related enquiries, preventing spam and abuse of the form.
- Pre-contractual steps and contract (art. 6(1)(b)): service and booking enquiries,
  checking availability, arranging and providing services, managing the customer
  relationship and fulfilling the contract.
- Not based on consent. The confirmation email is part of handling the enquiry, not
  marketing. No formal legitimate-interest assessment has been completed yet (see D).

**Retention practice (intended by the company; manual, not automated)**

- Ordinary enquiries: kept as long as relevant to handling the enquiry or legitimate
  business needs.
- Stored emails are reviewed periodically, with an **annual review** as the intended
  routine. Data no longer needed is deleted or anonymised.
- Booking and customer relationship information may be kept longer for a justified
  contractual, legal or business reason.
- Deletion requests are handled under the GDPR; they do not override legal retention
  obligations.
- No fixed retention period (no "12 months") and no indefinite retention are promised.

**Email**

- `rokzyevents@gmail.com` is an ordinary **free Gmail account**, **not** Google
  Workspace. It receives and handles enquiries and the notification emails.

**Brevo** is used **only** for the two contact-form emails (company notification,
visitor confirmation). Not for marketing, newsletters or contact lists.

**Analytics:** Netlify Web Analytics is **not enabled**. No marketing pixels or
third-party analytics scripts.

**Netlify Functions region:** **CMH (Ohio, US East)**, a Netlify site setting (not
visible in this repository). The company has decided to **keep CMH**; do not propose
changing it. **Akismet** stays enabled (company decision).

**Live & Lauteet: sales and information sharing**

- ROKZY EVENTS OY sells the Live & Lauteet service and handles the customer contract
  and invoicing.
- The service is provided by another individual, who owns the cottage, is the live
  performer, is not an owner of ROKZY EVENTS OY, and has a business/invoicing
  relationship with the company.
- Staged sharing:
  1. The customer sends an enquiry to ROKZY EVENTS OY through the contact form.
  2. The company first shares **only the requested date/time and relevant additional
     details** with the service provider.
  3. The service provider checks cottage and performance availability.
  4. If the service can be provided, further **necessary** customer contact details
     may be shared for the arrangements.
  5. The customer receives the service provider's personal phone number and the email
     address they use for business and performances.
  6. The customer may contact the service provider directly or continue with
     ROKZY EVENTS OY.
  7. ROKZY EVENTS OY remains responsible for selling and invoicing.
- The original contact-form message is **not** forwarded in full.
- The service provider's contact details are **not** published in the notice.
- The service provider's GDPR role is **not determined**. The notice describes the
  practice only and does not call the person a processor or a controller (see D).

## B. Technical facts verified in the implementation

| Data | Where | How long |
| --- | --- | --- |
| Name, email, phone (optional), subject, message, page language | **Netlify Forms**: stored as a form submission | **Not deleted by our code.** Stays until deleted in Netlify (UI or API). |
| Spam filtering | Netlify Forms (Akismet, see C). Flagged submissions go to a separate spam list. Honeypot rejections are dropped. | Spam-list entries stay until deleted. |
| Submission metadata (IP address, user agent, referrer) | Not stated in Netlify's Forms docs. Our code does not read any. | Unverified. The notice says Netlify "may process other technical data". |
| Same fields, rendered into two emails | **Brevo**, transactional email | Brevo's own practices (see C, D). |
| Validated copy of the submission | **Netlify Blobs**, store `contact-email-delivery`, region **`eu-central-1` (Frankfurt)** (`netlify/lib/contact/deliveryStore.ts`) | Deleted after successful processing (both emails accepted or given up on, normally seconds). Expired after 72 hours (`PENDING_MAX_AGE_MS`) by the hourly retry, plus up to one retry interval. |
| Delivery status (submission id, state, attempts, timestamps, Brevo message id, error code) | Netlify Blobs | No name, address, phone or message. Deleted by the daily `cleanup-contact-data` function once **more than 30 days** old and no pending copy exists. |
| Function logs | Netlify | Submission ids, error codes and Brevo message ids only (`netlify/lib/contact/log.ts`). |
| Emails in the company mailbox | Gmail | Company practice in A (manual annual review). |
| Language preference | Visitor's browser | `nf_lang` cookie (`fi`/`en`, one year, `SameSite=Lax`, `Secure` on HTTPS), renewed on each switch, and `localStorage` key `rokzy.language` (no expiry). Written only when the visitor uses the language switcher. |

Email contents (`netlify/lib/contact/templates/emails.ts`):

- **Company notification** (Finnish) to `COMPANY_NOTIFICATION_ADDRESS`: name, email
  (marked unverified), phone or "–", subject, form language, message, Netlify
  submission id. Reply-To is the visitor's address.
- **Visitor confirmation** (visitor's language) to the address entered in the form:
  greeting with the name, confirmation text, subject, a copy of the message. No phone.
  Reply-To is `EMAIL_REPLY_TO_ADDRESS`.

Other verified facts: no analytics code, third-party scripts, fonts, embeds, pixels or
social widgets in the site; server-side validation (shared Zod schema), Netlify spam
filter and honeypot; Brevo API key only in Netlify environment variables; no personal
data in application logs; HTTPS.

## C. Provider information from published documentation (not confirmed for the company's accounts)

| Provider | What the documentation says | How the notice words it |
| --- | --- | --- |
| Netlify | US company. Forms storage location **not verified**. | Functions in the US (Ohio) and Blobs in Frankfurt stated as facts. Forms: "may also be stored and processed outside the EU/EEA". |
| Akismet | Netlify's spam filters page (read December 2026): "all form submissions are filtered for spam using Akismet". The data sent and processing locations are **not** stated and not independently verified. | "According to Netlify's own documentation…"; data "may be sent"; "may be processed outside the EU/EEA". |
| Brevo | Published documentation describes EU-based hosting infrastructure. | "According to Brevo's published documentation…". Retention: "according to its own practices". |
| Google (Gmail) | Processing locations and the terms that apply to a free Gmail account used for business are not verified. | "Google may also process Gmail data outside the EU/EEA." |

Transfer safeguards are not named in the notice. It says visitors can ask for more
information about transfers and their safeguards; the company must be able to answer
such a request (see D).

## D. Items requiring company confirmation before the notice is final

These do **not** block publishing the current version. They are for the review with
the company.

| # | Item | Notes / effect on the notice |
| --- | --- | --- |
| 1 | **Legitimate-interest assessment** | Bases are agreed (A), but no formal balancing assessment exists. Document it; the notice wording can stay. |
| 2 | **Live & Lauteet service provider: GDPR role and documentation** | Processor, separate controller or joint controller is undecided. If a processor: a data processing agreement (art. 28) is needed. Otherwise: agree responsibilities in writing and, if needed, describe the role in the notice. Also covers data the customer gives to the provider directly. |
| 3 | **Legal basis and scope for sharing booking data with the service provider** | The notice ties the sharing to the booking purposes (art. 6(1)(b)) without naming a separate basis. Confirm the basis, which data are shared at each stage, and that the description is accurate. |
| 4 | **Netlify DPA / account agreement** | Accepted DPA, transfer mechanism (e.g. EU–US Data Privacy Framework, SCCs), Forms storage location, metadata and log retention. |
| 5 | **Brevo DPA / account agreement** | Contracting entity, DPA, data locations, sub-processors, log/content retention. |
| 6 | **Google / Gmail terms and processing details** | Which terms apply to a free consumer Gmail account used for business; processing locations; whether Google acts as processor or controller here. Consider whether a business mail service is preferred. |
| 7 | **Akismet** | Data transmitted by Netlify's integration; processing locations; transfer safeguards; whether Akismet acts for Netlify or the company. |
| 8 | **Remaining international transfer safeguards** | For every provider processing outside the EU/EEA (Netlify Functions in CMH is confirmed). Needed to answer the "more information about transfers" request the notice offers. |
| 9 | **Retention practices actually followed** | Confirm the annual email review, who does it, and whether it also covers Netlify Forms submissions (including the spam list) and Brevo logs. Nothing deletes Netlify Forms submissions automatically. |
| 10 | **Customer, booking and invoicing data** | The notice mentions data needed for arranging the service, the customer relationship and invoicing in general terms. Confirm the categories and whether accounting-law retention (legal obligation, art. 6(1)(c)) should be stated. |
| 11 | **Account access** | Who can access the Netlify, Brevo and Gmail accounts (e.g. the developer). Add to the recipients section if needed. |
| 12 | **Production email checklist** (`netlify/functions/README.md`) | No record in the repo. Confirms that the retry and clean-up functions run in production. |

After the review: update `privacyNotice.ts` (both languages and `updated`), this
document and the README open items, then set `contentStatus: 'ready'` for `privacy` if
the company wants the pages indexed.

## Data-subject rights (implementation notes)

Erasure has to cover Netlify Forms (manual deletion in the UI or API, including the
spam list), the Gmail mailbox, any data shared with the Live & Lauteet service
provider and, where possible, Brevo logs. Blobs data is removed automatically as
described in B. Legal retention obligations may prevent deletion of some booking or
invoicing data. The notice says identity may be verified where necessary.

## Abuse consideration

The confirmation email repeats the visitor's message to the address they entered.
Someone could therefore use the form to send text to a third party's address.
Netlify's spam filter and the honeypot reduce this. The sender is clearly
ROKZY EVENTS. If abuse appears, options are: rate limiting, removing the message
copy from the confirmation (this would change the requirement), or adding CAPTCHA
(deliberately not used now).
