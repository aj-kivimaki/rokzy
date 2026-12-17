import { describe, expect, it } from 'vitest';
import html from '../../../index.html?raw';
import { CONTACT_FORM_FIELDS, CONTACT_FORM_NAME, HONEYPOT_FIELD } from './contactSchema';

/**
 * Netlify detects forms in the deployed HTML at deploy time. The React form is
 * client-rendered, so `index.html` carries a hidden blueprint whose field names must
 * match what the React form posts. (The e2e suite checks the built `dist/index.html`.)
 */
describe('Netlify Forms blueprint in index.html', () => {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const form = doc.querySelector(`form[name="${CONTACT_FORM_NAME}"]`);

  it('declares the contact form for Netlify', () => {
    expect(form).not.toBeNull();
    expect(form!.getAttribute('data-netlify')).toBe('true');
    expect(form!.getAttribute('netlify-honeypot')).toBe(HONEYPOT_FIELD);
    expect(form!.hasAttribute('hidden')).toBe(true);
  });

  it('has exactly the fields the React form posts', () => {
    const names = [...form!.querySelectorAll('[name]')].map((el) => el.getAttribute('name'));
    expect(names.sort()).toEqual([...CONTACT_FORM_FIELDS].sort());
  });
});
