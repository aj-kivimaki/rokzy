# Netlify Functions

Not implemented yet. Planned for the **form/email stage**.

## Planned: sender confirmation email

Netlify Forms receives contact submissions and notifies the company. Netlify Forms
cannot send the custom confirmation email to the visitor, so a function will:

1. Be triggered by the verified Netlify Forms `submission-created` event
   (not a public endpoint the browser calls directly).
2. Re-validate the payload server-side with the same Zod schema as the client.
3. Skip submissions Netlify has flagged as spam; honour the honeypot field.
4. HTML-escape all user input before inserting it into the email template.
5. Use the Netlify submission ID as an idempotency key so retries do not send
   duplicate confirmations (via the provider's idempotency-key support if it has
   one, otherwise a small Netlify Blobs record – decide together with the provider).
6. Send through an `EmailProvider` adapter interface, so the provider (not yet
   selected) can be plugged in without touching the function logic.
7. Only report success once the provider confirms acceptance.

Credentials live in Netlify environment variables only (see `/.env.example`).
Automated tests use a mock provider and never send real email.
