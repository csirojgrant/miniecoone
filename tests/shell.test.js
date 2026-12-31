// Roadmap test for the app shell: works at desktop and phone widths.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { APPROACHES, VIEWS } from '../js/content.js';
import { isServer, replayIn } from './replay.js';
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

async function open(t, viewport, hash = '', options = {}) {
  const page = await browser.newPage({ viewport, ...options });
  const problems = [];
  await replayIn(page);
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  page.on('request', (r) => {
    if (!r.url().startsWith(base) && !r.url().startsWith('data:') && !isServer(r.url())) problems.push(`outside call: ${r.url()}`);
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
    await page.locator('summary').click();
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
  for (const control of await page.locator('nav a, .toggle label, .jump, .theme, summary').all()) {
    assert.ok((await control.boundingBox()).height >= 44);
  }
  await page.getByRole('button', { name: 'Go to the explanation' }).click();
  assert.ok(await page.locator('#teaching-body').isVisible());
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

test('the explanation starts closed, opens from the keyboard, and stays as left', async (t) => {
  const page = await open(t, SIZES.desktop);
  const body = page.locator('#teaching-body');
  const width = async () => (await page.locator('main').boundingBox()).width;
  assert.equal(await body.isVisible(), false);
  const wide = await width();

  await page.locator('summary').focus();
  await page.keyboard.press('Enter');
  await body.waitFor();
  assert.ok(await width() < wide, 'the view gets the spare room when the explanation is closed');

  await page.getByRole('link', { name: 'Medications', exact: true }).click();
  await page.getByRole('heading', { level: 1, name: VIEWS.medications.title }).waitFor();
  assert.ok(await body.isVisible());
  await page.reload();
  await body.waitFor();
  await page.locator('summary').click();
  await page.waitForFunction(() => localStorage.getItem('teaching') === 'closed');
  await page.reload();
  await page.locator('h1').waitFor();
  assert.equal(await body.isVisible(), false);
});

test('dark mode follows the device until it is chosen, then is remembered', async (t) => {
  const page = await open(t, SIZES.phone, '', { colorScheme: 'dark' });
  const button = page.getByRole('button', { name: 'Dark mode' });
  const pressed = () => button.getAttribute('aria-pressed');
  assert.equal(await pressed(), 'true');
  await page.emulateMedia({ colorScheme: 'light' });
  await page.locator('html[data-theme="light"]').waitFor();
  assert.equal(await pressed(), 'false');
  await button.click();
  assert.equal(await pressed(), 'true');
  await page.reload();
  await page.locator('html[data-theme="dark"]').waitFor();
  assert.equal(await pressed(), 'true');
});

for (const theme of ['light', 'dark']) {
  test(`${theme}: text has enough contrast in every view`, async (t) => {
    const page = await open(t, SIZES.desktop, '', { colorScheme: theme });
    await page.locator('summary').click();
    for (const viewId of Object.keys(VIEWS)) {
      await page.goto(`${base}#/${viewId}/live`);
      await page.getByRole('heading', { level: 1, name: VIEWS[viewId].title }).waitFor();
      await page.locator('#view[aria-busy="false"]').waitFor();
      const low = await page.evaluate(() => {
        const rgb = (colour) => colour.match(/[\d.]+/g).map(Number);
        const luminance = (colour) => {
          const [r, g, b] = rgb(colour).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        // The nearest ancestor that paints a background.
        const behind = (node) => {
          const colour = getComputedStyle(node).backgroundColor;
          return rgb(colour)[3] === 0 ? behind(node.parentElement) : colour;
        };
        return [...document.querySelectorAll('body *')]
          .filter((node) => node.checkVisibility() && [...node.childNodes].some((c) => c.nodeType === 3 && c.data.trim()))
          .map((node) => {
            const [a, b] = [luminance(getComputedStyle(node).color), luminance(behind(node))].sort((x, y) => y - x);
            return { text: node.textContent.slice(0, 30), ratio: (a + 0.05) / (b + 0.05) };
          })
          .filter(({ ratio }) => ratio < 4.5);
      });
      assert.deepEqual(low, [], viewId);
    }
  });
}
