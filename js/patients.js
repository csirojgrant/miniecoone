// The local system's own data: the synthetic patients, and how their details are worded.

async function load(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(`${path} did not load (${response.status})`);
  return response.json();
}

export const loadPatients = () => load('data/patients.json');
// Links the local answers to national codes. See /reference/patient-coding.md.
export const loadPatientCoding = () => load('data/patient-coding.json');

export const fullName = ({ name }) => `${name.given} ${name.family}`;

// In months until the second birthday, then in years.
export function ageText(birthDate, today) {
  const [year, month, day] = birthDate.split('-').map(Number);
  const months = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month) - (today.getDate() < day ? 1 : 0);
  if (months >= 24) return `${Math.floor(months / 12)} years`;
  return months === 1 ? '1 month' : `${months} months`;
}

// The answer to one detail, with its code, or why it has none, as notes underneath.
function describeDetail(answer, { answers, whyNoCode }, systems) {
  const coded = answers[answer] ?? { text: [answer].flat().join(', ') };
  if (!coded.code) return { text: coded.text, notes: [`No code: ${coded.whyNoCode ?? whyNoCode}`] };
  const notes = [`${systems[coded.system]}: ${coded.code}`];
  if (coded.display.toLowerCase() !== coded.text.toLowerCase()) notes.push(`Coded term: ${coded.display}`);
  return { text: coded.text, notes };
}

// Every detail is separate, and none is ever worked out from another.
export function describePatient(patient, today, { systems, details }) {
  return [
    ['Age', { text: ageText(patient.birthDate, today), notes: [] }],
    ...Object.entries(details).map(([name, detail]) => [detail.label, describeDetail(patient[name], detail, systems)]),
  ];
}

// Counts Monday to Friday. Public holidays are not taken into account.
export function addWorkingDays(from, count) {
  const date = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  for (let left = count; left > 0;) {
    date.setDate(date.getDate() + 1);
    if (date.getDay() !== 0 && date.getDay() !== 6) left -= 1;
  }
  return date;
}
