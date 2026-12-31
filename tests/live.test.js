// Roadmap test for the live provider: recorded responses replay correctly, errors and timeouts show a clear
// message, and HTTP 429 is retried after a wait.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { FAILURE_NOTES, FAILURES } from '../js/content.js';
import { createLiveProvider } from '../js/providers/live.js';
import { createMockProvider } from '../js/providers/mock.js';
import { LIVE_SERVERS } from '../js/providers/settings.js';
import { createTerminology } from '../js/terminology.js';
import { ROWS } from '../js/views.js';
import { isServer, replayFetch, replayIn } from './replay.js';
import { serve } from './serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');

const load = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url)));
const patients = await load('data/patients.json');
const mockData = await load('data/mock-terminology.json');
const [FIRST, SECOND] = LIVE_SERVERS;
const reply = (status, body = {}, headers = {}) => new Response(JSON.stringify(body), { status, headers });
const live = (fetchFn, options = {}) => createLiveProvider({ servers: LIVE_SERVERS, fetchFn, pause: async () => {}, ...options });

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

test('recorded answers: every view shows the same as the stored list, for one release', async () => {
  const provider = live(replayFetch);
  const both = [createTerminology(provider), createTerminology(createMockProvider(mockData))];
  const today = new Date(2027, 0, 1);
  const same = async (viewId, patient) => {
    const [real, stored] = await Promise.all(both.map((terminology) => ROWS[viewId]({ patients, patient, terminology, today })));
    assert.deepEqual(real, stored, `${viewId} ${patient?.id}`);
  };
  await same('appointments');
  for (const patient of patients) {
    await same('record', patient);
    await same('medications', patient);
  }
  const { servers, releases, failures } = provider.report();
  assert.deepEqual([servers, releases, failures], [[FIRST], ['20261231'], []]);
});

test('recorded answers: unknown, inactive and out-of-list codes, and a search', async () => {
  const provider = live(replayFetch);
  assert.deepEqual(await provider.lookup('999999'), { found: false });
  assert.deepEqual(await provider.lookup('155574008'), { found: true, display: 'Asthma', active: false });
  assert.deepEqual(await provider.validateCode('999999', 'medicines'), { valid: false });
  assert.deepEqual(await provider.validateCode('195967001', 'medicines'), { valid: false });
  assert.deepEqual(await provider.validateCode('155574008', 'medicines'), { valid: false, active: false });
  const found = await provider.search(' asthma monit', 'visit-reasons');
  assert.ok(found.some(({ code, display }) => code === '275908000' && display === 'Asthma monitoring'));
  await assert.rejects(provider.search('x', 'formulary'), /No national value set/);

  const patient = { medications: [{ text: 'Old', code: '155574008', directions: 'None', status: 'current' }] };
  const [[cell]] = await ROWS.medications({ patient, terminology: createTerminology(provider) });
  assert.deepEqual(cell.notes, ['SNOMED CT: 155574008', 'Not in the medicines list', 'Inactive: needs review']);
});

test('HTTP 429 is retried after a wait, for as long as the server asks', async () => {
  const waits = [];
  const pause = async (ms) => { waits.push(ms); };
  const busyTwice = (headers) => {
    let calls = 0;
    return async (url) => { calls += 1; return calls < 3 ? reply(429, {}, headers) : replayFetch(url); };
  };
  const answer = { found: true, display: 'Asthma', active: true };
  assert.deepEqual(await live(busyTwice({ 'retry-after': '3' }), { pause }).lookup('195967001'), answer);
  // Without a time we can read, each wait is longer than the last.
  assert.deepEqual(await live(busyTwice(), { pause }).lookup('195967001'), answer);
  assert.deepEqual(waits, [3000, 3000, 2000, 4000]);

  const asked = [];
  const provider = live(async (url) => {
    asked.push(url.startsWith(FIRST) ? 'first' : 'second');
    return url.startsWith(FIRST) ? reply(429) : replayFetch(url);
  });
  assert.deepEqual(await provider.lookup('195967001'), answer);
  assert.deepEqual(asked, ['first', 'first', 'first', 'second'], 'a server that stays busy is left alone');
  assert.deepEqual(provider.report().failures.map((f) => f.reason), ['busy']);
});

test('each kind of failure has its own reason, and none is taken as "code not found"', async () => {
  const notHeld = { resourceType: 'OperationOutcome', issue: [{ code: 'not-found', details: { coding: [{ code: 'not-found' }] } }] };
  const noStatus = { resourceType: 'Parameters', parameter: [{ name: 'display', valueString: 'Asthma' }] };
  const never = (url, { signal }) => new Promise((_, reject) => { signal.addEventListener('abort', () => reject(signal.reason)); });
  const cases = {
    unreachable: async () => { throw new TypeError('Failed to fetch'); },
    timeout: never,
    busy: async () => reply(429),
    missing: async () => reply(404, notHeld),
    refused: async () => reply(500),
    unusable: async () => new Response('<html>Sign in to this network</html>'),
  };
  // Node does not stay open for a timeout alone.
  const stayOpen = setInterval(() => {}, 1000);
  try {
    for (const [reason, fetchFn] of Object.entries(cases)) {
      const provider = live(fetchFn, { timeoutMs: 20 });
      await assert.rejects(provider.lookup('195967001'), { name: 'TerminologyError', reason, server: SECOND });
      assert.deepEqual(provider.report().failures.map((f) => [f.server, f.reason]), [[FIRST, reason], [SECOND, reason]]);
    }
  } finally {
    clearInterval(stayOpen);
  }
  await assert.rejects(live(async () => reply(200, noStatus)).lookup('195967001'), { reason: 'unusable' }, 'a missing status is not assumed');
  assert.deepEqual(Object.keys(FAILURES), Object.keys(cases));
  assert.deepEqual(Object.keys(FAILURE_NOTES), Object.keys(cases));
});

test('at most four calls run at once, a failed server is not asked again, and leaving stops the rest', async () => {
  let running = 0;
  let most = 0;
  let toFirst = 0;
  const provider = live(async (url) => {
    running += 1;
    most = Math.max(most, running);
    await new Promise((resolve) => { setTimeout(resolve, 2); });
    running -= 1;
    if (!url.startsWith(FIRST)) return replayFetch(url);
    toFirst += 1;
    return reply(503);
  });
  const answers = await Promise.all(Array.from({ length: 12 }, () => provider.lookup('195967001')));
  assert.ok(answers.every(({ found }) => found));
  assert.equal(most, 4);
  assert.ok(toFirst <= 4, `${toFirst} calls to a server that had failed`);
  assert.equal(provider.report().failures.length, 1);

  const reader = new AbortController();
  let sent = 0;
  const left = live(async (url) => { sent += 1; reader.abort(); return replayFetch(url); }, { signal: reader.signal });
  await Promise.allSettled(Array.from({ length: 12 }, () => left.lookup('195967001')));
  assert.ok(sent <= 4, `${sent} calls sent after the reader left`);
  assert.deepEqual(left.report().failures, [], 'leaving is not a server fault');
});

async function open(t, hash, handler) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await replayIn(page);
  if (handler) await page.route((url) => isServer(url.href), handler);
  await page.goto(base + hash);
  return page;
}
const settled = (page) => page.locator('#view[aria-busy="false"]').waitFor();
const failFirst = (route) => (route.request().url().startsWith(FIRST) ? route.abort() : route.fallback());

test('in the browser: only codes are sent, and the panel says who answered, for which release', async (t) => {
  const sent = [];
  const page = await open(t, '#/medications/live/DEMO-PT09', (route) => {
    const request = route.request();
    sent.push(request);
    return route.fallback();
  });
  await settled(page);
  assert.match(await page.locator('#content').innerText(), /Apixaban/);
  assert.ok(sent.length > 0);
  for (const request of sent) {
    assert.equal(request.method(), 'GET');
    assert.deepEqual([...new URL(request.url()).searchParams.keys()], ['url', 'system', 'code']);
    assert.doesNotMatch(request.headers().referer ?? '', /DEMO-PT/);
  }
  const called = await page.locator('#called').textContent();
  assert.match(called, /Asked the live server to check that a code is in a value set \(5 calls\)/);
  assert.match(called, /Answered by tx\.ontoserver\.csiro\.au from SNOMED CT-AU release 20261231\./);
  assert.ok(called.includes(FIRST));
});

test('in the browser: the second server answers when the first cannot, and the panel says so', async (t) => {
  const page = await open(t, '#/record/live/DEMO-PT09', failFirst);
  await settled(page);
  assert.match(await page.locator('#content').innerText(), /Atrial fibrillation/);
  assert.match(await page.locator('#called').textContent(),
    /tx\.ontoserver\.csiro\.au could not be reached\. Answered by r4\.ontoserver\.csiro\.au/);
});

test('in the browser: a clear message when no server answers, and the other approaches still work', async (t) => {
  let respond = (route) => route.abort();
  const page = await open(t, '#/record/live/DEMO-PT09', (route) => respond(route));
  await settled(page);
  assert.ok((await page.getByRole('alert').innerText()).startsWith(FAILURES.unreachable));
  assert.match(await page.locator('#content').innerText(), /Sex recorded at birth/, 'the local details stay');
  assert.match(await page.locator('#called').textContent(), /tx\.\S+ could not be reached\. r4\.\S+ could not be reached\./);

  respond = (route) => route.fulfill({ status: 500, body: '{}', headers: { 'access-control-allow-origin': '*' } });
  await page.getByRole('link', { name: 'Medications', exact: true }).click();
  await page.getByRole('alert').filter({ hasText: FAILURES.refused }).waitFor();

  await page.locator('.toggle label', { hasText: 'Cached copy' }).click();
  await page.locator('#content', { hasText: 'Apixaban' }).waitFor();
});

test('in the browser: a slow server gets a waiting message, then a timeout message', async (t) => {
  const page = await browser.newPage();
  t.after(() => page.close());
  // Shortens the real time limit, so the test does not wait for it.
  await page.addInitScript(() => {
    const real = AbortSignal.timeout.bind(AbortSignal);
    AbortSignal.timeout = (ms) => real(ms / 20);
  });
  await page.route((url) => isServer(url.href), () => {});
  await page.goto(`${base}#/record/live/DEMO-PT09`);
  await page.getByText('Asking the terminology…').waitFor();
  await page.getByRole('alert').filter({ hasText: FAILURES.timeout }).waitFor();
});

test('in the browser: changing patient while waiting never shows the first patient’s rows', async (t) => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  let hold = false;
  const page = await open(t, '#/record/live/DEMO-PT09', async (route) => {
    if (hold) await held;
    return route.fallback();
  });
  await settled(page);
  hold = true;
  await page.getByLabel('Patient', { exact: true }).selectOption({ label: 'Theo Grevillea' });
  await page.getByText('Asking the terminology…').waitFor();
  assert.doesNotMatch(await page.locator('#content').innerText(), /Atrial fibrillation/);
  release();
  await page.locator('#content', { hasText: 'Migraine' }).waitFor();
});
