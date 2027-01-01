// Roadmap test for the terminology interface: views never call a server directly.
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { APPROACHES, FORMULARY, VIEWS } from '../js/content.js';
import { addWorkingDays, ageText } from '../js/patients.js';
import { createMockProvider } from '../js/providers/mock.js';
import { createTerminology, OPERATIONS } from '../js/terminology.js';
import { ROWS } from '../js/views.js';
import { isServer, replayIn } from './replay.js';
import { serve } from './serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');

const root = new URL('../', import.meta.url);
const load = async (path) => JSON.parse(await readFile(new URL(path, root)));
const patients = await load('data/patients.json');
const mockData = await load('data/mock-terminology.json');
const { concepts } = mockData;
const newMock = () => createTerminology(createMockProvider(mockData));
const today = new Date(2026, 11, 24);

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

async function open(t, hash = '', prepare = async () => {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  t.after(() => page.close());
  await replayIn(page);
  await prepare(page);
  await page.goto(base + hash);
  await page.locator('#view[aria-busy="false"]').waitFor();
  return page;
}

test('only the providers and the patient loader can use the network, and only the interface uses providers', async () => {
  const files = (await readdir(new URL('js/', root), { recursive: true }))
    .map((name) => name.replaceAll('\\', '/'))
    .filter((name) => name.endsWith('.js'));
  assert.ok(files.includes('views.js') && files.includes('providers/mock.js'));
  for (const name of files) {
    if (name.startsWith('providers/')) continue;
    const source = await readFile(new URL(`js/${name}`, root), 'utf8');
    const network = source.match(/\bfetch\b|XMLHttpRequest|WebSocket|EventSource|sendBeacon|\bimport\s*\(|https?:\/\//g) ?? [];
    assert.deepEqual(network, name === 'patients.js' ? ['fetch'] : [], `${name} uses the network`);
    if (name !== 'terminology.js') {
      assert.doesNotMatch(source, /from\s+['"][^'"]*providers\//, `${name} bypasses the interface`);
    }
  }
  const loader = await readFile(new URL('js/patients.js', root), 'utf8');
  assert.deepEqual(loader.match(/load\('[^']*'\)/g), [`load('data/patients.json')`, `load('data/patient-coding.json')`]);
});

test('in the browser, only the live approach reads anything but the site’s own data files', async (t) => {
  const requested = new Set();
  let toServer = 0;
  const page = await open(t, '#/library/cached', async (p) => {
    p.on('request', (r) => ['fetch', 'xhr', 'websocket', 'eventsource', 'ping'].includes(r.resourceType()) && (isServer(r.url()) ? toServer += 1 : requested.add(r.url())));
  });
  for (const viewId of Object.keys(VIEWS)) {
    for (const approachId of Object.keys(APPROACHES)) {
      toServer = 0;
      await page.evaluate((hash) => { location.hash = hash; }, `#/${viewId}/${approachId}`);
      await page.getByRole('heading', { level: 1, name: VIEWS[viewId].title }).waitFor();
      await page.getByRole('heading', { level: 2, name: APPROACHES[approachId].label }).waitFor();
      await page.locator('#view[aria-busy="false"] tbody tr').first().waitFor();
      const source = VIEWS[viewId].placeholders ? 'mock terminology' : { live: 'live server', cached: 'saved copy', mapped: 'mock terminology' }[approachId];
      assert.equal(toServer > 0, source === 'live server', `${viewId}/${approachId}`);
      assert.ok((await page.locator('#called').textContent()).startsWith(`Asked the ${source} to `), `${viewId}/${approachId}`);
    }
  }
  const own = ['mock-terminology', 'patient-coding', 'patients', 'saved/australian-medication.used', 'saved/clinical-condition.used', 'saved/index', 'saved/reason-for-encounter.used'];
  assert.deepEqual([...requested].sort(), own.map((name) => `${base}data/${name}.json`));
});

test('what a view shows about a code comes from the provider', async () => {
  const answer = { found: true, valid: true, display: 'Term from this provider', active: true };
  const patient = patients.find((p) => p.id === 'DEMO-PT09');
  for (const viewId of Object.keys(VIEWS)) {
    const terminology = createTerminology({
      name: 'test', lookup: () => answer, validateCode: () => answer, search: () => [],
    });
    const rows = await ROWS[viewId]({ patients, patient, terminology, today });
    assert.ok(rows.length > 0);
    const coded = rows.filter((row) => !JSON.stringify(row).includes('No code: '));
    assert.equal(terminology.calls.length, coded.length, viewId);
    for (const row of coded) assert.ok(JSON.stringify(row).includes(answer.display), viewId);
  }
});

test('a provider missing a method is refused by name', () => {
  assert.throws(() => createTerminology({ name: 'half built', lookup() {} }), /half built is missing: validateCode, search/);
  assert.deepEqual(OPERATIONS, ['lookup', 'validateCode', 'search']);
});

test('mock provider: known, unknown and inactive codes', async () => {
  const mock = newMock();
  assert.deepEqual(await mock.lookup('195967001'), { found: true, display: 'Asthma', active: true });
  assert.deepEqual(await mock.lookup('DEMO-X'), { found: false });
  assert.equal((await mock.lookup('DEMO-L3')).active, false);
  assert.equal((await mock.validateCode('23599011000036100', 'medicines')).valid, true);
  assert.deepEqual(await mock.validateCode('195967001', 'medicines'), { valid: false });
  assert.deepEqual(await mock.validateCode('DEMO-X', 'medicines'), { valid: false });
  assert.deepEqual(await mock.search(' ASTHMA', 'visit-reasons'), [{ code: '275908000', display: 'Asthma monitoring' }]);
  assert.deepEqual((await mock.search('', 'formulary')).map((c) => c.code), ['DEMO-L1', 'DEMO-L2'], 'inactive codes are left out');
  assert.equal(mock.calls.length, 8);
});

test('mock codes are unique, only the library has placeholders, and they cover every patient and library code', () => {
  const sets = new Map(concepts.map((c) => [c.code, c.valueSet]));
  assert.equal(sets.size, concepts.length);
  for (const { code, valueSet } of concepts) assert.match(code, valueSet === 'formulary' ? /^DEMO-L[0-9]+$/ : /^[0-9]+$/);
  const check = (code, valueSet) => code && assert.equal(sets.get(code), valueSet, code);
  for (const p of patients) {
    p.problems.forEach((x) => check(x.code, 'problems'));
    p.medications.forEach((x) => check(x.code, 'medicines'));
    p.appointments.forEach((x) => check(x.reason.code, 'visit-reasons'));
  }
  FORMULARY.forEach((x) => check(x.code, 'formulary'));
});

test('an inactive or unknown code is flagged and left as it is', async () => {
  const library = await ROWS.library({ terminology: newMock() });
  assert.deepEqual(library[2], [
    'Example item 3', 'Example discontinued pack', { text: 'DEMO-L3', notes: ['Inactive: needs review'] },
  ]);
  const patient = {
    problems: [{ text: 'Old entry', code: '999999', status: 'current' }],
    medications: [{ text: 'Old medicine', code: '999998', directions: 'None', status: 'ceased' }],
  };
  const [problem] = await ROWS.record({ patient, terminology: newMock() });
  assert.deepEqual(problem, [{ text: 'Old entry', notes: ['SNOMED CT: 999999', 'Code not found'] }, 'Current']);
  const inactive = createTerminology({ name: 'test', lookup: () => ({ found: true, active: false }), validateCode() {}, search() {} });
  assert.deepEqual((await ROWS.record({ patient, terminology: inactive }))[0][0].notes, ['SNOMED CT: 999999', 'Inactive: needs review']);
  const [medicine] = await ROWS.medications({ patient, terminology: newMock() });
  assert.deepEqual(medicine, [
    { text: 'Old medicine', notes: ['SNOMED CT: 999998', 'Not in the medicines list'] }, { text: 'None', notes: ['Ceased'] },
  ]);
});

test('an entry with no code says why, and nothing is asked about it', async () => {
  const terminology = newMock();
  const patient = {
    problems: [{ text: 'A treatment', whyNoCode: 'the list covers conditions', status: 'current' }],
    medications: [{ text: 'A brand', code: '21393011000036106', codeNote: 'The brand is left out.', directions: 'None', status: 'current' }],
  };
  assert.deepEqual(await ROWS.record({ patient, terminology }),
    [[{ text: 'A treatment', notes: ['No code: the list covers conditions'] }, 'Current']]);
  assert.equal(terminology.calls.length, 0);
  const [[medicine]] = await ROWS.medications({ patient, terminology });
  assert.deepEqual(medicine.notes, ['SNOMED CT: 21393011000036106', 'Coded term: Testosterone undecanoate', 'The brand is left out.']);
});

test('ages and appointment days', () => {
  assert.equal(ageText('2026-04-10', today), '8 months');
  assert.equal(ageText('2024-12-25', today), '23 months');
  assert.equal(ageText('2024-12-24', today), '2 years');
  assert.equal(ageText('1949-03-12', today), '77 years');
  const thursday = today;
  assert.equal(addWorkingDays(thursday, 1).toDateString(), 'Fri Dec 25 2026');
  assert.equal(addWorkingDays(thursday, 2).toDateString(), 'Mon Dec 28 2026');
  assert.equal(addWorkingDays(new Date(2026, 11, 26), 1).toDateString(), 'Mon Dec 28 2026');
});

test('the patient chosen is kept between views, in the address and on Back', async (t) => {
  const page = await open(t, '#/record/live');
  assert.ok((await page.locator('#content').innerText()).includes('Atrial fibrillation'));
  const reaches = (text) => page.locator('#content', { hasText: text }).waitFor();

  await page.getByLabel('Patient', { exact: true }).selectOption({ label: 'Theo Grevillea' });
  await reaches('Migraine');
  assert.ok(page.url().endsWith('#/record/live/DEMO-PT04'));
  const details = await page.locator('.details').innerText();
  assert.match(details, /Sex recorded at birth\s+Female\s+SNOMED CT: 248152002/);
  assert.match(details, /Gender\s+Man or male\s+SNOMED CT: 446151000124109\s+Coded term: Identifies as male gender/);
  assert.match(details, /Ethnicity\s+Torres Strait Islander, Irish\s+No code: /);

  await page.getByRole('link', { name: 'Medications', exact: true }).click();
  await reaches('Testosterone');
  await page.goBack();
  await reaches('Migraine');
  await page.goBack();
  await reaches('Atrial fibrillation');
  assert.equal(await page.getByLabel('Patient', { exact: true }).inputValue(), 'DEMO-PT09');

  await page.goto(`${base}#/record/live/DEMO-PT01`);
  await reaches('No problems recorded');
  assert.equal(await page.locator('#called').textContent(), 'Nothing. There were no codes to ask about.');
});

test('a clear message shows when the terminology or the patients do not load', async (t) => {
  const page = await open(t, '#/record/cached', (p) => p.route('**/clinical-condition.used.json', (r) => r.abort()));
  assert.match(await page.getByRole('alert').innerText(), /terminology did not answer/);
  assert.match(await page.locator('#called').textContent(), /did not answer/);
  await page.unroute('**/clinical-condition.used.json');
  await page.getByRole('link', { name: 'Medications', exact: true }).click();
  await page.locator('#content', { hasText: 'Apixaban' }).waitFor();

  for (const file of ['patients.json', 'patient-coding.json']) {
    const other = await browser.newPage();
    t.after(() => other.close());
    await other.route(`**/${file}`, (r) => r.abort());
    await other.goto(base);
    assert.match(await other.getByRole('alert').innerText(), /patient data did not load/, file);
  }
});

test('small phone: every patient fits without breaking words', async (t) => {
  const page = await open(t, '#/record');
  await page.setViewportSize({ width: 320, height: 640 });
  for (const viewId of ['record', 'medications', 'appointments', 'library']) {
    for (const { id } of VIEWS[viewId].onePatient ? patients : [patients[0]]) {
      const patient = VIEWS[viewId].onePatient ? `/${id}` : '';
      await page.goto(`${base}#/${viewId}/live${patient}`);
      await page.getByRole('heading', { level: 1, name: VIEWS[viewId].title }).waitFor();
      await page.locator('#view[aria-busy="false"]').waitFor();
      const { overflow, clipped } = await page.evaluate(() => ({
        // The table can outgrow its column before the page itself scrolls.
        overflow: Math.max(
          document.documentElement.scrollWidth - document.documentElement.clientWidth,
          (document.querySelector('table')?.offsetWidth ?? 0) - document.getElementById('content').clientWidth,
        ),
        // One word on two lines has more than one box.
        clipped: [...document.querySelectorAll('th, td')].flatMap((cell) => {
          const node = cell.firstChild;
          return [...node.textContent.matchAll(/[^\s\/-]+/g)].filter((word) => {
            const range = document.createRange();
            range.setStart(node, word.index);
            range.setEnd(node, word.index + word[0].length);
            return new Set([...range.getClientRects()].map((box) => box.top)).size > 1;
          }).map((word) => word[0]);
        }),
      }));
      assert.equal(overflow, 0, `${viewId} ${id} is ${overflow}px too wide`);
      assert.deepEqual(clipped, [], `${viewId} ${id} breaks words`);
    }
  }
});
