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

  it('redirects only `/`, temporarily and forced, English first, before any 404 rule', () => {
    const rules = redirects();
    expect(rules.slice(0, 2)).toEqual([
      {
        from: '/',
        to: '/en',
        status: 302,
        force: true,
        conditions: '{Language = ["en"]}',
      },
      { from: '/', to: '/fi', status: 302, force: true, conditions: undefined },
    ]);
    // Nothing else is forced or permanent, and no rule can redirect /fi or /en again.
    expect(rules.slice(2).filter((rule) => rule.force || rule.status === 301)).toEqual([]);
    expect(rules.filter((rule) => rule.from === '/fi' || rule.from === '/en')).toEqual([]);
  });

  it('serves the localised 404 pages with status 404, without overriding real files', () => {
    expect(redirects().slice(2)).toEqual([
      { from: '/fi/*', to: '/fi/404.html', status: 404, force: false, conditions: undefined },
      { from: '/en/*', to: '/en/404.html', status: 404, force: false, conditions: undefined },
      { from: '/*', to: '/404.html', status: 404, force: false, conditions: undefined },
    ]);
  });
});
