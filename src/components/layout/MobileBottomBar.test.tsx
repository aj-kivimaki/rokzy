import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/renderRoute';

async function setup(path = '/en') {
  const user = userEvent.setup();
  const utils = renderRoute(path);
  await screen.findByRole('heading', { level: 1 });
  const bar = within(screen.getByTestId('mobile-bottom-bar'));
  const button = bar.getByRole('button', { name: 'Open menu' });
  return { user, bar, button, ...utils };
}

describe('MobileBottomBar', () => {
  it('starts closed', async () => {
    const { bar, button } = await setup();
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(bar.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('opens a menu with navigation and language links', async () => {
    const { user, bar, button } = await setup();
    await user.click(button);

    expect(button).toHaveAttribute('aria-expanded', 'true');
    expect(button).toHaveAccessibleName('Close menu');
    const nav = bar.getByRole('navigation', { name: 'Main navigation' });
    expect(within(nav).getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/en/events');
    expect(bar.getByRole('link', { name: 'FI – Suomi' })).toBeInTheDocument();
  });

  it('closes on Escape and returns focus to the button', async () => {
    const { user, bar, button } = await setup();
    await user.click(button);
    await user.keyboard('{Escape}');
    expect(button).toHaveAttribute('aria-expanded', 'false');
    expect(button).toHaveFocus();
    expect(bar.queryByRole('navigation')).not.toBeInTheDocument();
  });

  it('closes after navigating', async () => {
    const { user, bar, button, router } = await setup();
    await user.click(button);
    await user.click(bar.getByRole('link', { name: 'Company' }));
    await screen.findByRole('heading', { level: 1, name: 'Company' });
    expect(router.state.location.pathname).toBe('/en/company');
    expect(bar.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('closes on an outside click', async () => {
    const { user, button } = await setup();
    await user.click(button);
    await user.click(screen.getByRole('heading', { level: 1 }));
    expect(button).toHaveAttribute('aria-expanded', 'false');
  });
});
