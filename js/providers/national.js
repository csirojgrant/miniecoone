// What the live and cached approaches share: the national lists by their local names, and how a release is read.
export const SNOMED = 'http://snomed.info/sct';

const NATIONAL = 'https://healthterminologies.gov.au/fhir/ValueSet';
export const VALUE_SETS = {
  problems: `${NATIONAL}/clinical-condition-1`,
  medicines: `${NATIONAL}/australian-medication-1`,
  'visit-reasons': `${NATIONAL}/reason-for-encounter-1`,
};

export function valueSetAddress(name) {
  if (!Object.hasOwn(VALUE_SETS, name)) throw new Error(`No national value set for "${name}"`);
  return VALUE_SETS[name];
}

// The release date at the end of a SNOMED CT version address, such as 20261231.
export const releaseIn = (uri) => uri?.match(/\/version\/(\d{8})$/)?.[1];
