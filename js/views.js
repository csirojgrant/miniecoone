// Builds the rows of each view. Anything about a code comes from the `terminology` passed in,
// so nothing here knows which provider answered.
// A cell is text, or { text, notes } where the notes appear on their own lines underneath.
import { FORMULARY } from './content.js';
import { addWorkingDays, fullName } from './patients.js';

// Keeps the words in the record, and adds the terminology's term when it is worded differently.
function termCell(recorded, { display }, ...notes) {
  if (display && display.toLowerCase() !== recorded.toLowerCase()) notes.push(`Coded term: ${display}`);
  return { text: recorded, notes };
}

function codeCell(code, known, active, unknownNote) {
  if (!known) return { text: code, notes: [unknownNote] };
  return { text: code, notes: active ? [] : ['Inactive: needs review'] };
}

const day = new Intl.DateTimeFormat('en-AU', { weekday: 'short', day: 'numeric', month: 'short' });

export const ROWS = {
  appointments({ patients, terminology, today }) {
    const booked = patients
      .flatMap((patient) => patient.appointments.map((appointment) => ({ patient, ...appointment })))
      .sort((a, b) => a.workingDaysAhead - b.workingDaysAhead || a.time.localeCompare(b.time));
    return Promise.all(booked.map(async ({ patient, workingDaysAhead, time, reason }) => {
      const answer = await terminology.lookup(reason.code);
      return [
        { text: day.format(addWorkingDays(today, workingDaysAhead)), notes: [time] },
        fullName(patient),
        termCell(reason.text, answer),
        codeCell(reason.code, answer.found, answer.active, 'Code not found'),
      ];
    }));
  },

  record({ patient, terminology }) {
    return Promise.all(patient.problems.map(async ({ text, code, status }) => {
      const answer = await terminology.lookup(code);
      return [
        termCell(text, answer),
        status === 'current' ? 'Current' : 'Resolved',
        codeCell(code, answer.found, answer.active, 'Code not found'),
      ];
    }));
  },

  medications({ patient, terminology }) {
    return Promise.all(patient.medications.map(async ({ text, code, directions, status }) => {
      const answer = await terminology.validateCode(code, 'medicines');
      return [
        termCell(text, answer, ...(status === 'ceased' ? ['Ceased'] : [])),
        directions,
        codeCell(code, answer.valid, answer.active, 'Not in the medicines list'),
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
