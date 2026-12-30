import { act, screen, within } from '@testing-library/react';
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

  it('links the button to the open menu and labels its contents', async () => {
    const { user, button } = await setup();
    expect(button).not.toHaveAttribute('aria-controls');

    await user.click(button);
    const menuId = button.getAttribute('aria-controls');
    expect(menuId).toBeTruthy();
    const menu = document.getElementById(menuId!);
    expect(screen.getByTestId('mobile-bottom-bar')).toContainElement(menu);
    const scope = within(menu!);
    expect(scope.getByRole('navigation', { name: 'Main navigation' })).toBeInTheDocument();
    expect(scope.getByRole('list', { name: 'Language' })).toBeInTheDocument();
  });

  describe('keyboard', () => {
    const MENU_LINKS = [
      'Events',
      'Services',
      'Company',
      'Contact',
      'Privacy',
      'FI – Suomi',
      'EN – English',
    ];

    async function openWithKeyboard(key: '{Enter}' | ' ' = '{Enter}') {
      const utils = await setup();
      act(() => utils.button.focus());
      await utils.user.keyboard(key);
      expect(utils.button).toHaveAttribute('aria-expanded', 'true');
      expect(utils.button).toHaveFocus();
      return utils;
    }

    it.each(['{Enter}', ' '] as const)(
      'opens with %j and keeps focus on the button',
      async (key) => {
        await openWithKeyboard(key);
      },
    );

    it('Tab moves from the button through every menu link in order', async () => {
      const { user, bar } = await openWithKeyboard();
      for (const name of MENU_LINKS) {
        await user.tab();
        expect(bar.getByRole('link', { name })).toHaveFocus();
      }
    });

    it('the first Tab after opening lands on the first menu link', async () => {
      const { user, bar } = await openWithKeyboard();
      await user.tab();
      expect(bar.getByRole('link', { name: 'Events' })).toHaveFocus();
    });

    it('Shift+Tab from the first menu link returns to the button', async () => {
      const { user, button } = await openWithKeyboard();
      await user.tab();
      await user.tab({ shift: true });
      expect(button).toHaveFocus();
      expect(button).toHaveAttribute('aria-expanded', 'true');
    });

    it('does not trap focus: Tab past the last link leaves the menu', async () => {
      const { user, button } = await openWithKeyboard();
      for (let i = 0; i < MENU_LINKS.length; i++) await user.tab();
      const menu = document.getElementById(button.getAttribute('aria-controls')!)!;
      expect(menu).toContainElement(document.activeElement as HTMLElement);
      await user.tab();
      expect(menu).not.toContainElement(document.activeElement as HTMLElement);
    });

    it('closes with Enter on the button and keeps focus there', async () => {
      const { user, bar, button } = await openWithKeyboard();
      await user.keyboard('{Enter}');
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button).toHaveAccessibleName('Open menu');
      expect(button).toHaveFocus();
      expect(bar.queryByRole('navigation')).not.toBeInTheDocument();
    });

    it('Escape from a menu link closes the menu and returns focus to the button', async () => {
      const { user, bar, button } = await openWithKeyboard();
      await user.tab();
      await user.tab();
      expect(bar.getByRole('link', { name: 'Services' })).toHaveFocus();
      await user.keyboard('{Escape}');
      expect(button).toHaveAttribute('aria-expanded', 'false');
      expect(button).toHaveFocus();
      expect(bar.queryByRole('navigation')).not.toBeInTheDocument();
    });

    it('Enter on a menu link navigates and closes the menu', async () => {
      const { user, bar, router } = await openWithKeyboard();
      await user.tab();
      await user.tab();
      await user.tab();
      expect(bar.getByRole('link', { name: 'Company' })).toHaveFocus();
      await user.keyboard('{Enter}');
      await screen.findByRole('heading', { level: 1, name: 'Company' });
      expect(router.state.location.pathname).toBe('/en/company');
      expect(bar.getByRole('button', { name: 'Open menu' })).toHaveAttribute(
        'aria-expanded',
        'false',
      );
    });

    it('menu links are not reachable by Tab while closed', async () => {
      const { user, button } = await setup();
      act(() => button.focus());
      await user.tab();
      const focused = document.activeElement as HTMLElement;
      expect(button).not.toHaveFocus();
      expect(screen.getByTestId('mobile-bottom-bar')).not.toContainElement(focused);
    });
  });
});
