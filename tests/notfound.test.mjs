// Run: node --test tests/notfound.test.mjs (no dependencies)
// Vercel serves /404.html for any missing path on a static site; without it
// visitors get Vercel's bare plain-text NOT_FOUND page.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const file = new URL('404.html', root);

test('a branded Spanish 404 page exists and stays out of search', () => {
  assert.ok(existsSync(file), '404.html is missing');
  const html = readFileSync(file, 'utf8');
  assert.match(html, /<html lang="es">/);
  assert.match(html, /<meta name="robots" content="noindex" \/>/);
  assert.match(html, /<h1>[^<]+<\/h1>/);
  assert.match(html, /<a class="home" href="\/">/);
});

// The page is served at whatever path was missing, e.g. /servicios/viejo,
// so relative asset paths would resolve against that path and break.
test('every local asset on the 404 page is root-relative and exists', () => {
  const html = readFileSync(file, 'utf8');
  const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((ref) => !/^(https?:|mailto:|tel:|#)/.test(ref));
  assert.ok(refs.length > 0);
  for (const ref of refs) {
    assert.ok(ref.startsWith('/'), `${ref} is relative`);
    if (ref !== '/') assert.ok(existsSync(new URL(ref.slice(1), root)), ref);
  }
  for (const tag of html.match(/<img\b[^>]*>/g)) assert.match(tag, /\bwidth="\d+"[^>]*\bheight="\d+"/);
});
