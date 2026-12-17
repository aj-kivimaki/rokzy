import { describe, expect, it } from 'vitest';
import { resources } from './index';

function keyPaths(value: unknown, prefix = ''): string[] {
  if (value === null || typeof value !== 'object') return [prefix];
  return Object.entries(value).flatMap(([key, child]) =>
    keyPaths(child, prefix ? `${prefix}.${key}` : key),
  );
}

describe('locale files', () => {
  it('Finnish and English define exactly the same keys', () => {
    for (const ns of Object.keys(resources.fi) as (keyof typeof resources.fi)[]) {
      expect(keyPaths(resources.en[ns]).sort()).toEqual(keyPaths(resources.fi[ns]).sort());
    }
  });
});
