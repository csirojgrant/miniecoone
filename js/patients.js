// The local system's own data: the synthetic patients, and how their details are worded.

export async function loadPatients() {
  const response = await fetch('data/patients.json');
  if (!response.ok) throw new Error(`Patients did not load (${response.status})`);
  return response.json();
}

const NOT_ANSWERED = {
  'dont-know': 'Doesn’t know',
  'prefer-not-to-answer': 'Prefers not to answer',
  'not-recorded': 'Not recorded',
};
const SEX = { male: 'Male', female: 'Female', 'another-term': 'Another term' };
const GENDER = {
  'man-or-male': 'Man or male',
  'woman-or-female': 'Woman or female',
  'non-binary': 'Non-binary',
  'different-term': 'Different term',
  ...NOT_ANSWERED,
};
const VARIATION = { yes: 'Yes', no: 'No', ...NOT_ANSWERED };

export const fullName = ({ name }) => `${name.given} ${name.family}`;

// In months until the second birthday, then in years.
export function ageText(birthDate, today) {
  const [year, month, day] = birthDate.split('-').map(Number);
  const months = (today.getFullYear() - year) * 12 + (today.getMonth() + 1 - month) - (today.getDate() < day ? 1 : 0);
  if (months >= 24) return `${Math.floor(months / 12)} years`;
  return months === 1 ? '1 month' : `${months} months`;
}

// Sex and gender are separate details, and neither is ever worked out from the other.
export function describePatient(patient, today) {
  return [
    ['Age', ageText(patient.birthDate, today)],
    ['Sex recorded at birth', SEX[patient.sexRecordedAtBirth]],
    ['Gender', GENDER[patient.gender]],
    ['Pronouns', NOT_ANSWERED[patient.pronouns] ?? patient.pronouns],
    ['Variation of sex characteristics', VARIATION[patient.variationOfSexCharacteristics]],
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
