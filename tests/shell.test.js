// Roadmap test for the app shell: works at desktop and phone widths.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { APPROACHES, VIEWS } from '../js/content.js';
import { serve } from './serve.js';

// require() also finds a globally installed Playwright through NODE_PATH; import does not.
const { chromium } = createRequire(import.meta.url)('playwright');

const SIZES = {
  desktop: { width: 1280, height: 800 },
  phone: { width: 390, height: 844 },
  'small phone': { width: 320, height: 640 },
};

let server;
let browser;
let base;

before(async () => {
  server = await serve();
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

async function open(t, viewport, hash = '') {
  const page = await browser.newPage({ viewport });
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => {
    if (!r.url().startsWith(base) && !r.url().startsWith('data:')) problems.push(`outside call: ${r.url()}`);
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(problems, []);
  });
  await page.goto(base + hash);
  await page.locator('h1').waitFor();
  return page;
}

for (const [size, viewport] of Object.entries(SIZES)) {
  test(`${size}: every view and approach fits, with the notice and teaching panel`, async (t) => {
    const page = await open(t, viewport);
    for (const [viewId, view] of Object.entries(VIEWS)) {
      await page.getByRole('link', { name: view.label, exact: true }).click();
      await page.getByRole('heading', { level: 1, name: view.title }).waitFor();
      assert.equal(await page.locator('nav [aria-current="page"]').innerText(), view.label);

      for (const [approachId, approach] of Object.entries(APPROACHES)) {
        await page.locator('.toggle label', { hasText: approach.label }).click();
        await page.getByRole('heading', { level: 2, name: approach.label }).waitFor();
        await page.locator('#view[aria-busy="false"]').waitFor();
        const panel = await page.locator('#teaching').innerText();
        for (const text of [view.calls[approachId], view.why, approach.tradeoff]) {
          assert.ok(panel.includes(text), `${viewId}/${approachId} panel is missing: ${text}`);
        }
        assert.ok(await page.getByText('Demonstration only, not for clinical use.').isVisible());
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
        );
        assert.equal(overflow, 0, `${viewId}/${approachId} scrolls sideways by ${overflow}px`);
      }
    }
  });

  test(`${size}: teaching panel is ${size === 'desktop' ? 'beside' : 'below'} the view`, async (t) => {
    const page = await open(t, viewport);
    const view = await page.locator('main').boundingBox();
    const panel = await page.locator('#teaching').boundingBox();
    if (size === 'desktop') {
      assert.ok(panel.x >= view.x + view.width);
      assert.equal(panel.y, view.y);
    } else {
      assert.ok(panel.y >= view.y + view.height);
      assert.equal(panel.x, view.x);
    }
  });
}

test('phone: controls are at least 44px high and the panel is one tap away', async (t) => {
  const page = await open(t, SIZES.phone);
  for (const control of await page.locator('nav a, .toggle label, .jump').all()) {
    assert.ok((await control.boundingBox()).height >= 44);
  }
  await page.getByRole('button', { name: 'Go to the explanation' }).click();
  const heading = await page.locator('#teaching-title').boundingBox();
  const notice = await page.locator('#demo-notice').boundingBox();
  assert.ok(heading.y >= notice.y + notice.height, 'heading is hidden behind the notice');
  assert.ok(heading.y < SIZES.phone.height, 'heading is off screen');
});

test('a link opens a view and approach, and an unknown link falls back', async (t) => {
  const page = await open(t, SIZES.desktop, '#/medications/cached');
  assert.equal(await page.locator('h1').innerText(), VIEWS.medications.title);
  assert.ok(await page.locator('input[value="cached"]').isChecked());
  await page.evaluate(() => { location.hash = '#/constructor/toString'; });
  await page.getByRole('heading', { level: 1, name: VIEWS.appointments.title }).waitFor();
});

test('each view remembers its approach, and Back undoes a change', async (t) => {
  const page = await open(t, SIZES.desktop, '#/record');
  await page.locator('.toggle label', { hasText: APPROACHES.mapped.label }).click();
  await page.getByRole('heading', { level: 2, name: APPROACHES.mapped.label }).waitFor();
  await page.getByRole('link', { name: 'Medications', exact: true }).click();
  await page.getByRole('heading', { level: 1, name: VIEWS.medications.title }).waitFor();
  assert.ok(await page.locator('input[value="live"]').isChecked());
  await page.getByRole('link', { name: 'Patient record', exact: true }).click();
  await page.getByRole('heading', { level: 1, name: VIEWS.record.title }).waitFor();
  assert.ok(await page.locator('input[value="mapped"]').isChecked());
  for (const [title, approach] of [
    [VIEWS.medications.title, 'live'],
    [VIEWS.record.title, 'mapped'],
    [VIEWS.record.title, 'live'],
  ]) {
    await page.goBack();
    await page.getByRole('heading', { level: 1, name: title }).waitFor();
    await page.getByRole('heading', { level: 2, name: APPROACHES[approach].label }).waitFor();
    assert.ok(await page.locator(`input[value="${approach}"]`).isChecked());
  }
});

test('keyboard: arrow keys change the approach without losing focus', async (t) => {
  const page = await open(t, SIZES.desktop);
  await page.locator('input[value="live"]').focus();
  await page.keyboard.press('ArrowRight');
  await page.getByRole('heading', { level: 2, name: APPROACHES.cached.label }).waitFor();
  assert.equal(await page.evaluate(() => document.activeElement.value), 'cached');
});
