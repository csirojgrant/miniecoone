import {
  APPROACHES, DEFAULT_APPROACH, DEFAULT_PATIENT, DEFAULT_VIEW, FAILURE_NOTES, FAILURES,
  OPERATION_LABELS, VIEWS,
} from './content.js';
import { describePatient, fullName, loadPatientCoding, loadPatients } from './patients.js';
import { readPreference, savePreference } from './preferences.js';
import { openTerminology } from './terminology.js';
import { ROWS } from './views.js';

const nav = document.getElementById('nav');
const main = document.getElementById('view');
const teaching = document.querySelector('#teaching details');
const teachingTitle = document.getElementById('teaching-title');
const teachingBody = document.getElementById('teaching-body');
const themeButton = document.getElementById('theme');

// The approach last used in each view. The menu links to it, so moving between views keeps it.
const lastUsed = {};

let patients = [];
let patientCoding;
// The patient last opened, shared by the views that show one patient.
let lastPatient = DEFAULT_PATIENT;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

// Addresses look like #/medications/cached/DEMO-PT05, so any state can be linked to.
// Only views of one patient have the last part.
function addressOf(viewId, approachId, patientId) {
  const address = `#/${viewId}/${approachId}`;
  return VIEWS[viewId].onePatient ? `${address}/${patientId}` : address;
}

function readAddress() {
  const [, view, approach, patient] = location.hash.split('/');
  const viewId = Object.hasOwn(VIEWS, view ?? '') ? view : DEFAULT_VIEW;
  const approachId = Object.hasOwn(APPROACHES, approach ?? '')
    ? approach
    : DEFAULT_APPROACH;
  const patientId = patients.some((p) => p.id === patient) ? patient : lastPatient;
  return { viewId, approachId, patientId };
}

const navLinks = Object.entries(VIEWS).map(([id, view]) => [id, el('a', {}, view.label)]);
nav.append(...navLinks.map(([, link]) => el('li', {}, link)));

function updateNav(viewId) {
  for (const [id, link] of navLinks) {
    link.href = addressOf(id, lastUsed[id] ?? DEFAULT_APPROACH, lastPatient);
    if (id === viewId) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
}

function renderToggle(viewId, approachId) {
  const options = Object.entries(APPROACHES).map(([id, approach]) => {
    const input = el('input', {
      type: 'radio',
      name: 'approach',
      value: id,
      checked: id === approachId,
    });
    input.addEventListener('change', () => {
      location.hash = addressOf(viewId, id, lastPatient);
    });
    return el('label', {}, input, el('span', {}, approach.label));
  });
  return el(
    'fieldset',
    { className: 'toggle' },
    el('legend', {}, 'Approach'),
    el('div', { className: 'toggle-options' }, ...options),
  );
}

function renderPatientPicker(viewId, patientId) {
  const select = el(
    'select',
    { id: 'patient' },
    ...patients.map((p) => el('option', { value: p.id, selected: p.id === patientId }, fullName(p))),
  );
  select.addEventListener('change', () => {
    location.hash = addressOf(viewId, lastUsed[viewId], select.value);
  });
  return el('div', { className: 'picker' }, el('label', { htmlFor: 'patient' }, 'Patient'), select);
}

// Lets a long term such as she/her/her/hers/herself wrap after a slash, not inside a word.
const wrapAtSlash = (text) => text.split(/(?<=\/)/).flatMap((part, i) => (i ? [el('wbr'), part] : [part]));
const withNotes = ({ text, notes }) => [text, ...notes.map((note) => el('span', { className: 'note' }, ...wrapAtSlash(note)))];

function renderDetails(patient) {
  return el(
    'dl',
    { className: 'details' },
    ...describePatient(patient, new Date(), patientCoding).map(([label, value]) =>
      el('div', {}, el('dt', {}, label), el('dd', {}, ...withNotes(value)))),
  );
}

function renderCell(cell) {
  return el('td', {}, ...withNotes(typeof cell === 'string' ? { text: cell, notes: [] } : cell));
}

function renderTable(view, rows) {
  if (!rows.length) return el('p', {}, view.empty);
  return el(
    'table',
    {},
    el('caption', {}, view.caption),
    el('thead', {}, el('tr', {}, ...view.columns.map((c) => el('th', { scope: 'col' }, c)))),
    el('tbody', {}, ...rows.map((row) => el('tr', {}, ...row.map(renderCell)))),
  );
}

function renderView(viewId, approachId, patientId) {
  const view = VIEWS[viewId];
  const jump = el('button', { type: 'button', className: 'jump' }, 'Go to the explanation');
  jump.addEventListener('click', () => {
    teaching.open = true;
    teaching.querySelector('summary').focus({ preventScroll: true });
    teaching.scrollIntoView();
  });
  main.replaceChildren(
    el('h1', {}, view.title),
    el('p', {}, view.intro),
    ...(view.onePatient ? [renderPatientPicker(viewId, patientId)] : []),
    renderToggle(viewId, approachId),
    jump,
    el('div', { id: 'content' }),
  );
}

const hostOf = (address) => new URL(address).host;

function describeFailures(failures = []) {
  return failures.map(({ server, reason }) => `${hostOf(server)} ${FAILURE_NOTES[reason]}.`);
}

const longDate = (date) => new Intl.DateTimeFormat('en-AU', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(date));

function describeCalls({ calls, providerName, report }) {
  if (!calls.length) return ['Nothing. There were no codes to ask about.'];
  const counts = new Map();
  for (const { operation } of calls) counts.set(operation, (counts.get(operation) ?? 0) + 1);
  const parts = [...counts].map(([operation, n]) => `${OPERATION_LABELS[operation]} (${n} ${n === 1 ? 'call' : 'calls'})`);
  const asked = `Asked the ${providerName} to ${parts.join(', and to ')}.`;
  const source = report();
  if (!source) return [asked];
  const release = source.releases.length ? ` from SNOMED CT-AU release ${source.releases.join(' and ')}` : '';
  if (source.saved) return [`${asked} No server was called. The copy is${release}, and last changed on ${longDate(source.saved)}.`];
  return [
    [asked, ...describeFailures(source.failures), `Answered by ${source.servers.map(hostOf).join(' and ')}${release}.`].join(' '),
    el('span', { className: 'note' }, 'One of the requests:'),
    el('code', {}, source.example),
  ];
}

let inProgress = new AbortController();

// Fills in the rows and what was called. Answers can arrive out of order, so only the latest counts.
async function fillContent(viewId, approachId, patientId) {
  inProgress.abort();
  const request = new AbortController();
  inProgress = request;
  const view = VIEWS[viewId];
  const patient = patients.find((p) => p.id === patientId);
  const area = document.getElementById('content');
  const details = viewId === 'record' ? [renderDetails(patient)] : [];
  main.setAttribute('aria-busy', 'true');
  // Clear the old rows at once: a slow answer must not leave one patient's rows under another's name.
  area.replaceChildren(...details, el('p', { className: 'status' }, 'Asking the terminology…'));
  let content;
  let called;
  let terminology;
  try {
    terminology = await openTerminology(view.placeholders ? 'placeholders' : approachId, { signal: request.signal });
    const rows = await ROWS[viewId]({ patients, patient, terminology, today: new Date() });
    content = [renderTable(view, rows)];
    called = describeCalls(terminology);
  } catch (error) {
    if (request.signal.aborted) return;
    // Stop the questions still waiting, because the answer cannot be shown whole.
    request.abort();
    console.error(error);
    const message = error.reason
      ? `${FAILURES[error.reason]} The other approaches do not need it.`
      : 'The terminology did not answer, so the codes cannot be shown. Check your connection and reload the page.';
    content = [el('p', { className: 'problem', role: 'alert' }, message)];
    called = [['The terminology was asked, but did not answer.', ...describeFailures(terminology?.report()?.failures)].join(' ')];
  }
  if (request !== inProgress) return;
  area.replaceChildren(...details, ...content);
  document.getElementById('called').replaceChildren(...called);
  main.setAttribute('aria-busy', 'false');
}

function connection(view, approachId) {
  if (view.placeholders) return 'The items here are still made up, so nothing is sent to a server. All three approaches use a small stored list for now.';
  return APPROACHES[approachId].connection ?? 'Not built yet. For now this approach gets its answers from a small stored list, without calling a server.';
}

function renderTeaching(viewId, approachId) {
  const view = VIEWS[viewId];
  const section = (heading, ...body) => [el('h3', {}, heading), ...body];
  teachingTitle.textContent = `How this works: ${APPROACHES[approachId].label}`;
  teachingBody.replaceChildren(
    el('p', { className: 'status' }, connection(view, approachId)),
    ...section('What was called just now', el('p', { id: 'called' }, 'Waiting for an answer.')),
    ...section(APPROACHES[approachId].connection && !view.placeholders ? 'What this approach calls' : 'What this approach will call', el('p', {}, view.calls[approachId])),
    ...section('Why', el('p', {}, view.why)),
    ...(view.matching ? section('How the codes were chosen', ...view.matching.map((text) => el('p', {}, text))) : []),
    ...(view.details ? section('Patient details', ...view.details.map((text) => el('p', {}, text))) : []),
    ...section('Trade-off', el('p', {}, APPROACHES[approachId].tradeoff)),
    ...section(
      'The options for this view',
      el(
        'dl',
        {},
        ...Object.entries(APPROACHES).flatMap(([id, approach]) => [
          el('dt', {}, approach.label),
          el('dd', {}, view.calls[id]),
        ]),
      ),
    ),
  );
}

// The explanation starts closed, so the views can be used without it. The choice is remembered.
teaching.open = readPreference('teaching') === 'open';
teaching.addEventListener('toggle', () => savePreference('teaching', teaching.open ? 'open' : 'closed'));

function showTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
}

showTheme(document.documentElement.dataset.theme);
themeButton.addEventListener('click', () => {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  showTheme(theme);
  savePreference('theme', theme);
});
// Follow the device until a choice is made here.
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', ({ matches }) => {
  if (!readPreference('theme')) showTheme(matches ? 'dark' : 'light');
});

let shown = null;

function render() {
  const { viewId, approachId, patientId } = readAddress();
  lastPatient = patientId;
  // Complete a short or unknown address, so Back returns to the same patient.
  history.replaceState(null, '', addressOf(viewId, approachId, patientId));
  lastUsed[viewId] = approachId;
  updateNav(viewId);
  document.title = `${VIEWS[viewId].title} | Terminology teaching EHR`;

  if (shown !== viewId) {
    renderView(viewId, approachId, patientId);
    // Move focus to the new view, but not on first load.
    if (shown !== null) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  } else {
    // Same view: keep the controls in place so keyboard focus is not lost.
    main.querySelector(`input[value="${approachId}"]`).checked = true;
    if (VIEWS[viewId].onePatient) document.getElementById('patient').value = patientId;
  }
  renderTeaching(viewId, approachId);
  shown = viewId;
  fillContent(viewId, approachId, patientId);
}

try {
  [patients, patientCoding] = await Promise.all([loadPatients(), loadPatientCoding()]);
  window.addEventListener('hashchange', render);
  render();
} catch (error) {
  console.error(error);
  main.replaceChildren(el('p', { className: 'problem', role: 'alert' }, 'The patient data did not load. Check your connection and reload the page.'));
}
