import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderRoute } from '../../test/renderRoute';

const SLOGAN = 'ROKZY EVENTS – Tapahtumia, jotka tuntuu.';

describe('company page', () => {
  it('renders the approved Finnish copy', async () => {
    renderRoute('/fi/yritys');
    await screen.findByRole('heading', { level: 1, name: 'Yritys' });
    expect(screen.getByRole('heading', { level: 2, name: 'Reetta Karppinen' })).toBeVisible();
    expect(
      screen.getByText('ROKZY EVENTSin perustaja, tapahtumatuottaja ja tapahtumien mahdollistaja.'),
    ).toBeVisible();
    expect(screen.getByText(/^ROKZY EVENTS on tapahtuma-alan yritys/)).toBeVisible();
    expect(screen.getByText(/^ROKZY EVENTS rakentuu ajatukselle/)).toBeVisible();
    expect(screen.getByText(SLOGAN)).toHaveAttribute('lang', 'fi');
    expect(screen.queryByText(/Paikkamerkki/)).not.toBeInTheDocument();
  });

  it('renders the English copy with the slogan kept in Finnish', async () => {
    renderRoute('/en/company');
    await screen.findByRole('heading', { level: 1, name: 'Company' });
    expect(screen.getByRole('heading', { level: 2, name: 'Reetta Karppinen' })).toBeVisible();
    expect(
      screen.getByText(
        'Founder of ROKZY EVENTS, event producer and the person behind making events happen.',
      ),
    ).toBeVisible();
    expect(screen.getByText(/^ROKZY EVENTS is an event company/)).toBeVisible();
    expect(screen.getByText(/^ROKZY EVENTS is built around the idea/)).toBeVisible();
    expect(screen.getByText(SLOGAN)).toHaveAttribute('lang', 'fi');
    expect(screen.queryByText(/Placeholder/)).not.toBeInTheDocument();
  });
});
