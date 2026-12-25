// Roadmap test for the saved resources: each has its address, version, release, date and count, and is valid
// FHIR R4, and a second run reports what changed. Nothing here calls a server.
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import Ajv from 'ajv';
import { describe, saveTerminology } from '../scripts/save-terminology.js';

const root = new URL('../', import.meta.url);
const load = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const { items } = await load('scripts/saved-items.json');
const index = await load('data/saved/index.json');
const isFhir = new Ajv({ strict: false }).compile(await load('tests/fhir-r4-terminology.schema.json'));

// The published JSON schema does not insist on the fields FHIR requires, so those are checked here.
function assertFhir(resource, label) {
  assert.ok(isFhir(resource), `${label}: ${isFhir.errors?.find((e) => e.keyword !== 'oneOf')?.message}`);
  assert.ok(resource.status, `${label} has no status`);
  if (resource.resourceType === 'CodeSystem') assert.ok(resource.content, `${label} has no content`);
  if (resource.expansion) assert.ok(resource.expansion.timestamp, `${label} has no timestamp`);
}

test('every listed item is saved with its address, version, release, date and count', () => {
  assert.deepEqual(index.items.map((x) => x.name), items.map((x) => x.name));
  for (const [i, entry] of index.items.entries()) {
    assert.equal(entry.url, items[i].url);
    assert.ok(entry.address.startsWith('https://') && entry.address.includes(`/${entry.type}/`), entry.name);
    assert.ok(entry.version, `${entry.name} has no version`);
    assert.match(entry.date, /^\d{4}-\d{2}-\d{2}/, entry.name);
    assert.match(entry.saved, /^\d{4}-\d{2}-\d{2}$/, entry.name);
    assert.ok(entry.count > 0, entry.name);
    const usesSnomed = entry.codeSystems.some((uri) => uri.startsWith('http://snomed.info/sct|'));
    if (usesSnomed) assert.match(entry.release, /^\d{8}$/, entry.name);
    else assert.equal(entry.release, null, entry.name);
  }
});

test('saved files are valid FHIR R4 and agree with the index', async () => {
  const expected = ['NOTICE.md', 'index.json'];
  for (const [i, entry] of index.items.entries()) {
    const definition = await load(`data/saved/${entry.definition}`);
    expected.push(entry.definition);
    assertFhir(definition, entry.definition);
    assert.equal(definition.resourceType, entry.type);
    assert.equal(definition.url, entry.url);
    assert.equal(definition.version, entry.version);
    assert.equal(definition.date, entry.date);
    assert.equal(Boolean(entry.expansion), items[i].members === true, `${entry.name}: members saved only when listed`);
    if (!entry.expansion) continue;
    const expanded = await load(`data/saved/${entry.expansion}`);
    expected.push(entry.expansion);
    assertFhir(expanded, entry.expansion);
    assert.equal(expanded.url, entry.url);
    assert.equal(expanded.expansion.contains.length, entry.count);
    for (const { system, code, display } of expanded.expansion.contains) assert.ok(system && code && display, code);
  }
  assert.deepEqual((await readdir(new URL('data/saved/', root))).sort(), expected.sort());
});

test('the FHIR check refuses a wrong field, a wrong type and a missing status', () => {
  const good = { resourceType: 'ValueSet', status: 'draft' };
  assertFhir(good, 'good');
  for (const broken of [{ ...good, colour: 'red' }, { ...good, compose: 'all' }, { resourceType: 'ValueSet' }]) {
    assert.throws(() => assertFhir(broken, 'broken'));
  }
});

// A made-up server with one list, so changes can be planted.
const SERVER = 'https://example.org/fhir';
const URL_ = 'https://example.org/ValueSet/fruit';
const SYSTEM = 'http://snomed.info/sct';
const LISTED = [{ name: 'fruit', type: 'ValueSet', url: URL_, members: true }];

function fakeServer({ concepts, version = '1', release = '20261130', saved = 'one' }) {
  const definition = {
    resourceType: 'ValueSet', id: 'fruit', meta: { versionId: saved }, url: URL_, version, status: 'draft', date: '2026-01-01',
    compose: { include: [{ system: SYSTEM, concept: concepts.map(({ code }) => ({ code })) }] },
  };
  const expansion = {
    timestamp: new Date().toISOString(), total: concepts.length,
    parameter: [{ name: 'used-codesystem', valueUri: `${SYSTEM}|${SYSTEM}/32506021000036107/version/${release}` }],
    contains: concepts.map((c) => ({ system: SYSTEM, ...c })),
  };
  return async (url) => {
    if (url.includes('$expand')) return Response.json({ ...definition, expansion });
    if (url.includes('?')) return Response.json({ resourceType: 'Bundle', entry: [{ resource: definition }] });
    return Response.json(definition);
  };
}

const APPLE = { code: 'A', display: 'Apple' };
const PEAR = { code: 'B', display: 'Pear' };
const PLUM = { code: 'C', display: 'Plum' };

async function setUp(t) {
  const directory = await mkdtemp(join(tmpdir(), 'saved-'));
  t.after(() => rm(directory, { recursive: true }));
  const run = (fetchFn, options) => saveTerminology({
    server: SERVER, items: LISTED, directory, today: '2026-12-26', fetchFn, pause: async () => {}, ...options,
  });
  const contents = async () => Object.fromEntries(await Promise.all(
    (await readdir(directory)).map(async (name) => [name, await readFile(join(directory, name), 'utf8')]),
  ));
  await run(fakeServer({ concepts: [APPLE, PEAR] }));
  return { run, contents };
}

test('a second run with no change says so and leaves the files alone', async (t) => {
  const { run, contents } = await setUp(t);
  const before = await contents();
  assert.deepEqual(Object.keys(before).sort(), ['fruit.expansion.json', 'fruit.json', 'index.json']);
  // The server's own save time moves when the same content is loaded again. That is not a change.
  const report = await run(fakeServer({ concepts: [APPLE, PEAR], saved: 'two' }), { today: '2027-01-26' });
  assert.equal(describe(report), 'fruit: no change (2 concepts)');
  assert.deepEqual(await contents(), before);
});

test('a second run reports concepts added, removed, renamed and made inactive, and a new release', async (t) => {
  const { run, contents } = await setUp(t);
  const changed = fakeServer({
    concepts: [{ ...APPLE, display: 'Red apple', inactive: true }, PLUM], version: '2', release: '20261231',
  });
  const before = await contents();
  const checked = await run(changed, { check: true, today: '2027-01-26' });
  assert.deepEqual(await contents(), before, '--check saves nothing');

  const text = describe(await run(changed, { today: '2027-01-26' }));
  assert.equal(describe(checked), text);
  for (const line of [
    'version: 1 to 2',
    'definition changed',
    `added: ${SYSTEM}|C Plum`,
    `removed: ${SYSTEM}|B Pear`,
    `renamed: ${SYSTEM}|A "Apple" to "Red apple"`,
    `now inactive, needs review: ${SYSTEM}|A Red apple`,
  ]) assert.ok(text.includes(line), `missing: ${line}\n${text}`);
  assert.match(text, /code system versions: .*20261130 to .*20261231/);

  const [entry] = JSON.parse((await contents())['index.json']).items;
  assert.deepEqual([entry.version, entry.release, entry.saved], ['2', '20261231', '2027-01-26']);
});

test('a wiped, empty or failing server is reported, and the saved copy is kept', async (t) => {
  const { run, contents } = await setUp(t);
  const before = await contents();
  const failures = {
    'HTTP 404': async () => new Response('', { status: 404 }),
    empty: fakeServer({ concepts: [] }),
    'fetch failed': async () => { throw new TypeError('fetch failed'); },
  };
  for (const [message, fetchFn] of Object.entries(failures)) {
    const [result] = await run(fetchFn);
    assert.match(result.error, new RegExp(message));
    assert.match(describe([result]), /^FAILED fruit: .*saved copy was kept/);
    assert.deepEqual(await contents(), before, message);
  }
});

test('a busy server is asked again after a wait, and not for ever', async (t) => {
  const { run } = await setUp(t);
  const answer = fakeServer({ concepts: [APPLE, PEAR] });
  const waits = [];
  const pause = async (ms) => { waits.push(ms); };
  let refusals = 1;
  const busy = async (url) => (refusals-- > 0
    ? new Response('', { status: 429, headers: { 'retry-after': '3' } }) : answer(url));
  assert.deepEqual((await run(busy, { pause }))[0].changes, []);
  assert.deepEqual(waits, [3000]);
  refusals = Infinity;
  assert.match((await run(busy, { pause }))[0].error, /HTTP 429/);
  assert.equal(waits.length, 4);
});
