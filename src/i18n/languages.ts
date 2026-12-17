export const SUPPORTED_LANGUAGES = ['fi', 'en'] as const;

export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/** Used when neither a saved preference nor a supported browser language is available. */
export const DEFAULT_LANGUAGE: Language = 'fi';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}
