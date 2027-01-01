// Roadmap test for the cached provider: it gives the same answers as the live provider for the same release, and every
// view works with the server unreachable or empty.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { VIEWS } from '../js/content.js';
import { createCachedProvider, loadCachedProvider } from '../js/providers/cached.js';
import { createLiveProvider } from '../js/providers/live.js';
import { SNOMED, VALUE_SETS } from '../js/providers/national.js';
import { LIVE_SERVERS } from '../js/providers/settings.js';
import { createTerminology } from '../js/terminology.js';
import { ROWS } from '../js/views.js';
import { codesUsed } from '../scripts/save-terminology.js';
import { isServer, replayFetch } from './replay.js';
import { serve } from './serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');

const load = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const patients = await load('data/patients.json');
const readSaved = (file) => load(`data/saved/${file}`);
const cached = await loadCachedProvider(readSaved);
const newLive = () => createLiveProvider({ servers: LIVE_SERVERS, fetchFn: replayFetch });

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

test('same answers as the live provider, for the same release, for every code the patients use', async () => {
  const live = newLive();
  const used = codesUsed(patients);
  for (const code of [...used.problems, ...used.visitReasons]) {
    assert.deepEqual(cached.lookup(code), await live.lookup(code), code);
  }
  for (const code of used.medications) {
    assert.deepEqual(cached.validateCode(code, 'medicines'), await live.validateCode(code, 'medicines'), code);
  }
  assert.deepEqual(live.report().failures, []);
  assert.deepEqual(cached.report().releases, live.report().releases);

  const rowsFrom = async (provider) => {
    const terminology = createTerminology(provider);
    const today = new Date(2027, 0, 2);
    return Promise.all([
      ROWS.appointments({ patients, terminology, today }),
      ...patients.flatMap((patient) => [ROWS.record({ patient, terminology }), ROWS.medications({ patient, terminology })]),
    ]);
  };
  assert.deepEqual(await rowsFrom(cached), await rowsFrom(live));
});

test('the copy holds only the codes the patients use', () => {
  const used = codesUsed(patients);
  for (const [valueSet, codes] of [['problems', used.problems], ['medicines', used.medications], ['visit-reasons', used.visitReasons]]) {
    assert.deepEqual(cached.search('', valueSet).map(({ code }) => code).sort(), codes, valueSet);
  }
});

test('search finds saved codes by the start of each word, and only ones the live search also finds', async () => {
  const found = cached.search(' ASTHMA monit', 'visit-reasons');
  assert.deepEqual(found, [{ code: '275908000', display: 'Asthma monitoring' }]);
  const real = await newLive().search('asthma monit', 'visit-reasons');
  for (const entry of found) assert.ok(real.some(({ code, display }) => code === entry.code && display === entry.display));
  assert.deepEqual(cached.search('sthma', 'visit-reasons'), []);
  assert.throws(() => cached.search('x', 'formulary'), /No national value set/);
});

test('a code outside the copy is "not checked", never "not found"', async () => {
  assert.deepEqual(cached.lookup('999999'), { found: false, notSaved: true });
  assert.deepEqual(cached.validateCode('195967001', 'medicines'), { valid: false, notSaved: true });
  const patient = {
    problems: [{ text: 'Old', code: '999999', status: 'current' }],
    medications: [{ text: 'Old', code: '999999', directions: 'None', status: 'current' }],
  };
  const terminology = createTerminology(cached);
  for (const view of ['record', 'medications']) {
    const [[cell]] = await ROWS[view]({ patient, terminology });
    assert.deepEqual(cell.notes, ['SNOMED CT: 999999', 'Not in the saved copy, so not checked'], view);
  }
});

test('a saved code that is inactive is flagged and not offered, and one the server left out is not valid', async () => {
  const entry = { url: VALUE_SETS.medicines, saved: '2027-01-02' };
  const saved = {
    compose: { include: [{ system: SNOMED, concept: [{ code: '1' }, { code: '2' }] }] },
    expansion: { contains: [{ system: SNOMED, code: '1', display: 'Old tablet', inactive: true }] },
  };
  const provider = createCachedProvider([{ entry, saved }]);
  assert.deepEqual(provider.validateCode('1', 'medicines'), { valid: true, display: 'Old tablet', active: false });
  assert.equal(provider.lookup('1').active, false);
  assert.deepEqual(provider.search('old', 'medicines'), []);
  assert.deepEqual(provider.validateCode('2', 'medicines'), { valid: false });
  const patient = { medications: [{ text: 'Old tablet', code: '1', directions: 'None', status: 'current' }] };
  const [[cell]] = await ROWS.medications({ patient, terminology: createTerminology(provider) });
  assert.deepEqual(cell.notes, ['SNOMED CT: 1', 'Inactive: needs review']);
});

test('a missing list is an error, not an empty answer', async () => {
  await assert.rejects(loadCachedProvider(async () => ({ items: [] })), /No saved copy of .*clinical-condition-1/);
});

const SERVER_STATES = {
  unreachable: (route) => route.abort(),
  empty: (route) => route.fulfill({
    status: 404, headers: { 'access-control-allow-origin': '*' }, contentType: 'application/fhir+json',
    body: JSON.stringify({ resourceType: 'OperationOutcome', issue: [{ severity: 'error', code: 'not-found' }] }),
  }),
};

for (const [state, answer] of Object.entries(SERVER_STATES)) {
  test(`in the browser: every view works from the copy with the server ${state}`, async (t) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    t.after(() => page.close());
    let sent = 0;
    await page.route((url) => isServer(url.href), (route) => { sent += 1; return answer(route); });
    // The live approach fails first, which shows that the server really is out of action.
    await page.goto(`${base}#/record/live`);
    await page.getByRole('alert').waitFor();
    const toLive = sent;
    assert.ok(toLive > 0);

    for (const [viewId, view] of Object.entries(VIEWS)) {
      for (const { id } of view.onePatient ? patients : [patients[0]]) {
        await page.goto(`${base}#/${viewId}/cached${view.onePatient ? `/${id}` : ''}`);
        await page.getByRole('heading', { level: 1, name: view.title }).waitFor();
        await page.locator('#view[aria-busy="false"]').waitFor();
        assert.equal(await page.getByRole('alert').count(), 0, `${viewId} ${id}`);
        const text = await page.locator('#content').innerText();
        assert.doesNotMatch(text, /not found|Not in the/, `${viewId} ${id}`);
        assert.ok(await page.locator('#content tbody tr').count() || text.includes(view.empty), `${viewId} ${id}`);
      }
    }
    assert.equal(sent, toLive, 'the cached approach never calls a server');

    await page.goto(`${base}#/medications/cached/DEMO-PT09`);
    await page.locator('#content', { hasText: 'Apixaban' }).waitFor();
    assert.equal(await page.locator('#called').textContent(),
      'Asked the saved copy to check that a code is in a value set (5 calls). No server was called. ' +
      'The copy is from SNOMED CT-AU release 20261231, and last changed on 31 December 2026.');
  });
}
