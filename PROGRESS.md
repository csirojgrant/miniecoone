# Progress log

Newest entry first.

## Entry format
- Date
- Done (with test results)
- Next
- Waiting on owner (gate, question, options, recommendation)

## 2026-12-24
- Done: ten synthetic patients in `data/patients.json`, with the rules for the file in
  `data/patients.schema.json`. Every code is a placeholder (`DEMO-…`) and the schema rejects anything
  else, so it must be loosened when real codes arrive. The views do not show the patients yet.
- Tests: `npm test`, 17 of 17 pass (7 new for the patients, 10 existing in Chromium). The tests now
  also need Ajv, a schema checker, so run `npm install` first. The site itself still has no dependencies.
- The spread, proposed because the "agreed variation" was not written down (ages at 2026-12-24):

  | Patient | Age | Sex at birth | Gender | History |
  |---|---|---|---|---|
  | Milo | 8 months | Male | Not recorded | Nothing recorded |
  | Priya | 8 | Female | Woman or female | Asthma, eczema |
  | Sam | 16 | Female | Non-binary | Anxiety; past iron deficiency anaemia |
  | Theo | 29 | Female | Man or male | Hormone therapy, migraine; cervical screening due |
  | Mei | 33 | Female | Woman or female | Pregnant, gestational diabetes |
  | Daniel | 42 | Male | Prefers not to answer | Depression; past back pain; no appointment |
  | Alex | 47 | Another term | Woman or female | Thyroid, low bone density; variation of sex characteristics |
  | Helen | 65 | Male | Woman or female | Diabetes, hypertension, hormone therapy |
  | Joan | 77 | Female | Woman or female | Five long-term conditions, five medicines |
  | Arthur | 88 | Male | Man or male | Lung disease, dementia, osteoporosis; past hip fracture |

- Choices to check at Gate 1:
  - Sex recorded at birth, gender, pronouns and variation of sex characteristics are four separate
    fields. The first, second and fourth use the answer options in the ABS 2020 standard, plus "not recorded".
  - The file is a plain local format, not FHIR, because the lesson is linking a local system to
    national terminology.
  - Medicines are deliberately written at mixed levels (two brand names among generic names) to give
    the mapping work something to show.
  - Appointments are stored as working days ahead, so they never fall into the past. Birth dates are
    fixed, so the infant and the pregnancy will date.
  - Conditions, medicines and doses are drafts that no clinician has checked.
- Next: Phase 1, one interface for terminology access with a mock provider. Gate 1 follows it.
- Waiting on owner: no gate is open. Still needed before the live provider: a terminology server the
  public site can call without secrets. Needed for Phase 2: the AMT flattening work in `/reference`.

## 2026-12-23 (session 2)
- Done: app shell. Four views (appointments, patient record, medications, medication library), each
  with a toggle between live, cached and local mapping, and a teaching panel beside the view on
  desktop and below it on phones. The "demonstration only" notice stays visible on every page.
  All rows and codes are placeholders (`DEMO-…`), nothing calls a server, and the teaching text is a
  first draft that says what each approach will do once built.
- Tests: `npm test`, 10 of 10 pass in Chromium at 1280, 390 and 320 pixels wide. Not tested in
  Safari or Firefox.
- To view: `npm start`, then open http://localhost:8080. Opening `index.html` as a file does not work,
  because browsers block JavaScript modules there. Tests need Playwright: `npm install`, or a global
  copy on `NODE_PATH`.
- Next: Phase 1, ten synthetic patients as data files. The roadmap's "agreed variation" is not written
  down, so that session will propose the spread for review at Gate 1.
- Waiting on owner: no gate is open. Still needed before the live provider: a terminology server the
  public site can call without secrets. Needed for Phase 2: the AMT flattening work in `/reference`.

## 2026-12-23
- Done: brief and roadmap drafted.
- Next: Phase 1, app shell.
- Waiting on owner: terminology server choice for the live provider. Licensing confirmed. Phase 1 can proceed.
