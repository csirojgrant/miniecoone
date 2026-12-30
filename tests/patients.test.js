// Roadmap test for the synthetic patients: valid against the schema, and varied as proposed for Gate 1.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import Ajv from 'ajv/dist/2020.js';
import { codesUsed } from '../scripts/save-terminology.js';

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

test('the schema rejects a placeholder code, no code without a reason, an extra field and a missing gender', () => {
  const broken = [
    (p) => { p.problems[0].code = 'DEMO-P1'; },
    (p) => { delete p.problems[0].code; },
    (p) => { p.problems[0].whyNoCode = 'it also has a code'; },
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

// Roadmap test: every code is active and in its value set for a recorded release.
test('every problem, medicine and visit reason is an active code from its value set, or says why it has none', async () => {
  const { items } = await load('saved/index.json');
  const { items: listed } = JSON.parse(await readFile(new URL('../scripts/saved-items.json', import.meta.url)));
  const { concepts } = await load('mock-terminology.json');
  const used = codesUsed(patients);
  const shownAs = { problems: 'problems', medications: 'medicines', visitReasons: 'visit-reasons' };
  assert.deepEqual(listed.flatMap((item) => item.usedBy ?? []).sort(), Object.keys(used).sort());
  for (const { name, url, usedBy } of listed.filter((item) => item.usedBy)) {
    const entry = items.find((item) => item.name === name);
    assert.match(entry.release, /^\d{8}$/, name);
    const saved = await load(`saved/${entry.used}`);
    const [{ system, valueSet }] = saved.compose.include;
    assert.deepEqual([system, valueSet], ['http://snomed.info/sct', [url]], name);
    const releases = saved.expansion.parameter.filter((p) => p.name === 'used-codesystem').map((p) => p.valueUri);
    assert.deepEqual(releases, entry.codeSystems, `${name}: checked against another release`);
    const members = saved.expansion.contains;
    assert.deepEqual(members.map((m) => m.code).sort(), used[usedBy], `${name}: run npm run save-terminology`);
    assert.deepEqual(members.filter((m) => m.inactive), [], `${name} has inactive codes`);
    // What the site shows is the saved term.
    assert.deepEqual(
      concepts.filter((c) => c.valueSet === shownAs[usedBy]).map(({ code, display }) => `${code} ${display}`).sort(),
      members.map(({ code, display }) => `${code} ${display}`).sort(), name);
  }
});

test('the same words always get the same code and note, and some codes are shared between patients', () => {
  const choices = new Map();
  const wordings = new Map();
  const owners = new Map();
  for (const p of patients) {
    for (const { text, code, codeNote, whyNoCode } of [...p.problems, ...p.medications, ...p.appointments.map((a) => a.reason)]) {
      const choice = JSON.stringify({ code, codeNote, whyNoCode });
      assert.equal(choices.get(text) ?? choice, choice, `${text} is coded in two ways`);
      choices.set(text, choice);
      if (!code) continue;
      wordings.set(code, (wordings.get(code) ?? new Set()).add(text));
      owners.set(code, (owners.get(code) ?? new Set()).add(p.id));
    }
  }
  // Two wordings under one code is a deliberate example. Any other could be a mistake.
  assert.deepEqual([...wordings.values()].filter((texts) => texts.size > 1).map((texts) => [...texts]),
    [['Ventolin 100 microgram inhaler', 'Salbutamol 100 microgram inhaler']]);
  assert.ok([...owners.values()].some((ids) => ids.size > 1));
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
