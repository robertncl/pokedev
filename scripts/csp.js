import { createHash } from 'node:crypto';

// The Content Security Policy for the built page. Everything is self-hosted
// except the detail view's full-size artwork, which comes from GitHub, and the
// data: favicon. Inline scripts are allowed by hash only. Inline styles have to
// be allowed: the stylesheet is inlined, and prerendered elements carry `style`
// attributes, which hashes don't cover.
const POLICY = {
  'default-src': ["'self'"],
  'script-src': ["'self'"],
  'style-src': ["'self'", "'unsafe-inline'"],
  'img-src': ["'self'", 'data:', 'https://raw.githubusercontent.com'],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'none'"],
};

const CHARSET = /<meta charset="[^"]*"\s*\/?>/i;
const INLINE_SCRIPT = /<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/gi;

const sha256 = (text) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;

// Adds the policy as a <meta>, right after the charset so it precedes, and
// covers, everything else. Call it last: later changes to an inline script
// would no longer match its hash.
export function addCsp(html) {
  if (!CHARSET.test(html)) throw new Error('csp: <meta charset> not found in index.html');
  const hashes = [...html.matchAll(INLINE_SCRIPT)].map(([, code]) => sha256(code));
  const policy = { ...POLICY, 'script-src': [...POLICY['script-src'], ...hashes] };
  const content = Object.entries(policy)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');
  return html.replace(CHARSET, (charset) => `${charset}\n    <meta http-equiv="Content-Security-Policy" content="${content}" />`);
}
