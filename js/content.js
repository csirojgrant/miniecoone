// Wording for the views and the teaching panel, and the placeholder formulary.

export const APPROACHES = {
  live: {
    label: 'Live FHIR calls',
    connection: 'This approach calls a public terminology server. Only the codes are sent, with no name or other patient details.',
    tradeoff:
      'Answers match whatever version the server holds, with nothing to maintain locally. ' +
      'The view depends on the network and the server, so it needs a clear message when either fails.',
  },
  cached: {
    label: 'Cached copy',
    connection:
      'This approach reads a small copy of the national lists that comes with the site, so no terminology server is called. ' +
      'The copy holds only the codes these patients use, so it cannot check any other code.',
    tradeoff:
      'Fast, and works when the server does not. The copy goes out of date between monthly ' +
      'refreshes, so inactive codes must be found and a person must review any replacement.',
  },
  mapped: {
    label: 'Local mapping',
    tradeoff:
      'Staff keep their familiar local terms. Someone has to build and maintain the map, and ' +
      'a map that suits one use case can be wrong for another.',
  },
};

// Shown when no server could answer, by the reason the last one gave. See providers/error.js.
export const FAILURES = {
  unreachable: 'The terminology server could not be reached. Check your connection and reload the page.',
  timeout: 'The terminology server took too long to answer. Reload the page to try again.',
  busy: 'The terminology server is busy, and still was after waiting. Try again in a few minutes.',
  missing: 'The terminology server answered, but it does not hold the national list needed here.',
  refused: 'The terminology server refused the request or had a fault. Try again later.',
  unusable: 'The terminology server sent a reply that could not be read. Try again later.',
};

// The same reasons in a few words, for the teaching panel.
export const FAILURE_NOTES = {
  unreachable: 'could not be reached',
  timeout: 'took too long',
  busy: 'was busy, even after waiting',
  missing: 'does not hold the list',
  refused: 'refused the request or had a fault',
  unusable: 'sent a reply that could not be read',
};

export const DEFAULT_APPROACH = 'live';
export const DEFAULT_VIEW = 'appointments';
export const DEFAULT_PATIENT = 'DEMO-PT09';

export const OPERATION_LABELS = {
  lookup: 'look up a code',
  validateCode: 'check that a code is in a value set',
  search: 'search a value set',
};

// Stands in for the local formulary until the medication library is built.
export const FORMULARY = [
  { item: 'Example item 1', code: 'DEMO-L1' },
  { item: 'Example item 2', code: 'DEMO-L2' },
  { item: 'Example item 3', code: 'DEMO-L3' },
];

export const VIEWS = {
  appointments: {
    label: 'Appointments',
    title: 'Upcoming appointments',
    intro: 'Who is coming in, and the coded reason for each visit.',
    columns: ['When', 'Patient', 'Reason for visit'],
    caption: 'Made-up patients with SNOMED CT-AU codes',
    empty: 'No upcoming appointments.',
    calls: {
      live: 'Asks the server for the preferred term and status of each booked reason (CodeSystem $lookup).',
      cached: 'Reads the term and status of each booked reason from a saved copy of the visit reasons list. No server call.',
      mapped: 'Will look up the clinic’s own booking reason in a local map table. No server call.',
    },
    why: 'A coded reason lets the clinic group and count visits without relying on free text.',
    matching: [
      'Each reason was matched by hand to the national Reason for Encounter list. Some codes are broader than the ' +
        'clinic’s words, and the note under the reason says what was lost.',
      'Heart failure review has no code. The nearest terms all add something the clinic did not record.',
    ],
  },
  record: {
    label: 'Patient record',
    title: 'Patient record',
    intro: 'One patient’s problem list, with a code for each problem.',
    columns: ['Problem', 'Status'],
    caption: 'Made-up patients with SNOMED CT-AU codes',
    empty: 'No problems recorded for this patient.',
    onePatient: true,
    calls: {
      live: 'Asks the server for the preferred term and status of each code (CodeSystem $lookup).',
      cached: 'Reads the term and status of each code from a saved copy of the problems list. No server call.',
      mapped: 'Will show the local problem name and the national code that the map links it to.',
    },
    why: 'A shared code keeps a problem’s meaning when the record is searched or sent elsewhere.',
    matching: [
      'Each problem was matched by hand to the national Clinical Condition list. The record keeps its own words, and ' +
        'the coded term shows underneath when it differs.',
      'Gender-affirming hormone therapy has no code. It is a treatment, and choosing a condition instead would record ' +
        'something nobody said.',
    ],
    details: [
      'Sex at birth, gender, pronouns and Indigenous status have real national codes in every approach. ' +
        'They come from a small local map, checked against saved copies of the national lists, so no call is made.',
      'When a list has no match, the record keeps the person’s own answer and says why there is no code. ' +
        'Choosing the nearest code would change what they said.',
      'The lists treat silence differently. Gender can say “not asked” or “declined”, but ' +
        'Indigenous status has one code for every kind of missing answer.',
    ],
  },
  medications: {
    label: 'Medications',
    title: 'Medications',
    intro: 'What one patient is taking, linked to a medicine code.',
    columns: ['Medicine', 'Directions'],
    caption: 'Made-up patients with AMT codes',
    empty: 'No medicines recorded for this patient.',
    onePatient: true,
    calls: {
      live: 'Asks the server whether each medicine code is in the national Australian Medication list (ValueSet $validate-code).',
      cached: 'Checks each medicine code against a saved copy of the medicines list, and flags any inactive code for review. No server call.',
      mapped: 'Will translate the local medicine name to a national code using a local map table.',
    },
    why: 'Medicines need a code at the right level of detail, and that level differs by use case.',
    matching: [
      'Each medicine was matched by hand to the national Australian Medication list, and coded only as far as the record is ' +
        'known. Panadol Osteo has a brand code. Testosterone has only a medicine name, because an ampoule and a vial both fit.',
      'Priya’s Ventolin and Arthur’s salbutamol share one code, because two Ventolin inhalers fit and the record does not ' +
        'say which. That is good for finding everyone on salbutamol, but not for supplying a brand.',
    ],
  },
  library: {
    label: 'Medication library',
    title: 'Medication library',
    intro: 'The local formulary, and how each item links to the national medicines terminology.',
    columns: ['Local item', 'Linked to', 'Code'],
    caption: 'Made-up items with placeholder codes',
    empty: 'The library is empty.',
    // No server knows the made-up codes, so every approach uses the stored list for now.
    placeholders: true,
    calls: {
      live: 'Will ask the server how a product relates to its packs and ingredients (CodeSystem $lookup).',
      cached: 'Will read those relationships from flattened local tables. No server call.',
      mapped: 'Will show the local item beside its mapped product, with the rule used to choose it.',
    },
    why: 'The formulary is where local names meet national ones, so mapping choices show up here first.',
  },
};
