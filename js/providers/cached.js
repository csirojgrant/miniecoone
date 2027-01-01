// Answers from the copy saved in data/saved/, without calling a server. See ../terminology.js for the interface.
// The copy holds only the codes the patients use, so it cannot say that any other code does not exist. For those
// the answer has `notSaved: true`. Run `npm run save-terminology` to refresh it.
import { releaseIn, SNOMED, VALUE_SETS, valueSetAddress } from './national.js';

// `readSaved` takes a file name in data/saved/ and returns what it holds.
export async function loadCachedProvider(readSaved) {
  const { items } = await readSaved('index.json');
  const lists = await Promise.all(Object.values(VALUE_SETS).map(async (url) => {
    const entry = items.find((item) => item.url === url);
    if (!entry?.used) throw new Error(`No saved copy of ${url}`);
    return { entry, saved: await readSaved(entry.used) };
  }));
  return createCachedProvider(lists);
}

// `lists` has the index entry of each list, and its saved ValueSet with an expansion.
export function createCachedProvider(lists) {
  const byAddress = new Map();
  const known = new Map();
  const releases = new Set();
  for (const { entry, saved } of lists) {
    const members = new Map();
    for (const { system, code, display, inactive } of saved.expansion.contains) {
      if (system !== SNOMED) continue;
      const concept = { code, display, active: !inactive };
      members.set(code, concept);
      known.set(code, concept);
    }
    // Every code the server was asked about, including any it said is not in the list.
    const asked = new Set(saved.compose.include.flatMap(({ concept }) => concept.map(({ code }) => code)));
    byAddress.set(entry.url, { members, asked });
    for (const { name, valueUri } of saved.expansion.parameter ?? []) {
      const release = name === 'used-codesystem' && releaseIn(valueUri);
      if (release) releases.add(release);
    }
  }
  const listFor = (name) => byAddress.get(valueSetAddress(name));

  return {
    name: 'saved copy',

    // Where the answers came from, for the teaching panel. `saved` is when the copy last changed.
    report: () => ({
      saved: lists.map(({ entry }) => entry.saved).sort().at(-1),
      releases: [...releases].sort(),
    }),

    lookup(code) {
      const concept = known.get(code);
      if (!concept) return { found: false, notSaved: true };
      return { found: true, display: concept.display, active: concept.active };
    },

    validateCode(code, valueSet) {
      const { members, asked } = listFor(valueSet);
      const concept = members.get(code);
      if (concept) return { valid: true, display: concept.display, active: concept.active };
      return asked.has(code) ? { valid: false } : { valid: false, notSaved: true };
    },

    // Matches the start of each word, as the servers do, but only among the saved codes.
    search(text, valueSet) {
      const words = (value) => value.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const wanted = words(text);
      return [...listFor(valueSet).members.values()]
        .filter(({ active, display }) => active && wanted.every((start) => words(display).some((word) => word.startsWith(start))))
        .map(({ code, display }) => ({ code, display }));
    },
  };
}
