import { useRouteLoaderData } from 'react-router';
import { useCurrentLanguage } from '../../i18n/useCurrentLanguage';
import { languageRouteId, type LanguageRouteData } from '../../routes/languageRoute';
import { useIsClient } from '../../utils/useIsClient';
import { todayInFinland } from './eventDates';

/**
 * Today's date in Finland for classifying events as upcoming or past.
 *
 * While hydrating a prerendered page this is the date the page was built on (from the
 * language route's loader data), so the markup matches. After hydration it is the
 * browser's current date, so the tabs are correct even when the last build is older
 * than an event's date. The daily rebuild keeps the prerendered HTML itself fresh.
 */
export function useFinnishToday(): string {
  const isClient = useIsClient();
  const data = useRouteLoaderData(languageRouteId(useCurrentLanguage())) as
    LanguageRouteData | undefined;
  return isClient || !data ? todayInFinland() : data.today;
}
