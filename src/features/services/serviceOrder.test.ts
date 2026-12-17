import { describe, expect, it } from 'vitest';
import { fixtureServices } from '../../test/fixtures/content';
import { services } from './data/services';
import { sortServices } from './serviceOrder';

describe('sortServices', () => {
  it('follows the explicit order, not data order or alphabetical order', () => {
    expect(sortServices(fixtureServices).map((s) => s.id)).toEqual(['charlie', 'alpha', 'bravo']);
  });

  it('does not mutate the input', () => {
    const before = fixtureServices.map((s) => s.id);
    sortServices(fixtureServices);
    expect(fixtureServices.map((s) => s.id)).toEqual(before);
  });

  it('lists Live & Lauteet first in the real data', () => {
    expect(sortServices(services)[0]?.id).toBe('live-lauteet');
  });
});
