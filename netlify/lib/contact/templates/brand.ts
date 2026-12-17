import fiCommon from '../../../../src/i18n/locales/fi/common.json';
import { CONTACT_SUBJECTS } from '../../../../src/features/contact/data/contactSubjects';
import type { ContactSubjectId } from '../../../../src/features/contact/data/contactSubjects';
import type { Language } from '../../../../src/i18n/languages';

/**
 * Brand values for emails. Copy comes from the site's locale files, so the approved
 * wording has a single source.
 */
export const BRAND_NAME = fiCommon.brand.name;

/**
 * The English slogan is still pending from the client (the English locale holds a
 * marked placeholder), so both languages use the approved Finnish slogan for now.
 * Switch `en` to the English locale value once the client supplies it.
 */
export const SLOGAN: Record<Language, string> = {
  fi: fiCommon.brand.slogan,
  en: fiCommon.brand.slogan,
};

/**
 * Email palette. Light content, dark footer, burgundy accents.
 * `accent` #7d3457 is the burgundy used in the project's specification documents
 * (≈ 8.6:1 on white). `footerAccent` #c16b8c is the site's `--color-accent-strong`
 * (≈ 5.7:1 on near-black).
 */
export const COLORS = {
  page: '#f4f1f2',
  content: '#ffffff',
  text: '#1a1a1a',
  muted: '#5c5c5c',
  border: '#e4dade',
  quote: '#faf7f8',
  accent: '#7d3457',
  footer: '#111111',
  footerAccent: '#c16b8c',
  footerText: '#b3b3b3',
} as const;

export function subjectLabel(subject: ContactSubjectId, language: Language): string {
  return CONTACT_SUBJECTS.find((option) => option.id === subject)?.label[language] ?? subject;
}
