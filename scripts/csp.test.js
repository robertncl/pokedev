// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { describe, expect, it } from 'vitest';
import { addCsp } from './csp.js';

const page = (head) => `<!doctype html><html><head><meta charset="UTF-8" />${head}</head><body></body></html>`;
const policyOf = (html) => html.match(/http-equiv="Content-Security-Policy" content="([^"]*)"/)[1];
const hashOf = (code) => `'sha256-${createHash('sha256').update(code).digest('base64')}'`;

describe('addCsp', () => {
  it('allows inline scripts by hash, never with unsafe-inline', () => {
    const policy = policyOf(addCsp(page('<script>one()</script><script>\n  two()\n</script>')));
    const scripts = policy.split('; ').find((directive) => directive.startsWith('script-src'));
    expect(scripts).toBe(`script-src 'self' ${hashOf('one()')} ${hashOf('\n  two()\n')}`);
  });

  it('does not hash external scripts', () => {
    const policy = policyOf(addCsp(page('<script type="module" crossorigin src="/assets/index.js"></script>')));
    expect(policy).toContain("script-src 'self';");
  });

  it('comes before every script and style in the real page', async () => {
    const html = addCsp(await readFile(new URL('../index.html', import.meta.url), 'utf8'));
    expect(html.indexOf('Content-Security-Policy')).toBeLessThan(html.search(/<(script|style|link)/));
    expect(policyOf(html)).toMatch(/script-src 'self' 'sha256-[^']+';/);
  });

  it('fails loudly when there is nowhere to put the policy', () => {
    expect(() => addCsp('<html></html>')).toThrow('charset');
  });
});
