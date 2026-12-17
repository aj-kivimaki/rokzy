import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from './locales/en/common.json';
import fiCommon from './locales/fi/common.json';
import { DEFAULT_LANGUAGE, SUPPORTED_LANGUAGES } from './languages';

export const defaultNS = 'common';

// Translations are small and bundled statically: no loading flash, and every
// string is available synchronously (useful for later prerendering).
export const resources = {
  fi: { common: fiCommon },
  en: { common: enCommon },
} as const;

void i18n.use(initReactI18next).init({
  resources,
  // The URL decides the language (see routes/router.tsx); this is only the initial value.
  lng: DEFAULT_LANGUAGE,
  supportedLngs: [...SUPPORTED_LANGUAGES],
  // No silent fallback: a missing English string must not render Finnish.
  // Key parity between locales is enforced by a unit test instead.
  fallbackLng: false,
  defaultNS,
  ns: [defaultNS],
  interpolation: { escapeValue: false }, // React already escapes output.
  initAsync: false,
});

const syncDocumentLanguage = (language: string) => {
  if (typeof document !== 'undefined') document.documentElement.lang = language;
};
syncDocumentLanguage(i18n.language);
i18n.on('languageChanged', syncDocumentLanguage);

export default i18n;
