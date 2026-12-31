// Records the server's real answers to everything the views ask, so the tests can replay them without a server.
// Every call only reads. Run `npm run record-live` after a new release, or when a patient gets a new code.
import { readFile, writeFile } from 'node:fs/promises';
import { createLiveProvider } from '../js/providers/live.js';
import { SERVERS } from '../js/providers/settings.js';
import { createTerminology } from '../js/terminology.js';
import { ROWS } from '../js/views.js';

const root = new URL('../', import.meta.url);
const patients = JSON.parse(await readFile(new URL('data/patients.json', root), 'utf8'));
const recorded = new Map();

async function recordingFetch(url, options) {
  const response = await fetch(url, options);
  if (response.status !== 429) {
    recorded.set(url.slice(SERVERS.tx.length), { status: response.status, body: await response.clone().json() });
  }
  return response;
}

// Only one server, so a failure stops the recording instead of mixing two servers.
const live = createTerminology(createLiveProvider({ servers: [SERVERS.tx], fetchFn: recordingFetch, timeoutMs: 60_000 }));

await ROWS.appointments({ patients, terminology: live, today: new Date() });
for (const patient of patients) {
  await ROWS.record({ patient, terminology: live });
  await ROWS.medications({ patient, terminology: live });
}
// What no patient has: an unknown code, an inactive one, codes that are not medicines, and a search.
await live.lookup('999999');
await live.lookup('155574008');
await live.validateCode('999999', 'medicines');
await live.validateCode('155574008', 'medicines');
await live.validateCode('195967001', 'medicines');
await live.search('asthma monit', 'visit-reasons');

const { failures, releases } = live.report();
if (failures.length) throw failures[0];
const answers = Object.fromEntries([...recorded].sort(([a], [b]) => a.localeCompare(b)));
// One line for each answer keeps the file short and its changes easy to read.
const lines = Object.entries(answers).map(([path, answer]) => `    ${JSON.stringify(path)}: ${JSON.stringify(answer)}`);
await writeFile(new URL('tests/recorded/live.json', root), `{\n  "server": ${JSON.stringify(SERVERS.tx)},\n  "answers": {\n${lines.join(',\n')}\n  }\n}\n`);
console.log(`Recorded ${recorded.size} answers from release ${releases.join(', ')}.`);
