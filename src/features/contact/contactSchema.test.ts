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

  it.each([
    ['a line feed', '040\n123 4567'],
    ['a carriage return', '040\r123 4567'],
    ['a tab', '040\t123 4567'],
    ['fullwidth digits', '０４０ １２３'],
    ['an ideographic space', '040\u3000123'],
  ])('rejects a phone number containing %s', (_label, phone) => {
    expect(errorsFor({ ...valid, phone })).toEqual({ phone: 'invalidPhone' });
  });

  it.each([
    ['no-break spaces', '+358\u00a040\u00a0123\u00a04567'],
    ['figure spaces', '+358\u200740\u2007123\u20074567'],
    ['narrow no-break spaces', '+358\u202f40\u202f123\u202f4567'],
    ['direction marks (copied from a contacts app)', '\u202a+358 40 123 4567\u202c'],
    ['isolates and marks', '\u2066+358\u200e 40 123\u200f 4567\u2069'],
  ])('normalises a phone number with %s', (_label, phone) => {
    expect(contactFormSchema.parse({ ...valid, phone }).phone).toBe('+358 40 123 4567');
  });

  it('applies the phone length limit to the normalised value', () => {
    const limit = CONTACT_FIELD_LIMITS.phone;
    // Direction marks are removed before measuring: the digits alone are at the limit.
    const marked = `\u202a${'1'.repeat(limit)}\u202c`;
    expect(contactFormSchema.parse({ ...valid, phone: marked }).phone).toBe('1'.repeat(limit));
    expect(errorsFor({ ...valid, phone: `\u202a${'1'.repeat(limit + 1)}\u202c` })).toEqual({
      phone: 'tooLong',
    });
    // No-break spaces become ordinary spaces, which count.
    const spaced = `${'1'.repeat(limit - 1)}\u00a01`;
    expect(errorsFor({ ...valid, phone: spaced })).toEqual({ phone: 'tooLong' });
    expect(errorsFor({ ...valid, phone: `${'1'.repeat(limit - 2)}\u00a01` })).toEqual({});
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

  it.each([
    'Maija Meikäläinen',
    'Meika\u0308la\u0308inen', // decomposed: combining diaeresis
    "Seán O'Brien",
    'Seán O\u2019Brien', // typographic apostrophe
    'Jean-Luc Picard',
    'Dr. Jane Smith Jr.',
    'Åsa Øster',
    'Zoë Ñúñez',
    'Ελένη Παπαδοπούλου',
    'Анна Иванова',
    'محمد علي',
    'דוד כהן',
    '李小龙',
    '山田\u3000太郎', // ideographic space
    'مهر\u200cنوش', // Persian, with ZWNJ
    'क्\u200dष', // Devanagari, with ZWJ
    'Maija 👩\u200d🎤', // emoji ZWJ sequence
    'Maija\u00a0Meikäläinen', // no-break space
  ])('accepts the name %s', (name) => {
    expect(errorsFor({ ...valid, name })).toEqual({});
  });

  it.each([
    ['a tab', 'Maija\tMeikäläinen'],
    ['a carriage return', 'Maija\rMeikäläinen'],
    ['NEL (U+0085)', 'Maija\u0085Meikäläinen'],
    ['a C1 control (U+009B)', 'Maija\u009bMeikäläinen'],
    ['a line separator (U+2028)', 'Maija\u2028Meikäläinen'],
    ['a paragraph separator (U+2029)', 'Maija\u2029Meikäläinen'],
    ['a right-to-left override (U+202E)', 'Maija\u202eMeikäläinen'],
    ['a left-to-right isolate (U+2066)', 'Maija\u2066Meikäläinen'],
    ['a pop directional isolate (U+2069)', 'Maija\u2069Meikäläinen'],
    ['a left-to-right mark (U+200E)', 'Maija\u200eMeikäläinen'],
    ['a right-to-left mark (U+200F)', 'Maija\u200fMeikäläinen'],
    ['a zero-width space (U+200B)', 'Maija\u200bMeikäläinen'],
    ['a word joiner (U+2060)', 'Maija\u2060Meikäläinen'],
    ['a BOM inside the name (U+FEFF)', 'Maija\ufeffMeikäläinen'],
    ['a soft hyphen (U+00AD)', 'Mai\u00adja'],
    ['an Arabic letter mark (U+061C)', 'Maija\u061cMeikäläinen'],
    ['a tag character (U+E0041)', 'Maija\u{e0041}Meikäläinen'],
    ['an address in angle brackets', 'CEO <ceo@example.fi>'],
    ['a greater-than sign', 'Maija > Matti'],
    ['an at sign', 'Maija @ Firma Oy'],
  ])('rejects a name containing %s', (_label, name) => {
    expect(errorsFor({ ...valid, name })).toEqual({ name: 'invalidCharacters' });
  });

  it('trims invisible characters at the edges of the name instead of rejecting them', () => {
    expect(contactFormSchema.parse({ ...valid, name: '\ufeffMaija\u00a0' }).name).toBe('Maija');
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
