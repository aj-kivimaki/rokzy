// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * netlify.toml is the production routing. These checks keep it consistent with the
 * prerendered layout and with scripts/serve-dist.mjs, which mirrors it for e2e tests.
 */
const toml = readFileSync(new URL('../netlify.toml', import.meta.url), 'utf8');

function redirects() {
  return toml
    .split('[[redirects]]')
    .slice(1)
    .map((block) => ({
      from: /from\s*=\s*"([^"]+)"/.exec(block)?.[1],
      to: /to\s*=\s*"([^"]+)"/.exec(block)?.[1],
      status: Number(/status\s*=\s*(\d+)/.exec(block)?.[1]),
      force: /force\s*=\s*true/.test(block),
    }));
}

describe('netlify.toml', () => {
  it('has no SPA fallback that would turn unknown URLs into 200 responses', () => {
    expect(redirects().filter((rule) => rule.status === 200)).toEqual([]);
  });

  it('serves the localised 404 pages with status 404, without overriding real files', () => {
    expect(redirects()).toEqual([
      { from: '/fi/*', to: '/fi/404.html', status: 404, force: false },
      { from: '/en/*', to: '/en/404.html', status: 404, force: false },
      { from: '/*', to: '/404.html', status: 404, force: false },
    ]);
  });
});
