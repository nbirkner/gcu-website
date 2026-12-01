// Run: NODE_PATH=<dir with playwright installed> node --test tests/*.test.mjs
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';

const { chromium } = createRequire(import.meta.url)('playwright');
const page_url = new URL('../index.html', import.meta.url).href;
let browser;

before(async () => { browser = await chromium.launch(); });
after(() => browser.close());

async function send(status, body) {
  const page = await browser.newPage();
  await page.route(/^https?:/, (route) =>
    route.request().url().startsWith('https://formsubmit.co/ajax/')
      ? route.fulfill({ status, contentType: 'application/json', body })
      : route.abort());
  await page.goto(page_url);
  await page.locator('.nav-cta').click();
  await page.fill('[name=nombre]', 'Prueba');
  await page.fill('[name=correo]', 'prueba@example.com');
  await page.click('#waitBtn');
  await page.waitForFunction(() => !document.getElementById('waitBtn')?.disabled);
  const result = {
    thanked: await page.locator('#waitForm [role=status]').count() === 1,
    errorShown: await page.locator('#formError:not([hidden])').count() === 1,
  };
  await page.close();
  return result;
}

test('a delivered request thanks the visitor', async () => {
  assert.deepEqual(await send(200, '{"success":"true","message":"The form was submitted successfully."}'), { thanked: true, errorShown: false });
});

// the lost-lead case: FormSubmit refuses with HTTP 200
test('a refused request with HTTP 200 shows the error, not the thanks', async () => {
  assert.deepEqual(await send(200, '{"success":"false","message":"This form needs Activation."}'), { thanked: false, errorShown: true });
});

test('a server error shows the error', async () => {
  assert.deepEqual(await send(500, '{}'), { thanked: false, errorShown: true });
});

