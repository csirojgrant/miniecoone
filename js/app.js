import { APPROACHES, DEFAULT_APPROACH, DEFAULT_VIEW, VIEWS } from './content.js';

const nav = document.getElementById('nav');
const main = document.getElementById('view');
const teaching = document.getElementById('teaching');

// The approach last used in each view. The menu links to it, so moving between views keeps it.
const lastUsed = {};

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name in node) node[name] = value;
    else node.setAttribute(name, value);
  }
  node.append(...children);
  return node;
}

// Addresses look like #/medications/cached, so any state can be linked to.
function readAddress() {
  const [, view, approach] = location.hash.split('/');
  const viewId = Object.hasOwn(VIEWS, view ?? '') ? view : DEFAULT_VIEW;
  const approachId = Object.hasOwn(APPROACHES, approach ?? '')
    ? approach
    : DEFAULT_APPROACH;
  return { viewId, approachId };
}

const navLinks = Object.entries(VIEWS).map(([id, view]) => [id, el('a', {}, view.label)]);
nav.append(...navLinks.map(([, link]) => el('li', {}, link)));

function updateNav(viewId) {
  for (const [id, link] of navLinks) {
    link.href = `#/${id}/${lastUsed[id] ?? DEFAULT_APPROACH}`;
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
      location.hash = `#/${viewId}/${id}`;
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

function renderTable(view) {
  return el(
    'table',
    {},
    el('caption', {}, 'Placeholder rows, not real codes or patients'),
    el('thead', {}, el('tr', {}, ...view.columns.map((c) => el('th', { scope: 'col' }, c)))),
    el(
      'tbody',
      {},
      ...view.rows.map((row) => el('tr', {}, ...row.map((cell) => el('td', {}, cell)))),
    ),
  );
}

function renderView(viewId, approachId) {
  const view = VIEWS[viewId];
  const jump = el('button', { type: 'button', className: 'jump' }, 'Go to the explanation');
  jump.addEventListener('click', () => {
    teaching.focus({ preventScroll: true });
    teaching.scrollIntoView();
  });
  main.replaceChildren(
    el('h1', {}, view.title),
    el('p', {}, view.intro),
    renderToggle(viewId, approachId),
    jump,
    renderTable(view),
  );
}

function renderTeaching(viewId, approachId) {
  const view = VIEWS[viewId];
  const section = (heading, ...body) => [el('h3', {}, heading), ...body];
  teaching.replaceChildren(
    el('h2', { id: 'teaching-title' }, `How this works: ${APPROACHES[approachId].label}`),
    el('p', { className: 'status' }, 'Not connected yet. This view shows placeholder rows whichever approach you choose.'),
    ...section('What is called', el('p', {}, view.calls[approachId])),
    ...section('Why', el('p', {}, view.why)),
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

let shown = null;

function render() {
  const { viewId, approachId } = readAddress();
  lastUsed[viewId] = approachId;
  updateNav(viewId);
  document.title = `${VIEWS[viewId].title} | Terminology teaching EHR`;

  if (shown !== viewId) {
    renderView(viewId, approachId);
    // Move focus to the new view, but not on first load.
    if (shown !== null) {
      main.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
  } else {
    // Same view: keep the controls in place so keyboard focus is not lost.
    main.querySelector(`input[value="${approachId}"]`).checked = true;
  }
  renderTeaching(viewId, approachId);
  shown = viewId;
}

window.addEventListener('hashchange', render);
render();
