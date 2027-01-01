// Chooses the provider behind each approach. The mapped approach uses the mock until its own is built, and so do
// the placeholder codes in the medication library, which no server knows.
import { loadCachedProvider } from './cached.js';
import { createLiveProvider } from './live.js';
import { createMockProvider } from './mock.js';
import { LIVE_SERVERS } from './settings.js';

async function readJson(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} did not load (${response.status})`);
  return response.json();
}

// Loads once for every view, but forgets a failed load, so the next request tries again.
function shared(load) {
  let provider;
  return () => {
    provider ??= load().catch((error) => {
      provider = undefined;
      throw error;
    });
    return provider;
  };
}

const sharedMock = shared(async () => createMockProvider(await readJson('data/mock-terminology.json')));

const PROVIDERS = {
  // A new one for each view, so a server that failed earlier is tried again.
  live: (options) => createLiveProvider({ servers: LIVE_SERVERS, ...options }),
  cached: shared(() => loadCachedProvider((file) => readJson(`data/saved/${file}`))),
  mapped: sharedMock,
  placeholders: sharedMock,
};

export function providerFor(approachId, options) {
  return PROVIDERS[approachId](options);
}
