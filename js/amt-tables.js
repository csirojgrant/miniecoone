// Checks flattened AMT tables against their design in data/amt/tables.json, before anything uses them.
// It reports every problem it finds and changes nothing.

// Verhoeff check digit, the last digit of every SNOMED CT identifier. It catches codes that a
// spreadsheet has rounded, which still look like codes.
const MULTIPLY = [
  '0123456789', '1234067895', '2340178956', '3401289567', '4012395678',
  '5987604321', '6598710432', '7659821043', '8765932104', '9876543210',
];
const PERMUTE = [
  '0123456789', '1576283094', '5803796142', '8916043527',
  '9453126870', '4286573901', '2793806415', '7046913258',
];

export function isConceptCode(value) {
  // The two digits before the check digit are 00 or 10 for a concept.
  if (typeof value !== 'string' || !/^[1-9]\d{2,14}[01]0\d$/.test(value)) return false;
  let check = 0;
  [...value].reverse().forEach((digit, i) => { check = Number(MULTIPLY[check][PERMUTE[i % 8][digit]]); });
  return check === 0;
}

const IS_TYPE = {
  code: isConceptCode,
  text: (value) => typeof value === 'string' && value.trim() !== '',
  decimal: (value) => typeof value === 'string' && /^\d+(\.\d+)?$/.test(value),
  sequence: (value) => Number.isInteger(value) && value > 0,
  release: (value) => typeof value === 'string' && /^\d{8}$/.test(value),
  flag: (value) => typeof value === 'boolean',
};

// `releases` lists the releases that were loaded, oldest first. Returns a list of problems, empty when all is well.
export function findProblems(design, tables, releases) {
  const problems = [];
  const names = Object.keys(design.tables);
  for (const name of Object.keys(tables)) if (!names.includes(name)) problems.push(`${name} is not in the design`);

  const keyOf = (name, row) => design.tables[name].key.map((column) => row[column]).join(' + ');
  const keys = {};
  for (const name of names) {
    if (!tables[name]) problems.push(`${name} is missing`);
    keys[name] = new Set();
    for (const row of tables[name] ?? []) {
      const key = keyOf(name, row);
      if (keys[name].has(key)) problems.push(`${name} ${key}: more than one row`);
      keys[name].add(key);
    }
  }

  const used = Object.fromEntries(names.map((name) => [name, new Set()]));
  for (const name of names) {
    const { columns } = design.tables[name];
    for (const row of tables[name] ?? []) {
      const report = (message) => problems.push(`${name} ${keyOf(name, row)}: ${message}`);
      for (const column of Object.keys(row)) if (!columns[column]) report(`${column} is not in the design`);
      for (const [column, { type, optional, references }] of Object.entries(columns)) {
        const value = row[column];
        // Compare with null, because "0" and false are real values.
        if (value === null || value === undefined) {
          if (!optional) report(`${column} is missing`);
          continue;
        }
        if (!IS_TYPE[type](value)) report(`${column} is not a valid ${type}: ${value}`);
        if (!references) continue;
        if (design.tables[references].usedBy?.includes(name)) used[references].add(value);
        if (!keys[references].has(value)) report(`${column} ${value} is not in ${references}`);
      }
      if ('current' in columns) checkReleases(row, releases, report);
      if ('quantity_value' in columns) checkStrength(row, report);
    }
  }

  for (const name of names) {
    const { usedBy } = design.tables[name];
    if (!usedBy) continue;
    for (const key of keys[name]) if (!used[name].has(key)) problems.push(`${name} ${key}: not used by ${usedBy.join(' or ')}`);
  }
  return problems;
}

function checkReleases({ current, first_release: first, last_release: last }, releases, report) {
  if (!releases.includes(first) || !releases.includes(last)) report('its releases were not loaded');
  if (first > last) report('first_release is after last_release');
  if (current !== (last === releases.at(-1))) report('current does not agree with last_release');
}

function checkStrength(row, report) {
  const has = (column) => row[column] !== null && row[column] !== undefined;
  for (const part of ['quantity', 'concentration']) {
    if (has(`${part}_value`) !== has(`${part}_unit_code`)) report(`${part} needs both a value and a unit`);
  }
  if (!has('quantity_value') && !has('concentration_value')) report('no strength');
}
