import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FIXTURE_TODAY, fixtureEvents } from '../../test/fixtures/content';
import { renderRoute } from '../../test/renderRoute';
import type { EventItem } from './data/events';

// Swappable event data: the real data file is empty until the client supplies events.
const data = vi.hoisted(() => ({ events: [] as EventItem[] }));
vi.mock('./data/events', () => ({
  get events() {
    return data.events;
  },
}));

const desktopFooter = () => within(screen.getByTestId('desktop-footer'));
const visibleCardTitles = () =>
  screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);

beforeEach(() => {
  // Only Date is faked, so user-event timers keep working.
  vi.useFakeTimers({ toFake: ['Date'], now: FIXTURE_TODAY });
  data.events = fixtureEvents;
});

afterEach(() => {
  vi.useRealTimers();
});

describe('events listing', () => {
  it('selects Upcoming by default and lists upcoming events nearest first', async () => {
    renderRoute('/en/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });

    expect(screen.getByRole('tab', { name: 'Upcoming' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'false');
    expect(visibleCardTitles()).toEqual(['today EN', 'soon EN', 'later EN']);
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Upcoming');
  });

  it('switches to Past without remounting the page and updates the URL', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/fi/tapahtumat');
    const h1 = await screen.findByRole('heading', { level: 1, name: 'Tapahtumat' });

    await user.click(screen.getByRole('tab', { name: 'Menneet' }));

    expect(screen.getByRole('tab', { name: 'Menneet' })).toHaveAttribute('aria-selected', 'true');
    // Most recent first; the Finnish-only event appears in Finnish.
    expect(visibleCardTitles()).toEqual(['yesterday FI', 'old-fi-only FI']);
    expect(router.state.location.search).toBe('?tab=past');
    expect(screen.getByRole('heading', { level: 1 })).toBe(h1);
  });

  it('opens the Past tab from the URL', async () => {
    renderRoute('/en/events?tab=past');
    await screen.findByRole('heading', { level: 1, name: 'Events' });
    expect(screen.getByRole('tab', { name: 'Past' })).toHaveAttribute('aria-selected', 'true');
    // Untranslated events are not listed in English.
    expect(visibleCardTitles()).toEqual(['yesterday EN']);
  });

  it('follows the URL when the Events nav link is used on the Past tab', async () => {
    const user = userEvent.setup();
    renderRoute('/en/events?tab=past');
    await screen.findByRole('heading', { level: 1, name: 'Events' });

    await user.click(desktopFooter().getByRole('link', { name: 'Events' }));

    await vi.waitFor(() =>
      expect(screen.getByRole('tab', { name: 'Upcoming' })).toHaveAttribute(
        'aria-selected',
        'true',
      ),
    );
  });

  it('supports keyboard navigation with a single tab stop', async () => {
    const user = userEvent.setup();
    renderRoute('/en/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });
    const upcoming = screen.getByRole('tab', { name: 'Upcoming' });
    const past = screen.getByRole('tab', { name: 'Past' });

    expect(upcoming).toHaveAttribute('tabindex', '0');
    expect(past).toHaveAttribute('tabindex', '-1');

    upcoming.focus();
    await user.keyboard('{ArrowRight}');
    expect(past).toHaveFocus();
    // Selection updates the URL (?tab=), which re-renders asynchronously.
    await waitFor(() => expect(past).toHaveAttribute('aria-selected', 'true'));

    await user.keyboard('{ArrowRight}'); // wraps around
    expect(upcoming).toHaveFocus();
    await waitFor(() => expect(upcoming).toHaveAttribute('aria-selected', 'true'));

    await user.keyboard('{End}');
    await waitFor(() => expect(past).toHaveAttribute('aria-selected', 'true'));
    await user.keyboard('{Home}');
    await waitFor(() => expect(upcoming).toHaveAttribute('aria-selected', 'true'));
  });

  it('never lists drafts', async () => {
    renderRoute('/en/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });
    expect(screen.queryByText('draft EN')).not.toBeInTheDocument();
  });

  it('shows the event date on cards', async () => {
    renderRoute('/en/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });
    const card = screen.getByRole('link', { name: 'soon EN' }).closest('article')!;
    expect(within(card).getByText('20 March 2027')).toHaveAttribute('datetime', '2027-03-20');
    expect(within(card).getByRole('img', { name: 'soon (image)' })).toBeInTheDocument();
  });

  it('navigates to the detail page from a card', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/en/events');
    await screen.findByRole('heading', { level: 1, name: 'Events' });

    await user.click(screen.getByRole('link', { name: 'soon EN' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'soon EN' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/en/events/soon-en');
  });

  describe('empty states', () => {
    it.each([
      ['/fi/tapahtumat', 'Jotain uutta, omaperäistä ja tunnelmallista on tulossa…'],
      ['/fi/tapahtumat?tab=past', 'Menneitä tapahtumia ei vielä ole.'],
      ['/en/events', 'Something new, original and atmospheric is coming…'],
      ['/en/events?tab=past', 'There are no past events yet.'],
    ])('%s', async (path, text) => {
      data.events = [];
      renderRoute(path);
      expect(await screen.findByText(new RegExp(`^${text}`))).toBeVisible();
      expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
    });

    it('shows the past empty state when all events are upcoming', async () => {
      data.events = fixtureEvents.filter((e) => e.date >= '2027-03-10');
      renderRoute('/en/events?tab=past');
      expect(await screen.findByText('There are no past events yet.')).toBeVisible();
    });
  });
});

describe('event detail page', () => {
  it('renders the full event in Finnish', async () => {
    renderRoute('/fi/tapahtumat/soon-fi');
    await screen.findByRole('heading', { level: 1, name: 'soon FI' });

    expect(screen.getByText('20. maaliskuuta 2027')).toBeInTheDocument();
    expect(screen.getByText('klo 19.00')).toBeInTheDocument();
    expect(screen.getByText('Joutsa')).toBeInTheDocument();
    expect(screen.getByText('Ensimmäinen kappale.')).toBeInTheDocument();
    expect(screen.getByText('Toinen kappale.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'soon (kuva)' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'soon gallery (kuva)' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Liput' })).toHaveAttribute(
      'href',
      'https://example.com/liput',
    );
    expect(screen.getByRole('link', { name: /Kaikki tapahtumat/ })).toHaveAttribute(
      'href',
      '/fi/tapahtumat',
    );
    // Set by SiteLayout in an effect, which can run after the heading is committed.
    await waitFor(() => expect(document.title).toBe('soon FI | ROKZY EVENTS'));
  });

  it('renders the English content in English', async () => {
    renderRoute('/en/events/soon-en');
    await screen.findByRole('heading', { level: 1, name: 'soon EN' });
    expect(screen.getByText('20 March 2027')).toBeInTheDocument();
    expect(screen.getByText('19:00')).toBeInTheDocument();
    expect(screen.getByText('Joutsa, Finland')).toBeInTheDocument();
    expect(screen.getByText('First paragraph.')).toBeInTheDocument();
    expect(screen.queryByText('Ensimmäinen kappale.')).not.toBeInTheDocument();
  });

  it('uses the summary when there is no full description', async () => {
    renderRoute('/en/events/later-en');
    await screen.findByRole('heading', { level: 1, name: 'later EN' });
    expect(screen.getByText('later summary en')).toBeInTheDocument();
  });

  it('links back to the Past tab for past events', async () => {
    renderRoute('/en/events/yesterday-en');
    await screen.findByRole('heading', { level: 1, name: 'yesterday EN' });
    expect(screen.getByRole('link', { name: /All events/ })).toHaveAttribute(
      'href',
      '/en/events?tab=past',
    );
  });

  it('switches language to the equivalent event', async () => {
    const user = userEvent.setup();
    const { router } = renderRoute('/fi/tapahtumat/soon-fi');
    await screen.findByRole('heading', { level: 1, name: 'soon FI' });

    await user.click(desktopFooter().getByRole('link', { name: /^EN/ }));

    expect(await screen.findByRole('heading', { level: 1, name: 'soon EN' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/en/events/soon-en');
  });

  it('falls back to the home page when the event is not translated', async () => {
    renderRoute('/fi/tapahtumat/old-fi-only-fi');
    await screen.findByRole('heading', { level: 1, name: 'old-fi-only FI' });
    expect(desktopFooter().getByRole('link', { name: /^EN/ })).toHaveAttribute('href', '/en');
  });

  it.each([
    ['/en/events/does-not-exist', 'Page not found'],
    ['/en/events/soon-fi', 'Page not found'], // Finnish slug under English URL
    ['/fi/tapahtumat/draft-fi', 'Sivua ei löytynyt'], // drafts are not reachable
  ])('%s renders the branded 404', async (path, heading) => {
    renderRoute(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });
});
