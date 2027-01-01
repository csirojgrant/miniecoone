// The one way the views reach a terminology. They ask for an approach and get the same three
// questions back, so a provider can be replaced without changing any view.
//
// Every provider has a `name` and these methods, which may take time to answer:
//   lookup(code)                  -> { found, display, active }   like CodeSystem $lookup
//   validateCode(code, valueSet)  -> { valid, display, active }   like ValueSet $validate-code
//   search(text, valueSet)        -> [{ code, display }]          like ValueSet $expand with a filter
//
// - A code the provider does not know is an answer (found or valid is false), not an error.
//   An error means the question could not be asked, such as when a server is down.
// - A provider that holds only part of a terminology adds `notSaved: true` when the code is outside that part, because
//   it cannot tell whether the code exists.
// - validateCode can also say `active: false` for a code that is not valid, when that is known.
// - `active: false` is only reported. Nothing here replaces an inactive code.
// - search leaves out inactive codes, so they are not picked for new records.
//
// A provider can also have `report()`, which says where the answers came from, for the teaching panel.
import { providerFor } from './providers/index.js';

export const OPERATIONS = ['lookup', 'validateCode', 'search'];

// Wraps a provider and keeps a list of the calls made, for the teaching panel.
export function createTerminology(provider) {
  const missing = OPERATIONS.filter((operation) => typeof provider[operation] !== 'function');
  if (missing.length) throw new Error(`Provider ${provider.name} is missing: ${missing.join(', ')}`);

  const calls = [];
  const terminology = { providerName: provider.name, calls, report: () => provider.report?.() };
  for (const operation of OPERATIONS) {
    terminology[operation] = async (...args) => {
      calls.push({ operation, args });
      return provider[operation](...args);
    };
  }
  return terminology;
}

// `signal` stops the questions that are still waiting, for when the reader has moved on.
export async function openTerminology(approachId, options) {
  return createTerminology(await providerFor(approachId, options));
}
