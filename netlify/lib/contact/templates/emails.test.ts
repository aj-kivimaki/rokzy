// @vitest-environment node
import { describe, expect, it } from 'vitest';
import enCommon from '../../../../src/i18n/locales/en/common.json';
import fiCommon from '../../../../src/i18n/locales/fi/common.json';
import { SUBMISSION } from '../testSupport';
import { renderConfirmationEmail, renderNotificationEmail } from './emails';
import { escapeHtml, neutralizeTemplateSyntax } from './escape';

const context = { siteUrl: 'https://example.test', logoUrl: null };
const FI_CONFIRMATION =
  'Kiitos yhteydenotostasi. Olemme vastaanottaneet viestisi ja palaamme asiaan mahdollisimman pian.';
const EN_CONFIRMATION =
  'Thank you for contacting us. We have received your message and will get back to you as soon as possible.';

describe('approved copy', () => {
  it('matches the requirements specification', () => {
    expect(fiCommon.contact.successBody).toBe(FI_CONFIRMATION);
    expect(enCommon.contact.successBody).toBe(EN_CONFIRMATION);
  });
});

describe('visitor confirmation', () => {
  it('is in Finnish for Finnish visitors', () => {
    const email = renderConfirmationEmail(SUBMISSION, context);
    expect(email.subject).toBe('Kiitos yhteydenotostasi – ROKZY EVENTS');
    expect(email.html).toContain('<html lang="fi">');
    expect(email.html).toContain('Hei Maija Meikäläinen,');
    expect(email.html).toContain(FI_CONFIRMATION);
    expect(email.html).toContain('Live &amp; Lauteet');
    expect(email.html).toContain('Hei!<br>\nHaluaisimme tilata keikan.');
    expect(email.html).toContain('ROKZY EVENTS – Tapahtumia, jotka tuntuu.');
    expect(email.text).toContain(FI_CONFIRMATION);
    expect(email.text).toContain('Aihe: Live & Lauteet');
    expect(email.text).toContain('Viestisi:\nHei!\nHaluaisimme tilata keikan.');
  });

  it('is in English for English visitors', () => {
    const email = renderConfirmationEmail(
      { ...SUBMISSION, language: 'en', subject: 'general' },
      context,
    );
    expect(email.subject).toBe('Thank you for contacting us – ROKZY EVENTS');
    expect(email.html).toContain('<html lang="en">');
    expect(email.html).toContain('Hi Maija Meikäläinen,');
    expect(email.html).toContain(EN_CONFIRMATION);
    expect(email.html).toContain('General enquiry');
    expect(email.text).toContain('Subject: General enquiry');
    expect(email.text).toContain('Your message:\nHei!');
  });

  it('does not include the phone number or email address', () => {
    const email = renderConfirmationEmail(SUBMISSION, context);
    expect(email.html).not.toContain(SUBMISSION.phone);
    expect(email.text).not.toContain(SUBMISSION.email);
  });

  it('uses the hosted logo when configured and a text wordmark otherwise', () => {
    const withLogo = renderConfirmationEmail(SUBMISSION, {
      ...context,
      logoUrl: 'https://cdn.example.test/logo.png',
    });
    expect(withLogo.html).toContain('<img src="https://cdn.example.test/logo.png"');
    expect(withLogo.html).toContain('alt="ROKZY EVENTS"');
    expect(renderConfirmationEmail(SUBMISSION, context).html).not.toContain('<img');
  });

  it('uses the light content / dark footer palette', () => {
    const { html } = renderConfirmationEmail(SUBMISSION, context);
    expect(html).toContain('background-color:#ffffff');
    expect(html).toContain('background-color:#111111');
    expect(html).toContain('#7d3457');
  });
});

describe('company notification', () => {
  it('contains every submitted field and the submission reference', () => {
    const email = renderNotificationEmail(SUBMISSION, 'abc123', context);
    expect(email.subject).toBe('Yhteydenotto: Live & Lauteet – Maija Meikäläinen');
    for (const value of ['Maija Meikäläinen', 'maija@example.com', '+358 40 123 4567', 'abc123']) {
      expect(email.html).toContain(value);
      expect(email.text).toContain(value);
    }
    expect(email.text).toContain('Viesti:\nHei!\nHaluaisimme tilata keikan.');
    expect(email.text).toContain('Lomakkeen kieli: suomi');
  });

  it('shows a dash when the phone number is missing', () => {
    const email = renderNotificationEmail({ ...SUBMISSION, phone: '' }, 'abc123', context);
    expect(email.text).toContain('Puhelin: –');
    expect(email.html).toContain('–');
  });
});

describe('escaping', () => {
  const hostile = {
    ...SUBMISSION,
    name: '<img src=x onerror=alert(1)>',
    message:
      '<script>alert("x")</script>\n<a href="https://evil.test">click</a> & {{ params.secret }} {% if x %}',
  };

  it.each([
    ['confirmation', renderConfirmationEmail(hostile, context).html],
    ['notification', renderNotificationEmail(hostile, 'id1', context).html],
  ])('escapes submitted content in the %s HTML', (_kind, html) => {
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).not.toContain('<a href="https://evil.test"');
    expect(html).toContain('&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
    expect(html).toContain('&lt;a href=&quot;https://evil.test&quot;&gt;click&lt;/a&gt; &amp;');
    expect(html).not.toContain('{{');
    expect(html).not.toContain('{%');
  });

  it('never turns submitted URLs into links', () => {
    const { html } = renderConfirmationEmail(
      { ...SUBMISSION, message: 'See https://example.org and www.example.org' },
      context,
    );
    expect(html.match(/<a /g)).toHaveLength(1); // only the footer site link
  });

  it('keeps plain text readable but defuses template syntax', () => {
    const { text, subject } = renderNotificationEmail(
      { ...hostile, name: 'Evil {{name}}' },
      'id1',
      context,
    );
    expect(text).toContain('<script>alert("x")</script>');
    expect(text).not.toMatch(/\{\{|\{%|%\}|\}\}/);
    expect(subject).not.toMatch(/\{\{|\}\}/);
  });

  it('escapeHtml encodes all special characters', () => {
    expect(escapeHtml(`<>&"'{}`)).toBe('&lt;&gt;&amp;&quot;&#39;&#123;&#125;');
  });

  it('neutralizeTemplateSyntax only touches template delimiters', () => {
    expect(neutralizeTemplateSyntax('a {b} c')).toBe('a {b} c');
    expect(neutralizeTemplateSyntax('{{x}}')).toBe('{​{x}​}');
  });
});
