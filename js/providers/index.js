// Chooses the provider behind each approach. All three share the mock until the real ones are built.
import { createMockProvider } from './mock.js';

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
  live: sharedMock,
  cached: sharedMock,
  mapped: sharedMock,
};

export function providerFor(approachId) {
  return PROVIDERS[approachId]();
}
