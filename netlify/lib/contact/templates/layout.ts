import type { Language } from '../../../../src/i18n/languages';
import { BRAND_NAME, COLORS, SLOGAN } from './brand';
import { escapeHtml } from './escape';

export interface LayoutOptions {
  language: Language;
  title: string;
  /** Short inbox preview text. */
  preheader: string;
  /** Inner HTML of the light content area. Must already be escaped. */
  body: string;
  siteUrl: string;
  logoUrl: string | null;
}

const FONT = 'Helvetica, Arial, sans-serif';

/**
 * Table-based, inline-styled layout for broad email-client support. Fluid up to
 * 600px, so it also works on narrow mobile screens without media queries.
 */
export function renderLayout({
  language,
  title,
  preheader,
  body,
  siteUrl,
  logoUrl,
}: LayoutOptions): string {
  const siteHost = siteUrl.replace(/^https?:\/\//, '');
  const logo = logoUrl
    ? `<img src="${escapeHtml(logoUrl)}" width="160" alt="${escapeHtml(BRAND_NAME)}" style="display:block;margin:0 auto;width:160px;max-width:60%;height:auto;border:0;">`
    : `<span style="font-family:${FONT};font-size:22px;font-weight:700;letter-spacing:3px;color:${COLORS.footerAccent};">${escapeHtml(BRAND_NAME)}</span>`;

  return `<!doctype html>
<html lang="${language}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:${COLORS.page};">
<tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;">
<tr><td style="height:4px;background-color:${COLORS.accent};font-size:0;line-height:0;">&nbsp;</td></tr>
<tr><td style="background-color:${COLORS.content};padding:32px 28px;font-family:${FONT};font-size:16px;line-height:1.6;color:${COLORS.text};">
${body}
</td></tr>
<tr><td align="center" style="background-color:${COLORS.footer};padding:28px 24px;font-family:${FONT};">
${logo}
<p style="margin:12px 0 0;font-size:14px;line-height:1.5;color:${COLORS.footerAccent};">${escapeHtml(SLOGAN[language])}</p>
<p style="margin:12px 0 0;font-size:13px;line-height:1.5;"><a href="${escapeHtml(siteUrl)}" style="color:${COLORS.footerText};text-decoration:underline;">${escapeHtml(siteHost)}</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

/** Labelled block for a submitted value. `valueHtml` must already be escaped. */
export function renderDetail(label: string, valueHtml: string): string {
  return `<p style="margin:0 0 4px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${COLORS.accent};font-weight:700;">${escapeHtml(label)}</p>
<p style="margin:0 0 20px;">${valueHtml}</p>`;
}

/** Quoted block for the submitted message. `valueHtml` must already be escaped. */
export function renderMessageBlock(label: string, valueHtml: string): string {
  return `<p style="margin:0 0 4px;font-size:12px;letter-spacing:1px;text-transform:uppercase;color:${COLORS.accent};font-weight:700;">${escapeHtml(label)}</p>
<div style="margin:0;padding:16px;background-color:${COLORS.quote};border-left:3px solid ${COLORS.accent};word-break:break-word;">${valueHtml}</div>`;
}
