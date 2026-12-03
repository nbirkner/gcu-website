// Run: NODE_PATH=<dir with playwright installed> node --test tests/*.test.mjs
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('../', import.meta.url);
const TYPES = { '.html': 'text/html', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
let browser, server, base;
const stalled = [];

before(async () => {
  // Serves the repo, but never finishes a below-the-fold photo, like a slow phone connection
  server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/$/, '/index.html');
    if (path.endsWith('img-006.jpg')) return stalled.push(res);
    try {
      const body = await readFile(new URL('.' + path, root));
      res.writeHead(200, { 'Content-Type': TYPES[path.slice(path.lastIndexOf('.'))] || 'application/octet-stream' });
      res.end(body);
    } catch {
      res.writeHead(404).end();
    }
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});
after(async () => {
  for (const res of stalled) res.destroy();
  await browser.close();
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

async function openPage(options = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, ...options });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.abort());
  await page.goto(base, { waitUntil: 'domcontentloaded' });
  return page;
}

test('the loader lifts once the hero photo is in, without waiting for every photo on the page', async () => {
  const page = await openPage();
  await page.waitForSelector('#loader.gone', { state: 'attached', timeout: 5000 });
  assert.equal(await page.evaluate(() => performance.getEntriesByType('navigation')[0].loadEventStart), 0, 'window load has not fired');
  assert.equal(await page.locator('#heroTitle .mask-line.play').count(), await page.locator('#heroTitle .mask-line').count());
  await page.close();
});

test('with reduced motion the hero shows at once, also before window load', async () => {
  const page = await openPage({ reducedMotion: 'reduce' });
  await page.waitForSelector('#loader.gone', { state: 'attached', timeout: 2000 });
  await page.close();
});
