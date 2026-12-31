// Saves the terminology resources the demonstrator depends on, and reports what changed since the last
// save. Every call only reads, so nothing is written to the server. See /reference/save-and-restore.md.
//
//   npm run save-terminology            save, and report changes
//   npm run save-terminology -- --check report changes without saving
//   npm run save-terminology -- --against r4
//                                       report how the saved copies differ from another server, without saving
//
// What to save, and which server each item comes from, is listed in saved-items.json. The addresses are
// in js/providers/settings.js. Lists marked `members: false` are too large for this
// repository, so only their definition, their number of concepts, and the members that the patients use are kept.
// `usedBy` names the part of the patient records that uses the list.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { SERVERS } from '../js/providers/settings.js';

const SNOMED = 'http://snomed.info/sct';
const TIMEOUT_MS = 60_000;
const TRIES = 4;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const keyOf = ({ system, code }) => `${system}|${code}`;

// Waits and tries again when the server is busy (HTTP 429). Any other failure is reported at once.
async function getJson(url, { fetchFn, pause, body }) {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetchFn(url, {
      headers: { accept: 'application/fhir+json', ...(body && { 'content-type': 'application/fhir+json' }) },
      ...(body && { method: 'POST', body: JSON.stringify(body) }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (response.ok) return response.json();
    if (response.status !== 429 || attempt === TRIES) throw new Error(`HTTP ${response.status} from ${url}`);
    await pause((Number(response.headers.get('retry-after')) || 2 ** attempt) * 1000);
  }
}

function newest(resources) {
  return resources.toSorted((a, b) =>
    (b.version ?? '').localeCompare(a.version ?? '', 'en', { numeric: true }))[0];
}

// A search may return a summary, so the resource is then read by its own address.
async function readDefinition(server, { type, url }, version, options) {
  const query = new URLSearchParams({ url, ...(version && { version }) });
  const bundle = await getJson(`${server}/${type}?${query}`, options);
  const found = newest((bundle.entry ?? []).map((entry) => entry.resource).filter((r) => r.resourceType === type));
  if (!found) throw new Error(`${url} is not on the server`);
  const address = `${server}/${type}/${found.id}`;
  return { address, definition: await getJson(address, options) };
}

// The codes the patients use from each large list, in order.
export function codesUsed(patients) {
  const collect = (pick) => [...new Set(patients.flatMap(pick).flatMap(({ code }) => code ?? []))].sort();
  return {
    problems: collect((p) => p.problems),
    medications: collect((p) => p.medications),
    visitReasons: collect((p) => p.appointments.map(({ reason }) => reason)),
  };
}

// Asks which of these codes are in the value set. One that is not is left out of the answer, and one that is
// inactive is marked. This is a POST because the question is a ValueSet, but it stores nothing on the server.
async function fetchUsed(server, { url }, codes, options) {
  const compose = { include: [{ system: SNOMED, concept: codes.map((code) => ({ code })), valueSet: [url] }] };
  const answer = await getJson(`${server}/ValueSet/$expand`, {
    ...options,
    body: {
      resourceType: 'Parameters',
      parameter: [{ name: 'valueSet', resource: { resourceType: 'ValueSet', status: 'draft', compose } }],
    },
  });
  if (!answer.expansion?.contains?.length) throw new Error(`none of the codes used are in ${url}`);
  const contains = answer.expansion.contains.toSorted((a, b) => a.code.localeCompare(b.code));
  return { resourceType: 'ValueSet', status: 'draft', compose, expansion: { ...answer.expansion, contains } };
}

async function fetchValueSet(server, item, options) {
  const query = new URLSearchParams({ url: item.url, ...(!item.members && { count: '0' }) });
  const expanded = await getJson(`${server}/ValueSet/$expand?${query}`, options);
  const { expansion } = expanded;
  if (!(expansion?.total > 0)) throw new Error(`${item.url} came back empty`);
  if (item.members && expansion.contains?.length !== expansion.total) {
    throw new Error(`${item.url} came back incomplete`);
  }
  const { address, definition } = await readDefinition(server, item, expanded.version, options);
  const codeSystems = (expansion.parameter ?? [])
    .filter((p) => p.name === 'used-codesystem')
    .map((p) => p.valueUri)
    .sort();
  const used = item.usedBy && await fetchUsed(server, item, options.used[item.usedBy], options);
  return { address, definition, count: expansion.total, codeSystems, expanded: item.members ? expanded : undefined, used };
}

async function fetchCodeSystem(server, item, options) {
  const { address, definition } = await readDefinition(server, item, undefined, options);
  if (definition.content !== 'complete' || !definition.concept?.length) {
    throw new Error(`${item.url} does not hold all its codes`);
  }
  return { address, definition, count: definition.count ?? definition.concept.length, codeSystems: [] };
}

function releaseOf(codeSystems) {
  const snomed = codeSystems.find((uri) => uri.startsWith(`${SNOMED}|`));
  return snomed?.match(/\/version\/(\d{8})$/)?.[1] ?? null;
}

// Names the fields that differ. `meta` holds the server's own save time, which changes when the same content is
// loaded again, and `id` is given by each server and is already reported as part of the address.
function changedFields(before, after) {
  return [...new Set([...Object.keys(before), ...Object.keys(after)])]
    .filter((field) => !['meta', 'id'].includes(field) && !isDeepStrictEqual(before[field], after[field]));
}

function compareMembers(before, after) {
  const old = new Map(before.map((c) => [keyOf(c), c]));
  const now = new Map(after.map((c) => [keyOf(c), c]));
  const changes = [];
  for (const [key, concept] of now) {
    const previous = old.get(key);
    const label = `${key} ${concept.display}`;
    if (!previous) {
      changes.push(`added: ${label}`);
      if (concept.inactive) changes.push(`inactive, needs review: ${label}`);
      continue;
    }
    if (previous.display !== concept.display) changes.push(`renamed: ${key} "${previous.display}" to "${concept.display}"`);
    if (concept.inactive && !previous.inactive) changes.push(`now inactive, needs review: ${label}`);
    if (!concept.inactive && previous.inactive) changes.push(`active again: ${label}`);
  }
  for (const [key, concept] of old) if (!now.has(key)) changes.push(`removed: ${key} ${concept.display}`);
  return changes;
}

function compareItem(before, after) {
  if (!before) return ['saved for the first time'];
  const changes = [];
  // Another server always means another address, so only the server is reported then.
  const place = before.entry.server === after.entry.server ? 'address' : 'server';
  for (const [field, label] of [[place, place], ['version', 'version'], ['date', 'date'], ['count', 'number of concepts']]) {
    if (before.entry[field] !== after.entry[field]) changes.push(`${label}: ${before.entry[field]} to ${after.entry[field]}`);
  }
  if (!isDeepStrictEqual(before.entry.codeSystems, after.entry.codeSystems)) {
    changes.push(`code system versions: ${before.entry.codeSystems.join(', ')} to ${after.entry.codeSystems.join(', ')}`);
  }
  const fields = changedFields(before.definition, after.definition);
  if (fields.length) changes.push(`definition changed: ${fields.join(', ')}`);
  if (after.expanded) {
    changes.push(...(before.expanded
      ? compareMembers(before.expanded.expansion.contains, after.expanded.expansion.contains)
      : ['members saved for the first time']));
  }
  if (after.used) {
    changes.push(...(before.used
      ? compareMembers(before.used.expansion.contains, after.used.expansion.contains)
      : ['members the patients use saved for the first time']));
  }
  return changes;
}

async function readSaved(directory, file) {
  try {
    return JSON.parse(await readFile(join(directory, file), 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return undefined;
    throw error;
  }
}

async function readSavedItem(directory, entry) {
  if (!entry) return undefined;
  const definition = await readSaved(directory, entry.definition);
  const expanded = entry.expansion && await readSaved(directory, entry.expansion);
  const used = entry.used && await readSaved(directory, entry.used);
  if (!definition || (entry.expansion && !expanded)) return undefined;
  return { entry, definition, expanded, used };
}

const toText = (value) => `${JSON.stringify(value, null, 2)}\n`;

// Returns one { name, changes } or { name, error } for each item. An item that fails keeps its saved copy,
// and an item that has not changed is left alone, including its date. `servers` gives the address for each
// server name used in `items`, and `used` the codes for each `usedBy` name.
export async function saveTerminology({
  servers, items, used: codes, directory, today, check = false, fetchFn = fetch, pause = wait,
}) {
  const index = await readSaved(directory, 'index.json') ?? { items: [] };
  const entries = new Map(index.items.map((entry) => [entry.name, entry]));
  const files = new Map();
  const report = [];

  for (const item of items) {
    try {
      const server = servers[item.server];
      if (!server) throw new Error(`no address for the server "${item.server}"`);
      const fetchItem = item.type === 'CodeSystem' ? fetchCodeSystem : fetchValueSet;
      const { address, definition, count, codeSystems, expanded, used } = await fetchItem(server, item, { fetchFn, pause, used: codes });
      const entry = {
        name: item.name,
        type: item.type,
        url: item.url,
        server,
        address,
        version: definition.version ?? null,
        date: definition.date ?? null,
        release: releaseOf(codeSystems),
        codeSystems,
        count,
        saved: today,
        definition: `${item.name}.json`,
        ...(expanded && { expansion: `${item.name}.expansion.json` }),
        ...(used && { used: `${item.name}.used.json` }),
      };
      const changes = compareItem(await readSavedItem(directory, entries.get(item.name)), { entry, definition, expanded, used });
      report.push({ name: item.name, count, changes });
      if (!changes.length) continue;
      entries.set(item.name, entry);
      files.set(entry.definition, definition);
      if (expanded) files.set(entry.expansion, expanded);
      if (used) files.set(entry.used, used);
    } catch (error) {
      report.push({ name: item.name, error: error.message });
    }
  }

  const listed = new Set(items.map((item) => item.name));
  for (const name of entries.keys()) {
    if (!listed.has(name)) report.push({ name, changes: ['saved, but no longer listed in saved-items.json'] });
  }

  if (!check && files.size) {
    await mkdir(directory, { recursive: true });
    for (const [file, resource] of files) await writeFile(join(directory, file), toText(resource));
    // Written last, so the index never names a file that is not there.
    const order = [...listed, ...[...entries.keys()].filter((name) => !listed.has(name))];
    await writeFile(join(directory, 'index.json'), toText({
      items: order.filter((name) => entries.has(name)).map((name) => entries.get(name)),
    }));
  }
  return report;
}

// Reports how the saved copies differ from what another server holds. Saves nothing.
// Items that already come from that server are left out.
export async function compareWithServer({ against, items, ...options }) {
  const others = items.filter((item) => item.server !== against);
  const report = await saveTerminology({
    ...options, items: others.map((item) => ({ ...item, server: against })), check: true,
  });
  return report.filter(({ name }) => others.some((item) => item.name === name));
}

export function describe(report) {
  return report.flatMap(({ name, count, changes, error }) => {
    if (error) return [`FAILED ${name}: ${error}. Any saved copy was kept.`];
    if (!changes.length) return [`${name}: no change (${count} concepts)`];
    return [`${name}:`, ...changes.map((change) => `  - ${change}`)];
  }).join('\n');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({ options: { check: { type: 'boolean' }, against: { type: 'string' } } });
  const { items } = JSON.parse(await readFile(new URL('saved-items.json', import.meta.url), 'utf8'));
  const patients = JSON.parse(await readFile(new URL('../data/patients.json', import.meta.url), 'utf8'));
  const options = {
    servers: SERVERS,
    items,
    used: codesUsed(patients),
    directory: fileURLToPath(new URL('../data/saved/', import.meta.url)),
    today: new Intl.DateTimeFormat('en-CA', { timeZone: 'Australia/Brisbane' }).format(new Date()),
  };
  const report = values.against
    ? await compareWithServer({ ...options, against: values.against })
    : await saveTerminology({ ...options, check: values.check });
  console.log(describe(report));
  if (report.some((item) => item.error)) process.exitCode = 1;
}
