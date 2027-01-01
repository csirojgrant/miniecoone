// Builds the rows of each view. Anything about a code comes from the `terminology` passed in,
// so nothing here knows which provider answered.
// A cell is text, or { text, notes } where the notes appear on their own lines underneath.
import { FORMULARY } from './content.js';
import { addWorkingDays, fullName } from './patients.js';

const INACTIVE = 'Inactive: needs review';
const NOT_SAVED = 'Not in the saved copy, so not checked';

// Keeps the words in the record, with the code underneath so a long one fits on a phone. Then the terminology's
// term when it is worded differently, and anything a reader should know about the choice of code.
function termCell({ text, code, codeNote, whyNoCode }, { display, active, notSaved }, known, unknownNote) {
  if (!code) return { text, notes: [`No code: ${whyNoCode}`] };
  const notes = [`SNOMED CT: ${code}`];
  if (!known) notes.push(notSaved ? NOT_SAVED : unknownNote);
  // A code outside the list is only called inactive when the answer says so.
  if (known ? !active : active === false) notes.push(INACTIVE);
  if (display && display.toLowerCase() !== text.toLowerCase()) notes.push(`Coded term: ${display}`);
  if (codeNote) notes.push(codeNote);
  return { text, notes };
}

// An entry with no code has nothing to ask about.
const ask = async (code, question) => (code ? question(code) : {});

function codeCell(code, known, active, unknownNote) {
  if (!known) return { text: code, notes: [unknownNote] };
  return { text: code, notes: active ? [] : [INACTIVE] };
}

const day = new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });

export const ROWS = {
  appointments({ patients, terminology, today }) {
    const booked = patients
      .flatMap((patient) => patient.appointments.map((appointment) => ({ patient, ...appointment })))
      .sort((a, b) => a.workingDaysAhead - b.workingDaysAhead || a.time.localeCompare(b.time));
    return Promise.all(booked.map(async ({ patient, workingDaysAhead, time, reason }) => {
      const answer = await ask(reason.code, terminology.lookup);
      return [
        { text: day.format(addWorkingDays(today, workingDaysAhead)), notes: [time] },
        fullName(patient),
        termCell(reason, answer, answer.found, 'Code not found'),
      ];
    }));
  },

  record({ patient, terminology }) {
    return Promise.all(patient.problems.map(async (problem) => {
      const { code, status } = problem;
      const answer = await ask(code, terminology.lookup);
      return [
        termCell(problem, answer, answer.found, 'Code not found'),
        status === 'current' ? 'Current' : 'Resolved',
      ];
    }));
  },

  medications({ patient, terminology }) {
    return Promise.all(patient.medications.map(async (medicine) => {
      const { code, directions, status } = medicine;
      const answer = await ask(code, (known) => terminology.validateCode(known, 'medicines'));
      return [
        termCell(medicine, answer, answer.valid, 'Not in the medicines list'),
        { text: directions, notes: status === 'ceased' ? ['Ceased'] : [] },
      ];
    }));
  },

  library({ terminology }) {
    return Promise.all(FORMULARY.map(async ({ item, code }) => {
      const answer = await terminology.lookup(code);
      return [
        item,
        answer.display ?? 'Not linked',
        codeCell(code, answer.found, answer.active, 'Code not found'),
      ];
    }));
  },
};
