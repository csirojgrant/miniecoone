// Asks a FHIR terminology server each question as it comes up. See ../terminology.js for the interface.
// Only a code, a value set address or search text is sent, with no name or other patient details.
import { TerminologyError } from './error.js';

const SNOMED = 'http://snomed.info/sct';
const NATIONAL = 'https://healthterminologies.gov.au/fhir/ValueSet';
const VALUE_SETS = {
  problems: `${NATIONAL}/clinical-condition-1`,
  medicines: `${NATIONAL}/australian-medication-1`,
  'visit-reasons': `${NATIONAL}/reason-for-encounter-1`,
};

const TIMEOUT_MS = 10_000;
const TRIES = 3;
const MOST_AT_ONCE = 4;
const LONGEST_WAIT_S = 10;
const SEARCH_LIMIT = 20;

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const parameter = (resource, name) => resource.parameter?.find((p) => p.name === name);

// Servers use HTTP 404 both for a code they do not know, which is an answer, and for a list or code system
// they do not hold, which is a fault. Only the detail inside tells them apart.
const isUnknownCode = (outcome) => (outcome?.issue ?? [])
  .some(({ details }) => details?.coding?.some(({ code }) => code === 'invalid-code'));

function valueSetAddress(name) {
  if (!Object.hasOwn(VALUE_SETS, name)) throw new Error(`No national value set for "${name}"`);
  return VALUE_SETS[name];
}

// Lets a few calls run at once, and keeps the rest in line. A burst is what makes a public server refuse.
function createQueue(size) {
  let free = size;
  const waiting = [];
  return async (task) => {
    if (free > 0) free -= 1;
    else await new Promise((resolve) => { waiting.push(resolve); });
    try {
      return await task();
    } finally {
      if (waiting.length) waiting.shift()();
      else free += 1;
    }
  };
}

// `signal` stops calls that have not been sent yet, for when the reader has moved on.
export function createLiveProvider({
  servers, signal, fetchFn = (...args) => fetch(...args), pause = wait, timeoutMs = TIMEOUT_MS,
}) {
  const queue = createQueue(MOST_AT_ONCE);
  const failures = [];
  const answeredBy = new Set();
  const releases = new Set();
  let current = 0;
  let example;

  // One call to one server. Waits and tries again only when the server says it is busy.
  async function askServer(server, path) {
    for (let attempt = 1; ; attempt += 1) {
      signal?.throwIfAborted();
      let response;
      let body;
      try {
        response = await fetchFn(server + path, {
          headers: { accept: 'application/fhir+json', 'accept-language': 'en-AU' },
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (response.status !== 429) body = await response.json();
      } catch (error) {
        if (error.name === 'TimeoutError') throw new TerminologyError('timeout', server, { cause: error });
        // A server that answers with something other than JSON is not answering as a FHIR server.
        if (response) throw new TerminologyError('unusable', server, { cause: error });
        throw new TerminologyError('unreachable', server, { cause: error });
      }
      if (response.ok) return body;
      if (response.status === 404 && isUnknownCode(body)) return undefined;
      if (response.status === 404) throw new TerminologyError('missing', server);
      if (response.status !== 429) throw new TerminologyError('refused', server);
      // Browsers hide Retry-After unless the server allows it to be read, so there is a wait of our own as well.
      const seconds = Number(response.headers.get('retry-after')) || 2 ** attempt;
      if (attempt === TRIES || seconds > LONGEST_WAIT_S) throw new TerminologyError('busy', server);
      await pause(seconds * 1000);
    }
  }

  // Reads one answer, moving to the next server when this one cannot give it. Once a server has failed,
  // the calls that follow skip it, so one slow server is waited for only once.
  function ask(path, read) {
    return queue(async () => {
      for (;;) {
        if (current === servers.length) throw failures.at(-1);
        const position = current;
        const server = servers[position];
        try {
          const body = await askServer(server, path);
          const answer = body ? read(body) : { found: false };
          if (!answer) throw new TerminologyError('unusable', server);
          answeredBy.add(server);
          example ??= server + path;
          return answer;
        } catch (error) {
          if (!(error instanceof TerminologyError)) throw error;
          if (current === position) {
            failures.push(error);
            current += 1;
          }
        }
      }
    });
  }

  function noteRelease(uri) {
    const release = uri?.match(/\/version\/(\d{8})$/)?.[1];
    if (release) releases.add(release);
  }

  return {
    name: 'live server',

    // What happened, for the teaching panel.
    report: () => ({
      servers: [...answeredBy], releases: [...releases].sort(), example, failures: [...failures],
    }),

    lookup(code) {
      const query = new URLSearchParams({ system: SNOMED, code, property: 'inactive' });
      return ask(`/CodeSystem/$lookup?${query}`, (body) => {
        const inactive = body.parameter
          ?.filter((p) => p.name === 'property')
          .find(({ part }) => part?.some((p) => p.name === 'code' && p.valueCode === 'inactive'))
          ?.part.find((p) => p.name === 'value')?.valueBoolean;
        // Without a status the code might be inactive, so that is not taken as an answer.
        if (typeof inactive !== 'boolean') return undefined;
        noteRelease(parameter(body, 'version')?.valueString);
        return { found: true, display: parameter(body, 'display')?.valueString, active: !inactive };
      });
    },

    async validateCode(code, valueSet) {
      const query = new URLSearchParams({ url: valueSetAddress(valueSet), system: SNOMED, code });
      return ask(`/ValueSet/$validate-code?${query}`, (body) => {
        const result = parameter(body, 'result')?.valueBoolean;
        if (typeof result !== 'boolean') return undefined;
        noteRelease(parameter(body, 'version')?.valueString);
        const inactive = parameter(body, 'inactive')?.valueBoolean === true;
        if (!result) return inactive ? { valid: false, active: false } : { valid: false };
        return { valid: true, display: parameter(body, 'display')?.valueString, active: !inactive };
      });
    },

    async search(text, valueSet) {
      const query = new URLSearchParams({
        url: valueSetAddress(valueSet), filter: text.trim(), activeOnly: 'true', count: SEARCH_LIMIT,
      });
      return ask(`/ValueSet/$expand?${query}`, ({ expansion }) => {
        if (!expansion) return undefined;
        for (const { name, valueUri } of expansion.parameter ?? []) if (name === 'used-codesystem') noteRelease(valueUri);
        return (expansion.contains ?? []).map(({ code, display }) => ({ code, display }));
      });
    },
  };
}
