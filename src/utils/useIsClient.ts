import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/**
 * `false` during server rendering and during hydration, `true` right after hydration
 * (React re-renders immediately) and always `true` for purely client-rendered roots.
 *
 * Use it for values the prerendered HTML cannot know, such as the query string or
 * today's date: render the server's value while hydrating, then switch. React does not
 * patch mismatched attributes during hydration, so reading them directly would leave
 * stale `aria-selected`, `href` or `value` attributes in the page.
 */
export function useIsClient(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
