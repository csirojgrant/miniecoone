// Roadmap test for the licence notices: they show in every view and are in the repository, with the licence
// wording and the releases that the saved files were checked against. When a refresh brings a new release,
// this fails until the notices are updated.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { after, before, test } from 'node:test';
import { APPROACHES, VIEWS } from '../js/content.js';
import { replayIn } from './replay.js';
import { serve } from './serve.js';

const { chromium } = createRequire(import.meta.url)('playwright');

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
// Markdown wraps and quotes its lines, so compare the words only.
const flat = (text) => text.replace(/^> ?/gm, '').replace(/\s+/g, ' ');

const { items } = JSON.parse(await read('data/saved/index.json'));
const pronouns = JSON.parse(await read('data/saved/australian-pronouns.json')).copyright;
const sex = JSON.parse(await read('data/saved/biological-sex.json')).copyright;
const paragraph = (text, start) => flat(text.split('\n').find((line) => line.startsWith(start))).trim();

const WORDING = [
  // Clause 8.3.1 of the Australian National Terminology Licence Agreement.
  'This material includes materials licensed from the Australian Digital Health Agency on condition that all users ' +
    'comply, with respect to those licensed materials, with the terms and conditions on which the Australian ' +
    'Digital Health Agency makes those licensed material available.',
  paragraph(sex, 'This resource includes SNOMED'),
  paragraph(pronouns, 'This material contains content from LOINC'),
];

const versions = (system) => [...new Set(items.flatMap((item) => item.codeSystems)
  .filter((uri) => uri.startsWith(`${system}|`)).map((uri) => uri.split(/[|/]/).at(-1)))];

function assertNotices(text, place) {
  const words = flat(text);
  for (const wording of WORDING) assert.ok(words.includes(wording), `${place} is missing: ${wording}`);
  assert.deepEqual([...new Set(words.match(/SNOMED CT-AU \d{8}/g))],
    versions('http://snomed.info/sct').map((v) => `SNOMED CT-AU ${v}`), place);
  assert.match(words, /SNOMED CT International Edition \d{8}/, place);
  assert.deepEqual([...new Set(words.match(/LOINC \d+\.\d+/g))],
    versions('http://loinc.org').map((v) => `LOINC ${v}`), place);
}

let server;
let browser;

before(async () => {
  server = await serve();
  browser = await chromium.launch();
});

after(async () => {
  await browser?.close();
  server?.close();
});

for (const path of ['NOTICE.md', 'data/saved/NOTICE.md']) {
  test(`${path} holds the notices and releases`, async () => assertNotices(await read(path), path));
}

test('the notices show in every view and approach, and without JavaScript', async () => {
  const base = `http://127.0.0.1:${server.address().port}/`;
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await replayIn(page);
  for (const [viewId, view] of Object.entries(VIEWS)) {
    for (const approachId of Object.keys(APPROACHES)) {
      await page.goto(`${base}#/${viewId}/${approachId}`);
      await page.getByRole('heading', { level: 1, name: view.title }).waitFor();
      // innerText leaves out anything hidden.
      assertNotices(await page.locator('#licences').innerText(), `${viewId}/${approachId}`);
    }
  }
  assert.equal(flat(await page.locator('#pronouns-statement').innerText()).trim(), flat(pronouns).trim(), 'the whole pronouns statement');
  const plain = await browser.newPage({ javaScriptEnabled: false });
  await plain.goto(base);
  assertNotices(await plain.locator('#licences').innerText(), 'without JavaScript');
});
