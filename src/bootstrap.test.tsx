import { act, screen, within } from '@testing-library/react';
import type { Root } from 'react-dom/client';
import type { DataRouter } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { startApp } from './bootstrap';
import { renderPage } from './entry-server';
import type { EventItem } from './features/events/data/events';
import { fixtureEvents } from './test/fixtures/content';

/**
 * Prerender → hydrate, as in production: the markup comes from the real server entry
 * (`renderPage`), the browser side is the real `startApp`. Any hydration mismatch fails
 * the test: React reports text mismatches through `onRecoverableError` and logs
 * attribute mismatches (which it never repairs) with `console.error`.
 */
const data = vi.hoisted(() => ({ events: [] as EventItem[] }));
vi.mock('./features/events/data/events', () => ({
  get events() {
    return data.events;
  },
}));

let container: HTMLElement;
let started: { router: DataRouter; root: Root } | undefined;
let recoverableErrors: unknown[];
let consoleErrors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  data.events = fixtureEvents;
  container = document.createElement('div');
  container.id = 'root';
  document.body.append(container);
  recoverableErrors = [];
  consoleErrors = vi.spyOn(console, 'error');
});

afterEach(() => {
  act(() => started?.root.unmount());
  started?.router.dispose();
  started = undefined;
  container.remove();
  delete window.__staticRouterHydrationData;
  consoleErrors.mockRestore();
  vi.useRealTimers();
  window.history.replaceState(null, '', '/');
});

/** Prerenders `path` and loads it in the browser at `url` (path plus query). */
async function prerenderAndHydrate(path: string, url = path) {
  const page = await renderPage(path);
  container.innerHTML = page.appHtml;
  window.__staticRouterHydrationData = page.hydrationData;
  window.history.replaceState(null, '', url);
  await act(async () => {
    started = await startApp(container, {
      onRecoverableError: (error) => recoverableErrors.push(error),
    });
  });
  return page;
}

function expectCleanHydration() {
  expect(recoverableErrors).toEqual([]);
  expect(consoleErrors).not.toHaveBeenCalled();
}

describe('prerender and hydration', () => {
  it.each([
    '/fi',
    '/en',
    '/fi/tapahtumat',
    '/en/services',
    '/en/services/live-and-lauteet',
    '/fi/yhteydenotto',
    '/en/privacy',
  ])('hydrates %s without mismatches', async (path) => {
    const page = await prerenderAndHydrate(path);
    expect(page.appHtml).toContain('<h1');
    expectCleanHydration();
    expect(document.documentElement.lang).toBe(page.language);
    expect(document.title).toBe(page.meta.title);
  });

  it('prerenders the page content and its metadata', async () => {
    const page = await renderPage('/en/services/live-and-lauteet');
    expect(page.appHtml).toContain('Live &amp; Lauteet');
    expect(page.appHtml).toContain('Enquire and book');
    expect(page.meta).toMatchObject({
      language: 'en',
      indexable: true,
      title: 'Live & Lauteet – A private live music experience that moves you | ROKZY EVENTS',
    });
    expect(page.pageModules).toEqual(['src/features/services/pages/ServiceDetailPage.tsx']);
    expect(page.hydrationData.loaderData).toHaveProperty('language-en.today');
  });

  it('applies ?tab=past after hydration', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-10T10:00:00Z') });
    await prerenderAndHydrate('/en/events', '/en/events?tab=past');
    expectCleanHydration();
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'true');
    expect(within(screen.getByRole('tabpanel')).getByText('yesterday EN')).toBeInTheDocument();
  });

  it('applies ?subject= after hydration and carries it in the language switcher', async () => {
    await prerenderAndHydrate('/fi/yhteydenotto', '/fi/yhteydenotto?subject=live-lauteet');
    expectCleanHydration();
    expect(screen.getByRole('combobox', { name: 'Aihe' })).toHaveValue('live-lauteet');
    expect(screen.getAllByRole('link', { name: 'EN – English' })[0]).toHaveAttribute(
      'href',
      '/en/contact?subject=live-lauteet',
    );
  });

  it('re-classifies events with the browser date when the build is stale', async () => {
    // Built on 9 March: "yesterday" (9 March) was still upcoming.
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-03-09T10:00:00Z') });
    const page = await renderPage('/en/events');
    expect(page.appHtml).toContain('yesterday EN');
    container.innerHTML = page.appHtml;
    window.__staticRouterHydrationData = page.hydrationData;
    window.history.replaceState(null, '', '/en/events');

    // Visited on 10 March.
    vi.setSystemTime(new Date('2027-03-10T10:00:00Z'));
    await act(async () => {
      started = await startApp(container, { onRecoverableError: (e) => recoverableErrors.push(e) });
    });
    expectCleanHydration();
    const upcoming = within(screen.getByRole('tabpanel'));
    expect(upcoming.queryByText('yesterday EN')).not.toBeInTheDocument();
    expect(upcoming.getByText('today EN')).toBeInTheDocument();
  });

  it('renders 404 pages in the browser for the real URL instead of hydrating', async () => {
    const page = await renderPage('/en/__not-found__');
    expect(page.meta.kind).toBe('notFound');
    container.innerHTML = page.appHtml;
    window.history.replaceState(null, '', '/en/events/no-such-event');
    await act(async () => {
      started = await startApp(container);
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Page not found' })).toBeInTheDocument();
    expect(container.querySelectorAll('h1')).toHaveLength(1);
    expect(document.title).toBe('Page not found | ROKZY EVENTS');
    expect(document.head.querySelector('meta[name="robots"]')).toHaveAttribute(
      'content',
      'noindex',
    );
  });

  it('keeps the root language redirect for the root shell', async () => {
    window.localStorage.setItem('rokzy.language', 'en');
    window.history.replaceState(null, '', '/');
    await act(async () => {
      started = await startApp(container);
    });
    expect(started!.router.state.location.pathname).toBe('/en');
  });
});
