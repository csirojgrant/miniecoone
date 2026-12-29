// Wording for the views and the teaching panel, and the placeholder formulary. No real codes.

export const APPROACHES = {
  live: {
    label: 'Live FHIR calls',
    tradeoff:
      'Answers match whatever version the server holds, with nothing to maintain locally. ' +
      'The view depends on the network and the server, so it needs a clear message when either fails.',
  },
  cached: {
    label: 'Cached copy',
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
    columns: ['When', 'Patient', 'Reason for visit', 'Code'],
    empty: 'No upcoming appointments.',
    calls: {
      live: 'Will search a value set of visit reasons on the server as the user types (ValueSet $expand).',
      cached: 'Will search a stored copy of the visit reasons value set. No server call.',
      mapped: 'Will look up the clinic’s own booking reason in a local map table. No server call.',
    },
    why: 'A coded reason lets the clinic group and count visits without relying on free text.',
  },
  record: {
    label: 'Patient record',
    title: 'Patient record',
    intro: 'One patient’s problem list, with a code for each problem.',
    columns: ['Problem', 'Status', 'Code'],
    empty: 'No problems recorded for this patient.',
    onePatient: true,
    calls: {
      live: 'Will ask the server for the preferred term and status of each code (CodeSystem $lookup).',
      cached: 'Will read the term and status of each code from a stored copy. No server call.',
      mapped: 'Will show the local problem name and the national code that the map links it to.',
    },
    why: 'A shared code keeps a problem’s meaning when the record is searched or sent elsewhere.',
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
    columns: ['Medicine', 'Directions', 'Code'],
    empty: 'No medicines recorded for this patient.',
    onePatient: true,
    calls: {
      live: 'Will check each medicine code against a value set on the server (ValueSet $validate-code).',
      cached: 'Will check each medicine code against a stored copy and flag any inactive code for review.',
      mapped: 'Will translate the local medicine name to a national code using a local map table.',
    },
    why: 'Medicines need a code at the right level of detail, and that level differs by use case.',
  },
  library: {
    label: 'Medication library',
    title: 'Medication library',
    intro: 'The local formulary, and how each item links to the national medicines terminology.',
    columns: ['Local item', 'Linked to', 'Code'],
    empty: 'The library is empty.',
    calls: {
      live: 'Will ask the server how a product relates to its packs and ingredients (CodeSystem $lookup).',
      cached: 'Will read those relationships from flattened local tables. No server call.',
      mapped: 'Will show the local item beside its mapped product, with the rule used to choose it.',
    },
    why: 'The formulary is where local names meet national ones, so mapping choices show up here first.',
  },
};
