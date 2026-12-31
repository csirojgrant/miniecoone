// Roadmap test for the saved resources: each has its address, version, release, date and count, and is valid
// FHIR R4, a second run reports what changed, and national lists come from the open tx server with any difference
// from another server's copy reported. Nothing here calls a server.
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import Ajv from 'ajv';
import { SERVERS as SERVERS_IN_USE } from '../js/providers/settings.js';
import { codesUsed, compareWithServer, describe, saveTerminology } from '../scripts/save-terminology.js';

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

test('national lists come from tx, the exclusion set from r4, and each item records its server', () => {
  assert.equal(SERVERS_IN_USE.tx, 'https://tx.ontoserver.csiro.au/fhir');
  for (const [i, entry] of index.items.entries()) {
    const national = entry.url.startsWith('https://healthterminologies.gov.au/');
    assert.equal(items[i].server, national ? 'tx' : 'r4', entry.name);
    assert.equal(entry.server, SERVERS_IN_USE[items[i].server], entry.name);
    assert.ok(entry.address.startsWith(`${entry.server}/`), entry.name);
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
    assert.equal(Boolean(entry.used), Boolean(items[i].usedBy), `${entry.name}: used members saved only when listed`);
    if (entry.used) {
      expected.push(entry.used);
      assertFhir(await load(`data/saved/${entry.used}`), entry.used);
    }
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
const SERVERS = { main: 'https://example.org/fhir', other: 'https://other.example.org/fhir' };
const URL_ = 'https://example.org/ValueSet/fruit';
const SYSTEM = 'http://snomed.info/sct';
const LISTED = [{ name: 'fruit', server: 'main', type: 'ValueSet', url: URL_, members: true }];

function fakeServer({ concepts, version = '1', release = '20261130', saved = 'one', id = 'fruit', title }) {
  const definition = {
    resourceType: 'ValueSet', id, meta: { versionId: saved }, url: URL_, ...(title && { title }), version, status: 'draft', date: '2026-01-01',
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
    servers: SERVERS, items: LISTED, directory, today: '2026-12-26', fetchFn, pause: async () => {}, ...options,
  });
  const compare = (fetchFn, against = 'other', listed = LISTED) => compareWithServer({
    servers: SERVERS, items: listed, directory, today: '2027-01-26', fetchFn, pause: async () => {}, against,
  });
  const contents = async () => Object.fromEntries(await Promise.all(
    (await readdir(directory)).map(async (name) => [name, await readFile(join(directory, name), 'utf8')]),
  ));
  await run(fakeServer({ concepts: [APPLE, PEAR] }));
  return { run, compare, contents };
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
    'definition changed: version, compose',
    `added: ${SYSTEM}|C Plum`,
    `removed: ${SYSTEM}|B Pear`,
    `renamed: ${SYSTEM}|A "Apple" to "Red apple"`,
    `now inactive, needs review: ${SYSTEM}|A Red apple`,
  ]) assert.ok(text.includes(line), `missing: ${line}\n${text}`);
  assert.match(text, /code system versions: .*20261130 to .*20261231/);

  const [entry] = JSON.parse((await contents())['index.json']).items;
  assert.deepEqual([entry.version, entry.release, entry.saved], ['2', '20261231', '2027-01-26']);
});

test('a difference from another server\'s copy is reported, and nothing is saved', async (t) => {
  const { compare, contents } = await setUp(t);
  const before = await contents();
  const asked = [];
  const same = fakeServer({ concepts: [APPLE, PEAR], id: 'their-own-id', saved: 'two' });
  const [unchanged] = await compare(async (url) => { asked.push(url); return same(url); });
  assert.deepEqual(unchanged.changes, [`server: ${SERVERS.main} to ${SERVERS.other}`]);
  assert.ok(asked.length && asked.every((url) => url.startsWith(`${SERVERS.other}/`)), asked.join());

  const text = describe(await compare(fakeServer({ concepts: [APPLE, PLUM], title: 'Fruit' })));
  for (const line of ['definition changed: compose, title', `added: ${SYSTEM}|C Plum`, `removed: ${SYSTEM}|B Pear`]) {
    assert.ok(text.includes(line), `missing: ${line}\n${text}`);
  }
  assert.deepEqual(await contents(), before);

  assert.deepEqual(await compare(same, 'main'), [], 'an item is not compared with its own server');
  assert.match((await compare(same, 'unknown'))[0].error, /no address for the server "unknown"/);
});

test('for a large list, only the members the patients use are asked for, saved and compared', async (t) => {
  assert.deepEqual(codesUsed([
    { problems: [{ code: 'B' }, { whyNoCode: 'none fits' }], medications: [], appointments: [{ reason: { code: 'C' } }] },
    { problems: [{ code: 'A' }, { code: 'B' }], medications: [], appointments: [] },
  ]), { problems: ['A', 'B'], medications: [], visitReasons: ['C'] });

  const { run, contents } = await setUp(t);
  const items = [{ ...LISTED[0], members: false, usedBy: 'problems' }];
  const list = fakeServer({ concepts: [APPLE, PEAR, PLUM] });
  const bodies = [];
  const server = (...members) => async (url, { body } = {}) => {
    if (!body) return list(url);
    bodies.push(JSON.parse(body));
    return Response.json({ resourceType: 'ValueSet', status: 'draft', expansion: {
      timestamp: '2026-12-31', contains: members.map((c) => ({ system: SYSTEM, ...c })),
    } });
  };
  const used = { problems: ['A', 'B'] };
  await run(server(PEAR, APPLE), { items, used });
  assert.deepEqual(bodies[0].parameter[0].resource.compose.include,
    [{ system: SYSTEM, concept: [{ code: 'A' }, { code: 'B' }], valueSet: [URL_] }]);
  const saved = await contents();
  assert.deepEqual(JSON.parse(saved['fruit.used.json']).expansion.contains.map((c) => c.code), ['A', 'B']);
  assert.equal(describe(await run(server(APPLE, PEAR), { items, used })), 'fruit: no change (3 concepts)');

  const text = describe(await run(server({ ...APPLE, inactive: true }), { items, used, check: true }));
  assert.ok(text.includes(`now inactive, needs review: ${SYSTEM}|A Apple`), text);
  assert.ok(text.includes(`removed: ${SYSTEM}|B Pear`), text);
  assert.match((await run(server(), { items, used }))[0].error, /none of the codes used/);
  assert.deepEqual(await contents(), saved);
});

test('moving an item to another server reports the move and saves it', async (t) => {
  const { run, contents } = await setUp(t);
  const moved = [{ ...LISTED[0], server: 'other' }];
  const [{ changes }] = await run(fakeServer({ concepts: [APPLE, PEAR] }), { items: moved, today: '2027-01-26' });
  assert.deepEqual(changes, [`server: ${SERVERS.main} to ${SERVERS.other}`]);
  const [entry] = JSON.parse((await contents())['index.json']).items;
  assert.deepEqual([entry.server, entry.address, entry.saved],
    [SERVERS.other, `${SERVERS.other}/ValueSet/fruit`, '2027-01-26']);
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
