import enCommon from '../../../../src/i18n/locales/en/common.json';
import fiCommon from '../../../../src/i18n/locales/fi/common.json';
import type { ContactSubmission } from '../../../../src/features/contact/contactSchema';
import type { Language } from '../../../../src/i18n/languages';
import { BRAND_NAME, COLORS, SLOGAN, subjectLabel } from './brand';
import { escapeHtml, escapeMultiline, neutralizeTemplateSyntax } from './escape';
import { renderDetail, renderLayout, renderMessageBlock } from './layout';

export interface RenderedEmail {
  subject: string;
  html: string;
  text: string;
}

export interface TemplateContext {
  siteUrl: string;
  logoUrl: string | null;
}

/**
 * Confirmation copy. `body` is the approved text from the requirements specification
 * (also shown on the site after sending), read from the locale files.
 */
const CONFIRMATION_COPY: Record<
  Language,
  {
    subject: string;
    greeting: (name: string) => string;
    body: string;
    subjectLabel: string;
    messageLabel: string;
  }
> = {
  fi: {
    subject: `Kiitos yhteydenotostasi – ${BRAND_NAME}`,
    greeting: (name) => `Hei ${name},`,
    body: fiCommon.contact.successBody,
    subjectLabel: 'Aihe',
    messageLabel: 'Viestisi',
  },
  en: {
    subject: `Thank you for contacting us – ${BRAND_NAME}`,
    greeting: (name) => `Hi ${name},`,
    body: enCommon.contact.successBody,
    subjectLabel: 'Subject',
    messageLabel: 'Your message',
  },
};

/** Visitor confirmation, in the language the visitor used on the site. */
export function renderConfirmationEmail(
  submission: ContactSubmission,
  context: TemplateContext,
): RenderedEmail {
  const { language } = submission;
  const copy = CONFIRMATION_COPY[language];
  const subject = subjectLabel(submission.subject, language);

  const body = [
    `<p style="margin:0 0 16px;">${escapeHtml(copy.greeting(submission.name))}</p>`,
    `<p style="margin:0 0 28px;">${escapeHtml(copy.body)}</p>`,
    renderDetail(copy.subjectLabel, escapeHtml(subject)),
    renderMessageBlock(copy.messageLabel, escapeMultiline(submission.message)),
  ].join('\n');

  const text = [
    copy.greeting(submission.name),
    '',
    copy.body,
    '',
    `${copy.subjectLabel}: ${subject}`,
    '',
    `${copy.messageLabel}:`,
    submission.message,
    '',
    '--',
    BRAND_NAME,
    SLOGAN[language],
    context.siteUrl,
  ].join('\n');

  return {
    subject: copy.subject,
    html: renderLayout({
      language,
      title: copy.subject,
      preheader: copy.body,
      body,
      siteUrl: context.siteUrl,
      logoUrl: context.logoUrl,
    }),
    text: neutralizeTemplateSyntax(text),
  };
}

const LANGUAGE_NAMES: Record<Language, string> = { fi: 'suomi', en: 'englanti' };

/**
 * The visitor's address is whatever was typed into the form; nothing checks that it
 * belongs to the sender. Shared by the HTML and plain-text notification, so the two
 * cannot drift apart.
 */
export const NOTIFICATION_REPLY_NOTICE =
  'Vastaa tähän viestiin, niin vastaus menee lomakkeeseen annettuun sähköpostiosoitteeseen. Osoitetta ei ole vahvistettu.';
export const NOTIFICATION_EMAIL_LABEL = 'Sähköposti (ei vahvistettu)';

/**
 * Company notification, in Finnish (the company's working language). Sent from the
 * site's own sender address with Reply-To set to the visitor, so replying reaches the
 * visitor without pretending the message came from their address.
 */
export function renderNotificationEmail(
  submission: ContactSubmission,
  submissionId: string,
  context: TemplateContext,
): RenderedEmail {
  const subject = subjectLabel(submission.subject, 'fi');
  const phone = submission.phone || '–';
  const title = `Uusi yhteydenotto: ${subject}`;

  const body = [
    `<h1 style="margin:0 0 8px;font-size:20px;line-height:1.3;color:${COLORS.text};">${escapeHtml(title)}</h1>`,
    `<p style="margin:0 0 28px;color:${COLORS.muted};font-size:14px;">${escapeHtml(NOTIFICATION_REPLY_NOTICE)}</p>`,
    renderDetail('Nimi', escapeHtml(submission.name)),
    renderDetail(NOTIFICATION_EMAIL_LABEL, escapeHtml(submission.email)),
    renderDetail('Puhelin', escapeHtml(phone)),
    renderDetail('Aihe', escapeHtml(subject)),
    renderDetail('Lomakkeen kieli', escapeHtml(LANGUAGE_NAMES[submission.language])),
    renderMessageBlock('Viesti', escapeMultiline(submission.message)),
    `<p style="margin:28px 0 0;color:${COLORS.muted};font-size:13px;">Viite (Netlify Forms): ${escapeHtml(submissionId)}</p>`,
  ].join('\n');

  const text = [
    title,
    '',
    NOTIFICATION_REPLY_NOTICE,
    '',
    `Nimi: ${submission.name}`,
    `${NOTIFICATION_EMAIL_LABEL}: ${submission.email}`,
    `Puhelin: ${phone}`,
    `Aihe: ${subject}`,
    `Lomakkeen kieli: ${LANGUAGE_NAMES[submission.language]}`,
    '',
    'Viesti:',
    submission.message,
    '',
    `Viite (Netlify Forms): ${submissionId}`,
  ].join('\n');

  return {
    subject: neutralizeTemplateSyntax(`Yhteydenotto: ${subject} – ${submission.name}`),
    html: renderLayout({
      language: 'fi',
      title,
      preheader: `${subject} – ${submission.name}`,
      body,
      siteUrl: context.siteUrl,
      logoUrl: context.logoUrl,
    }),
    text: neutralizeTemplateSyntax(text),
  };
}
