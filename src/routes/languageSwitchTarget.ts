import {
  CONTACT_SUBJECT_PARAM,
  isContactSubjectId,
} from '../features/contact/data/contactSubjects';
import type { Language } from '../i18n/languages';
import { getLanguageSwitchPath, parsePath, type SlugTranslator } from './routeTable';

/**
 * Language switcher target: the equivalent path (see `getLanguageSwitchPath`) plus the
 * query parameters worth keeping. Only the contact page keeps a query parameter: a
 * valid `?subject=` (subject ids are language-independent, so the same id selects the
 * equivalent subject). Invalid subjects and all other parameters, such as `?tab=`, are
 * dropped.
 */
export function getLanguageSwitchTarget(
  pathname: string,
  search: string,
  target: Language,
  translateSlug: SlugTranslator,
): string {
  const path = getLanguageSwitchPath(pathname, target, translateSlug);
  if (parsePath(pathname)?.page !== 'contact') return path;

  const subject = new URLSearchParams(search).get(CONTACT_SUBJECT_PARAM);
  return isContactSubjectId(subject)
    ? `${path}?${CONTACT_SUBJECT_PARAM}=${encodeURIComponent(subject)}`
    : path;
}
