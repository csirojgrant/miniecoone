// Roadmap test for the synthetic patients: valid against the schema, and varied as proposed for Gate 1.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import Ajv from 'ajv/dist/2020.js';

const load = async (name) => JSON.parse(await readFile(new URL(`../data/${name}`, import.meta.url)));
const patients = await load('patients.json');
const coding = await load('patient-coding.json');
const validate = new Ajv({ allErrors: true }).compile(await load('patients.schema.json'));

// Ages are checked on a fixed date so the test does not start failing as the patients get older.
const AS_OF = '2026-12-24';
function age(birthDate) {
  const years = AS_OF.slice(0, 4) - birthDate.slice(0, 4);
  return AS_OF.slice(5) < birthDate.slice(5) ? years - 1 : years;
}

const some = (label, match) => assert.ok(patients.some(match), `no patient: ${label}`);

test('patients match the schema', () => {
  assert.ok(validate(patients), JSON.stringify(validate.errors, null, 2));
});

test('the schema rejects a real-looking code, an extra field and a missing gender', () => {
  const broken = [
    (p) => { p.problems[0].code = '12345678'; },
    (p) => { p.phone = '000'; },
    (p) => { delete p.gender; },
  ];
  for (const breakIt of broken) {
    const copy = structuredClone(patients);
    breakIt(copy.find((p) => p.problems.length));
    assert.equal(validate(copy), false, `accepted: ${breakIt}`);
  }
});

test('ten patients with unique ids and names, and real birth dates', () => {
  assert.equal(patients.length, 10);
  assert.equal(new Set(patients.map((p) => p.id)).size, 10);
  assert.equal(new Set(patients.map((p) => p.name.family)).size, 10);
  for (const { id, birthDate } of patients) {
    const parsed = new Date(birthDate);
    assert.ok(!Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(birthDate), `${id}: ${birthDate}`);
    assert.ok(birthDate <= AS_OF, `${id} is born after ${AS_OF}`);
  }
});

test('ages run from infancy to over 85', () => {
  const bands = [[0, 0], [1, 12], [13, 17], [18, 39], [40, 64], [65, 84], [85, 110]];
  for (const [from, to] of bands) {
    some(`aged ${from} to ${to}`, (p) => age(p.birthDate) >= from && age(p.birthDate) <= to);
  }
});

test('sex and gender vary independently', () => {
  for (const sex of ['male', 'female', 'another-term']) {
    some(`sex ${sex}`, (p) => p.sexRecordedAtBirth === sex);
  }
  for (const [sex, gender] of [
    ['female', 'woman-or-female'],
    ['female', 'man-or-male'],
    ['female', 'non-binary'],
    ['male', 'man-or-male'],
    ['male', 'woman-or-female'],
  ]) {
    some(`${sex} at birth, ${gender}`, (p) => p.sexRecordedAtBirth === sex && p.gender === gender);
  }
  some('gender declined', (p) => p.gender === 'prefer-not-to-answer');
  some('gender not asked', (p) => p.gender === 'not-asked');
  some('pronouns not on file', (p) => p.pronouns === 'unknown');
  some('variation of sex characteristics', (p) => p.variationOfSexCharacteristics === 'yes');
});

test('histories run from empty to complex', () => {
  some('nothing recorded', (p) => !p.problems.length && !p.medications.length);
  some('five or more current problems and medicines', (p) =>
    [p.problems, p.medications].every((list) => list.filter((x) => x.status === 'current').length >= 5));
  some('a resolved problem', (p) => p.problems.some((x) => x.status === 'resolved'));
  some('a ceased medicine', (p) => p.medications.some((x) => x.status === 'ceased'));
  some('no appointment', (p) => !p.appointments.length);
  some('more than one appointment', (p) => p.appointments.length > 1);
});

test('each placeholder code has one meaning, and some are shared between patients', () => {
  const meanings = new Map();
  const owners = new Map();
  for (const p of patients) {
    for (const { code, text } of [...p.problems, ...p.medications, ...p.appointments.map((a) => a.reason)]) {
      assert.equal(meanings.get(code) ?? text, text, `${code} has two meanings`);
      meanings.set(code, text);
      owners.set(code, (owners.get(code) ?? new Set()).add(p.id));
    }
  }
  assert.equal(new Set(meanings.values()).size, meanings.size, 'one meaning has two codes');
  for (const kind of ['P', 'M']) {
    assert.ok([...owners].some(([code, ids]) => code.startsWith(`DEMO-${kind}`) && ids.size > 1), `no shared ${kind} code`);
  }
});

// Roadmap test: every value is a code from its value set, or a stated reason for having none.
test('every patient detail is a code from its value set, or says why it has none', async () => {
  const { items } = await load('saved/index.json');
  for (const [name, detail] of Object.entries(coding.details)) {
    const saved = items.find((item) => item.url === detail.valueSet);
    assert.equal(Boolean(saved), detail.valueSet !== null, `${name}: the value set is not saved`);
    const members = saved ? (await load(`saved/${saved.expansion}`)).expansion.contains : [];
    for (const [answer, { text, system, code, display, whyNoCode = detail.whyNoCode }] of Object.entries(detail.answers)) {
      assert.ok(text, `${name} ${answer} has no wording`);
      if (code) {
        assert.ok(coding.systems[system], `${name} ${answer}: the code system has no name`);
        const member = members.find((m) => m.system === system && m.code === code);
        assert.ok(member && !member.inactive, `${name} ${answer}: ${code} is not an active member`);
        assert.equal(display, member.display, `${name} ${answer}`);
      } else {
        assert.ok(whyNoCode, `${name} ${answer} has no code and no reason`);
      }
    }
    for (const p of patients) {
      const known = typeof p[name] === 'string' ? Object.hasOwn(detail.answers, p[name]) : Boolean(p[name] && detail.whyNoCode);
      assert.ok(known, `${p.id} ${name}: ${p[name]}`);
    }
  }
});

test('the map covers every answer the schema allows, and each code means one answer', async () => {
  const { properties } = (await load('patients.schema.json')).$defs.patient;
  for (const [name, { answers }] of Object.entries(coding.details)) {
    const allowed = properties[name].enum ?? properties[name].oneOf.flatMap((option) => option.enum ?? []);
    assert.deepEqual(Object.keys(answers).sort(), [...allowed].sort(), name);
    const codes = Object.values(answers).flatMap(({ code }) => code ?? []);
    assert.equal(new Set(codes).size, codes.length, `${name} uses one code twice`);
  }
});

test('codes match the meaning of the local answers', () => {
  const code = (name, answer) => coding.details[name].answers[answer].code;
  assert.equal(code('sexRecordedAtBirth', 'female'), '248152002');
  assert.equal(code('sexRecordedAtBirth', 'male'), '248153007');
  assert.equal(code('sexRecordedAtBirth', 'another-term'), undefined, 'never turned into intersex');
  assert.equal(code('gender', 'woman-or-female'), '446141000124107');
  assert.equal(code('gender', 'man-or-male'), '446151000124109');
  assert.equal(code('gender', 'non-binary'), '33791000087105');
  assert.equal(code('pronouns', 'she/her'), 'LA29519-8');
  assert.equal(code('pronouns', 'he/him'), 'LA29518-0');
  assert.equal(code('pronouns', 'they/them'), 'LA29520-6');
  assert.deepEqual(['aboriginal', 'torres-strait-islander', 'both', 'neither', 'not-stated']
    .map((answer) => code('indigenousStatus', answer)), ['1', '2', '3', '4', '9']);
  for (const name of ['gender', 'pronouns']) {
    assert.deepEqual(['prefer-not-to-answer', 'not-asked', 'unknown'].map((answer) => code(name, answer)),
      ['asked-declined', 'not-asked', 'unknown'], name);
  }
});
