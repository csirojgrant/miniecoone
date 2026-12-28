// Roadmap test for the flattened AMT tables: the worked examples load with no orphaned rows, planted faults are
// caught, and the tables can answer the questions they are designed for. Nothing here calls a server.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { findProblems, isConceptCode } from '../js/amt-tables.js';

const load = async (path) => JSON.parse(await readFile(new URL(`../${path}`, import.meta.url), 'utf8'));
const design = await load('data/amt/tables.json');
const { tables, releases } = await load('data/amt/examples.json');

const find = (name, column, value) => tables[name].find((row) => row[column] === value);
const all = (name, column, value) => tables[name].filter((row) => row[column] === value);
const nameOf = (code) => find('NAMES', 'code', code).name;

test('the worked examples load with no orphaned rows or other problems', () => {
  assert.deepEqual(findProblems(design, tables, releases), []);
  for (const name of Object.keys(design.tables)) assert.ok(tables[name].length, `${name} is empty`);
});

test('the worked examples stay small, and use the release that the notices name', async () => {
  assert.deepEqual(tables.MP.map((row) => row.mp_name), ['Olanzapine', 'Buprenorphine + naloxone']);
  assert.ok(tables.TPUU.length <= 20, 'keep full AMT tables out of this public repository');
  const { items } = await load('data/saved/index.json');
  assert.ok(items.some((item) => item.release === releases.at(-1)));
});

// Each fault is planted in a copy of the examples, and must be the only thing reported.
const FAULTS = {
  'a brand product whose MPUU is gone': [
    (t) => { t.TPUU[0].mpuu_code = '108441004'; }, /^TPUU 3201000036101: mpuu_code 108441004 is not in MPUU$/],
  'a missing name': [
    (t) => { t.NAMES = t.NAMES.filter((row) => row.name !== 'Olanzapine'); }, /ingredient_code 386849001 is not in NAMES$/],
  'an MPUU with no medicine name': [
    (t) => { t.MPUU_MP.shift(); }, /^MPUU 1361000036106: not used by MPUU_MP$/],
  'a brand with no products': [
    (t) => { t.TPUU = t.TPUU.filter((row) => row.tp_code !== '786061000168107'); }, /^TP 786061000168107: not used by TPUU$/],
  'a repeated row': [
    (t) => { t.MP.push({ ...t.MP[0] }); }, /^MP 108441004: more than one row$/],
  'a code rounded by a spreadsheet': [
    (t) => { t.NAMES.push({ code: '22721011000036100', name: 'Rounded' }); }, /22721011000036100: (code is not a valid code|not used)/],
  'a code held as a number': [
    (t) => { t.MPUU[0].dose_form_code = 421026006; }, /dose_form_code (is not a valid code: 421026006|421026006 is not in NAMES)$/],
  'an empty name': [
    (t) => { t.TP[0].tp_name = ''; }, /tp_name is not a valid text/],
  'a missing brand': [
    (t) => { t.TPUU[0].tp_code = null; }, /^TPUU 3201000036101: tp_code is missing$/],
  'a value with no unit': [
    (t) => { t.MPUU_INGREDIENT[0].quantity_unit_code = null; }, /quantity needs both a value and a unit$/],
  'an ingredient with no strength': [
    (t) => { Object.assign(t.MPUU_INGREDIENT[0], { quantity_value: null, quantity_unit_code: null }); }, /no strength$/],
  'a departed code still marked current': [
    (t) => { t.TPUU[0].last_release = releases[0]; }, /^TPUU 3201000036101: current does not agree with last_release$/],
  'a column outside the design': [
    (t) => { t.TP[0].mp_code = '108441004'; }, /^TP 20561000168108: mp_code is not in the design$/],
  'a missing table': [
    (t) => { delete t.TPUU; }, /^(TPUU is missing|TP \d+: not used by TPUU)$/],
};

for (const [fault, [plant, expected]] of Object.entries(FAULTS)) {
  test(`reports ${fault}`, () => {
    const copy = structuredClone(tables);
    plant(copy);
    const problems = findProblems(design, copy, releases);
    assert.ok(problems.length, 'nothing was reported');
    for (const problem of problems) assert.match(problem, expected);
  });
}

test('accepts what real AMT content holds: zero strength, no form, no ingredients, two medicine names, departed codes', () => {
  const copy = structuredClone(tables);
  copy.MPUU_INGREDIENT[0].quantity_value = '0';
  copy.MPUU[0].dose_form_code = null;
  copy.MPUU_INGREDIENT = copy.MPUU_INGREDIENT.filter((row) => row.mpuu_code !== '22718011000036100');
  copy.MPUU_MP.push({ mpuu_code: '1361000036106', mp_code: '425741009' });
  Object.assign(copy.TPUU[0], { current: false, last_release: releases[0] });
  assert.deepEqual(findProblems(design, copy, releases), []);
});

test('codes pass only as text with a correct check digit', () => {
  for (const code of ['22721011000036102', '108441004', '1230360001']) assert.ok(isConceptCode(code), code);
  for (const code of ['22721011000036100', '6103011000036100', 108441004, '', 'DEMO-M1']) assert.ok(!isConceptCode(code), String(code));
});

test('from a medicine name to its products, then to brands', () => {
  const { mp_code: mp } = find('MP', 'mp_name', 'Olanzapine');
  const products = all('MPUU_MP', 'mp_code', mp).map((row) => find('MPUU', 'mpuu_code', row.mpuu_code));
  assert.equal(products.length, 6);
  const brandsOf = (name) => all('TPUU', 'mpuu_code', products.find((row) => row.mpuu_name === name).mpuu_code)
    .map((row) => find('TP', 'tp_code', row.tp_code).tp_name).sort();
  assert.deepEqual(brandsOf('Olanzapine 10 mg tablet'), ['Zypine', 'Zyprexa']);
  assert.deepEqual(brandsOf('Olanzapine 20 mg tablet'), ['Zyprexa']);
});

test('from a brand back to its medicine name, without reading the product name', () => {
  const { tp_code: tp } = find('TP', 'tp_name', 'Suboxone 8/2');
  const found = all('TPUU', 'tp_code', tp).map(({ mpuu_code: mpuu, dose_form_code: form }) => [
    find('MP', 'mp_code', find('MPUU_MP', 'mpuu_code', mpuu).mp_code).mp_name, nameOf(form),
  ]);
  assert.deepEqual(found.sort(), [
    ['Buprenorphine + naloxone', 'Sublingual film'], ['Buprenorphine + naloxone', 'Sublingual tablet'],
  ]);
});

test('strengths read the same way every time, sorted by ingredient name', () => {
  const { mpuu_code: mpuu } = find('MPUU', 'mpuu_name', 'Buprenorphine 2 mg + naloxone 500 microgram sublingual tablet');
  const strengths = all('MPUU_INGREDIENT', 'mpuu_code', mpuu)
    .map((row) => `${nameOf(row.ingredient_code)} ${row.quantity_value} ${nameOf(row.quantity_unit_code)}`).sort();
  // The name says 500 microgram and the released strength is 0.5 mg. Neither is changed to match the other.
  assert.deepEqual(strengths, ['Buprenorphine 2 mg', 'Naloxone 0.5 mg']);
});
