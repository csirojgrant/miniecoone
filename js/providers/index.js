// Chooses the provider behind each approach. The cached and mapped approaches share the mock until theirs are built,
// and so do the placeholder codes in the medication library, which no server knows.
import { createLiveProvider } from './live.js';
import { createMockProvider } from './mock.js';
import { LIVE_SERVERS } from './settings.js';

let mock;

async function loadMock() {
  const response = await fetch('data/mock-terminology.json');
  if (!response.ok) throw new Error(`Mock terminology did not load (${response.status})`);
  return createMockProvider(await response.json());
}

function sharedMock() {
  // Forget a failed load, so the next request tries again.
  mock ??= loadMock().catch((error) => {
    mock = undefined;
    throw error;
  });
  return mock;
}

const PROVIDERS = {
  // A new one for each view, so a server that failed earlier is tried again.
  live: (options) => createLiveProvider({ servers: LIVE_SERVERS, ...options }),
  cached: sharedMock,
  mapped: sharedMock,
  placeholders: sharedMock,
};

export function providerFor(approachId, options) {
  return PROVIDERS[approachId](options);
}
