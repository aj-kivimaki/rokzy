import type { Language } from '../i18n/languages';
import type { ContentItem, LocalizedContent } from './types';

/** An item paired with its content in one language. */
export type LocalizedEntry<I extends ContentItem<LocalizedContent>> = {
  item: I;
  text: NonNullable<I['content'][Language]>;
};

export function localize<I extends ContentItem<LocalizedContent>>(
  item: I,
  language: Language,
): LocalizedEntry<I> | undefined {
  const text = item.content[language] as LocalizedEntry<I>['text'] | undefined;
  return text ? { item, text } : undefined;
}

/** Items that exist in `language`, each paired with that language's text. Order is preserved. */
export function localizeAll<I extends ContentItem<LocalizedContent>>(
  items: readonly I[],
  language: Language,
): LocalizedEntry<I>[] {
  return items.flatMap((item) => localize(item, language) ?? []);
}

export function findBySlug<I extends ContentItem<LocalizedContent>>(
  items: readonly I[],
  language: Language,
  slug: string | undefined,
): LocalizedEntry<I> | undefined {
  if (slug === undefined) return undefined;
  return localizeAll(items, language).find(({ text }) => text.slug === slug);
}
