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
      conditions: /conditions\s*=\s*(\{[^}]*\})/.exec(block)?.[1],
    }));
}

describe('netlify.toml', () => {
  it('has no SPA fallback that would turn unknown URLs into 200 responses', () => {
    expect(redirects().filter((rule) => rule.status === 200)).toEqual([]);
  });

  it('has no rules for `/`: the edge function is the only root redirect', () => {
    // Language-conditioned rules for `/` had their 302 shared through the CDN cache.
    expect(redirects().filter((rule) => rule.from === '/' || rule.conditions)).toEqual([]);
    expect(redirects().filter((rule) => rule.force)).toEqual([]);
    // No netlify.toml declaration that could reorder it or enable `cache = "manual"`.
    expect(toml).not.toMatch(/^\s*\[\[edge_functions\]\]/m);
  });

  it('serves the localised 404 pages with status 404, without overriding real files', () => {
    expect(redirects()).toEqual([
      { from: '/fi/*', to: '/fi/404.html', status: 404, force: false, conditions: undefined },
      { from: '/en/*', to: '/en/404.html', status: 404, force: false, conditions: undefined },
      { from: '/*', to: '/404.html', status: 404, force: false, conditions: undefined },
    ]);
  });
});
