import { describe, expect, it } from 'vitest';
import {
  CONTACT_FIELD_LIMITS,
  contactFormSchema,
  contactSubmissionSchema,
  fieldErrors,
  type ContactFieldErrors,
} from './contactSchema';

const valid = {
  name: 'Maija Meikäläinen',
  email: 'maija@example.com',
  phone: '',
  subject: 'live-lauteet',
  message: 'Hei!\nHaluaisin tiedustella keikkaa.',
};

function errorsFor(input: Record<string, unknown>): ContactFieldErrors {
  const result = contactFormSchema.safeParse(input);
  return result.success ? {} : fieldErrors(result.error);
}

describe('contactFormSchema', () => {
  it('accepts a valid submission and trims values', () => {
    const result = contactFormSchema.parse({ ...valid, name: '  Maija  ', phone: ' +358 40 123 ' });
    expect(result.name).toBe('Maija');
    expect(result.phone).toBe('+358 40 123');
  });

  it('reports every required field', () => {
    expect(errorsFor({ name: '', email: '', phone: '', subject: '', message: '' })).toEqual({
      name: 'required',
      email: 'required',
      subject: 'required',
      message: 'required',
    });
  });

  it('treats whitespace-only values as missing', () => {
    expect(errorsFor({ ...valid, name: '   ', message: '\n\n  ' })).toEqual({
      name: 'required',
      message: 'required',
    });
  });

  it.each(['plainaddress', 'no-at.example.com', 'a@b', 'a b@example.com', 'a@example..com'])(
    'rejects the email address %s',
    (email) => {
      expect(errorsFor({ ...valid, email })).toEqual({ email: 'invalidEmail' });
    },
  );

  it.each(['first.last@example.fi', 'name+tag@sub.example.com'])('accepts %s', (email) => {
    expect(errorsFor({ ...valid, email })).toEqual({});
  });

  it('makes phone optional, including when absent', () => {
    const withoutPhone: Record<string, string> = { ...valid };
    delete withoutPhone.phone;
    expect(contactFormSchema.parse(withoutPhone).phone).toBe('');
    expect(errorsFor({ ...valid, phone: '' })).toEqual({});
  });

  it.each(['+358 40 123 4567', '(09) 123-456', '040.123.4567'])('accepts phone %s', (phone) => {
    expect(errorsFor({ ...valid, phone })).toEqual({});
  });

  it.each(['call me', '040 123 4567 ext. 2', '+358+40'])('rejects phone %s', (phone) => {
    expect(errorsFor({ ...valid, phone })).toEqual({ phone: 'invalidPhone' });
  });

  it('enforces maximum lengths', () => {
    expect(
      errorsFor({
        ...valid,
        name: 'a'.repeat(CONTACT_FIELD_LIMITS.name + 1),
        email: `${'a'.repeat(CONTACT_FIELD_LIMITS.email)}@example.com`,
        phone: '1'.repeat(CONTACT_FIELD_LIMITS.phone + 1),
        message: 'a'.repeat(CONTACT_FIELD_LIMITS.message + 1),
      }),
    ).toEqual({ name: 'tooLong', email: 'tooLong', phone: 'tooLong', message: 'tooLong' });
  });

  it('accepts values at the maximum length', () => {
    expect(
      errorsFor({
        ...valid,
        name: 'a'.repeat(CONTACT_FIELD_LIMITS.name),
        message: 'a'.repeat(CONTACT_FIELD_LIMITS.message),
      }),
    ).toEqual({});
  });

  it('normalises CRLF line breaks before measuring length', () => {
    expect(contactFormSchema.parse({ ...valid, message: 'a\r\nb' }).message).toBe('a\nb');
    const atLimit = `${'a'.repeat(CONTACT_FIELD_LIMITS.message - 2)}\r\nb`;
    expect(errorsFor({ ...valid, message: atLimit })).toEqual({});
  });

  it.each(['live-lauteet', 'general', 'other-service'])('accepts subject %s', (subject) => {
    expect(errorsFor({ ...valid, subject })).toEqual({});
  });

  it.each(['', 'unknown', '__proto__', 'Live & Lauteet', 42, undefined])(
    'rejects subject %s',
    (subject) => {
      expect(errorsFor({ ...valid, subject })).toEqual({ subject: 'required' });
    },
  );

  it('rejects line breaks in single-line fields', () => {
    expect(errorsFor({ ...valid, name: 'Maija\nBcc: x@example.com' })).toEqual({
      name: 'invalidCharacters',
    });
  });

  it('allows line breaks but not control characters in the message', () => {
    expect(errorsFor({ ...valid, message: 'Rivi 1\nRivi 2\tsarkain' })).toEqual({});
    expect(errorsFor({ ...valid, message: 'bad \u0000 byte' })).toEqual({
      message: 'invalidCharacters',
    });
  });
});

describe('contactSubmissionSchema (server)', () => {
  it('requires a supported language', () => {
    expect(contactSubmissionSchema.safeParse({ ...valid, language: 'fi' }).success).toBe(true);
    expect(contactSubmissionSchema.safeParse({ ...valid, language: 'sv' }).success).toBe(false);
    expect(contactSubmissionSchema.safeParse(valid).success).toBe(false);
  });

  it('ignores unknown fields such as the honeypot', () => {
    const result = contactSubmissionSchema.parse({ ...valid, language: 'en', 'bot-field': '' });
    expect(result).not.toHaveProperty('bot-field');
  });
});
