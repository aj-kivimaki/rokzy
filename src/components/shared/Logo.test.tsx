import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import brandAssets from '../../brand/brandAssets.json';
import { renderRoute } from '../../test/renderRoute';
import { Logo } from './Logo';

const { widths, crop } = brandAssets.emblem;

describe('Logo', () => {
  it('renders the emblem with alt text, a responsive srcset and intrinsic dimensions', () => {
    render(<Logo size="large" />);
    const image = screen.getByRole('img', { name: 'ROKZY EVENTS' });
    expect(image).toHaveAttribute('src', '/logos/rokzy-events-emblem-480.webp');
    const srcset = image.getAttribute('srcset') ?? '';
    for (const width of widths) {
      expect(srcset).toContain(`/logos/rokzy-events-emblem-${width}.webp ${width}w`);
    }
    expect(image).toHaveAttribute('sizes');
    // Reserves the aspect ratio before the image loads, so the layout does not shift.
    expect(image).toHaveAttribute('width', String(crop.width));
    expect(image).toHaveAttribute('height', String(crop.height));
  });

  it('prioritises only the large (home page) logo', () => {
    const { rerender } = render(<Logo size="large" />);
    expect(screen.getByRole('img')).toHaveAttribute('fetchpriority', 'high');
    rerender(<Logo size="small" />);
    expect(screen.getByRole('img')).not.toHaveAttribute('fetchpriority');
  });

  it('can be decorative, hidden from assistive technology', () => {
    const { container } = render(<Logo size="small" decorative />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });
});

describe('logo placement', () => {
  it('names the home page heading with the logo alt text, keeping the HTML slogan', async () => {
    renderRoute('/fi');
    const heading = await screen.findByRole('heading', { level: 1, name: 'ROKZY EVENTS' });
    expect(within(heading).getByRole('img', { name: 'ROKZY EVENTS' })).toBeInTheDocument();
    expect(screen.getByText('ROKZY EVENTS – Tapahtumia, jotka tuntuu.')).toBeInTheDocument();
  });

  it.each(['/fi', '/en'])('shows the Finnish slogan, marked lang="fi", on %s', async (path) => {
    renderRoute(path);
    await screen.findByRole('heading', { level: 1, name: 'ROKZY EVENTS' });
    expect(screen.getByText('ROKZY EVENTS – Tapahtumia, jotka tuntuu.')).toHaveAttribute(
      'lang',
      'fi',
    );
  });

  it('links home from the footer and bottom bar without announcing the logo twice', async () => {
    renderRoute('/en/events');
    await screen.findByRole('heading', { level: 1 });
    for (const testId of ['desktop-footer', 'mobile-bottom-bar']) {
      const link = within(screen.getByTestId(testId)).getByRole('link', {
        name: 'ROKZY EVENTS – home',
      });
      expect(link).toHaveAttribute('href', '/en');
      expect(link.querySelector('img')).toHaveAttribute('alt', '');
    }
  });

  it('shows no logo placeholder text anywhere', async () => {
    renderRoute('/en');
    await screen.findByRole('heading', { level: 1 });
    expect(document.body).not.toHaveTextContent(/logo placeholder|logon paikkamerkki/i);
  });
});
