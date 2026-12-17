import type { Localized } from '../../../data/types';
import type { Language } from '../../../i18n/languages';
import { pathFor } from '../../../routes/routeTable';

/**
 * Contact form subjects. Initial options from the requirements specification; the
 * client confirms the final list. Ids are language-independent and are used in the
 * `?subject=` query parameter, e.g. `/fi/yhteydenotto?subject=live-lauteet`.
 */
export const CONTACT_SUBJECTS = [
  { id: 'live-lauteet', label: { fi: 'Live & Lauteet', en: 'Live & Lauteet' } },
  { id: 'general', label: { fi: 'Yleinen tiedustelu', en: 'General enquiry' } },
  { id: 'other-service', label: { fi: 'Muu palvelutiedustelu', en: 'Other service enquiry' } },
] as const satisfies readonly { id: string; label: Localized<string> }[];

export type ContactSubjectId = (typeof CONTACT_SUBJECTS)[number]['id'];

export const CONTACT_SUBJECT_PARAM = 'subject';

export function isContactSubjectId(value: unknown): value is ContactSubjectId {
  return CONTACT_SUBJECTS.some((subject) => subject.id === value);
}

/** Contact page URL with `subject` preselected; the visitor can still change it. */
export function contactPathWithSubject(language: Language, subject: ContactSubjectId): string {
  return `${pathFor(language, 'contact')}?${CONTACT_SUBJECT_PARAM}=${encodeURIComponent(subject)}`;
}
