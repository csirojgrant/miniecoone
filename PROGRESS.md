# Progress log

Newest entry first.

## Entry format
- Date
- Done (with test results)
- Next
- Waiting on owner (gate, question, options, recommendation)

## 2027-01-02
- Done: "Cached copy" now answers from the saved national lists in appointments, patient record and medications, with no
  call to a terminology server.
  - It reads the files in `data/saved/` and holds only the 46 codes the patients use, for release 20261231.
  - The explanation gives the release and the date the copy last changed.
  - A code outside the copy shows as "Not in the saved copy, so not checked". It never says "not found", because a small
    copy cannot tell whether a code exists.
- Tests: `npm test`, 90 of 90 pass (8 new, 82 existing, some updated). Chromium only. For every patient, the cached rows
  match the recorded live answers, and every view was opened with the server unreachable and then empty. A read-only
  check against the real servers found no change since the copy was saved.
- Limits: search covers only the saved codes, and no view uses it yet. If a code becomes inactive, the national list may
  drop it, so the copy alone would not say why. The monthly refresh must report that. The medication library still has placeholders.
- Next: Phase 2, toggle and teaching text in the medications view, with the workbook link. Gate 3 follows it. Ethnicity
  can start once the ABS website reopens on 4 January 2027.
- Waiting on owner: nothing, and no gate is open. The two checks in the 2026-12-31 entry are still useful.

## 2027-01-01 (session 2)
- Done: planned the body scan view the owner asked for. The design is in `/reference/body-scan.md` and the tasks are Phase 4a
  in the roadmap, after maintenance and before polish. Only plan files changed, so no tests were run.
  - SNOMED CT supplies each condition's location. A saved table of 43 body structures supplies the position on the figure. It
    covers 95% of the clinical findings that have a location, checked on r4, release 20261231.
  - The patients have no start or end dates yet, so the first task adds made-up ones.
- Next: unchanged. Phase 2, the cached provider.
- Waiting on owner: nothing, and no gate is open.

## 2027-01-01
- Done: "Live FHIR calls" now really asks a terminology server in appointments, patient record and medications.
  - It asks tx first, then r4 if tx cannot answer. The addresses are in one file, `js/providers/settings.js`.
  - The explanation names the server that answered, its release and one of the requests sent.
  - When the server is busy (HTTP 429) it waits and tries again. Each kind of failure has its own message, and a server
    that has lost its lists is never shown as "code not found".
  - Changing patient clears the old rows at once, so a slow answer cannot leave them under another name.
  - Details are in `/reference/terminology-server.md`.
- Tests: `npm test`, 82 of 82 pass (10 new, 72 existing, some updated to replay recorded answers). Chromium only.
  Also checked once against the real servers from a local page: each view took 1 to 2 seconds, and r4 took over
  when tx was blocked. A real HTTP 429 did not occur, so the waiting is tested only with made-up replies.
- Limits: the medication library still has placeholders, so it calls no server. If both servers fail, the live approach
  shows a message instead of the rows. The search is built and tested, but no view uses it yet.
- Next: Phase 2, the cached provider. Ethnicity stays blocked until the ABS website reopens on 4 January 2027.
- Waiting on owner: nothing, and no gate is open. The two checks in the 2026-12-31 entry are still useful.

## 2026-12-31
- Done: problems, medicines and visit reasons now use real SNOMED CT-AU codes, including AMT codes for the medicines.
  Every code is active and in its national list for release 20261231, checked on tx.
  - 47 of the 49 different entries have a code. "Gender-affirming hormone therapy" and "Heart failure review" have none,
    and the screen says why.
  - Where a code is broader than the record, or a choice was made, a note says so. The full list and the rule
    used are in `/reference/patient-coding.md`.
  - The code now sits under the words instead of in its own column, because AMT codes were too wide for a small phone.
  - `npm run save-terminology` also saves and compares the codes the patients use.
- Tests: `npm test`, 72 of 72 pass (3 new, 69 existing, some updated for real codes). Chromium only. A second save run
  reported no changes.
- Limits: all three approaches still share one small stored list. The medication library still has placeholders.
- Next: Phase 2, the live provider. Ethnicity stays blocked until the ABS website reopens on 4 January 2027.
- Waiting on owner: nothing blocks the next session, and no gate is open. Please check when convenient:
  - Is Ventolin right as salbutamol without the brand? It keeps the record honest, but loses the brand in the code.
    Recommendation: keep it, because it shows how the best code depends on the use.
  - A clinician should check the matches before the site is published.

## 2026-12-30
- Done: the patient details now use real codes, shown in the patient record: sex at birth, gender, pronouns and
  Indigenous status. `data/patient-coding.json` links the local answers to the national lists saved from tx.
  - All ten patients now have an Indigenous status and an ethnicity.
  - Where there is no code, the record says why. This covers "Another term" for sex at birth, variation of sex
    characteristics, and ethnicity.
  - "Not recorded" is now either "Not asked" or "Not recorded" with the code `unknown`, because they differ.
  - The full copyright statement for the pronouns list is at the foot of every view.
- Tests: `npm test`, 69 of 69 pass (3 new, 66 existing). Chromium only.
- Left: ethnicity has words but no codes. No Australian list is on tx or r4, and the ABS website that publishes one is
  closed until 4 January 2027. It is now its own task. Details are in `/reference/patient-coding.md`.
- Next: Phase 2, code the problems, medicines and visit reasons.
- Waiting on owner: nothing blocks the next session, and no gate is open. Please check when convenient: the Indigenous
  status and ethnicity given to each made-up patient are drafts.

  | Patient | Indigenous status | Ethnicity |
  |---|---|---|
  | Milo | Aboriginal | Not asked |
  | Priya | Neither | Indian |
  | Sam | Aboriginal and Torres Strait Islander | Australian |
  | Theo | Torres Strait Islander | Torres Strait Islander, Irish |
  | Mei | Neither | Chinese |
  | Daniel | Not stated | Prefers not to answer |
  | Alex | Neither | Not recorded |
  | Helen | Neither | Greek |
  | Joan | Neither | English, Scottish |
  | Arthur | Neither | Italian |

## 2026-12-29 (session 2)
- Done: Gate 2 passed. The owner approved the table design and the four use cases (option A in the entry below).
  Only the plan files changed, so no tests were run.
- Next: Phase 2, code the patient details. The live and cached providers are no longer held up by a gate.
- Waiting on owner: nothing. No gate is open.

## 2026-12-29
- Done: the design for the flattened AMT tables, in `data/amt/tables.json`, with small worked examples in
  `data/amt/examples.json` (olanzapine tablets, and buprenorphine + naloxone; 73 rows). `js/amt-tables.js` checks
  tables against the design. The site does not use any of this yet.
  - The seven tables proposed earlier stay. One rule is new: we number the ingredient rows ourselves, because the
    server returned them in a different order for each release, which would look like a change.
  - Every example row is the same on r4 in releases 20261130 and 20261231.
- Tests: `npm test`, 66 of 66 pass (21 new, 45 existing). Chromium only. Outside the repository, the owner's
  full tables for 20261130 (75,719 rows) also pass the new checks, with no orphaned rows.
- Limits: none of the ten patients takes either example medicine. The medicines they do take need rows of their own
  before the medications view can use these tables.
- Next: Phase 2, code the patient details. It does not depend on Gate 2.
- Waiting on owner: **GATE 2 is open.** Both parts are in `/reference/amt-tables.md`.
  - Question: are the table design and the four use cases right to build on? The use cases are: find by medicine
    name; start from a brand; show strength and form from the data; and handle a code that leaves a release.
  - Options: (A) approve both; (B) approve with changes, such as adding packs or dropping a use case; (C) rethink
    the tables, for example one wide table, which is simpler to read but repeats products with two medicine names.
  - Recommendation: A. Packs and kits can be added later without changing these tables.

## 2026-12-28
- Done: the national lists are now saved from the open tx server: seven value sets and the Indigenous status codes.
  The exclusion set still comes from r4. `data/saved/index.json` records the server for each item.
  - Nothing a user would see differs between tx and r4: same codes, names, counts and releases. The small
    differences behind the scenes are in `/reference/terminology-server.md`.
  - `npm run save-terminology -- --against r4` repeats that comparison at any time, without saving.
  - The change report now names the fields that changed in a definition.
- Tests: `npm test`, 45 of 45 pass (3 new, 42 existing). Chromium only. A second run against the real servers
  reported no changes.
- Limits: for problems, medicines and visit reasons, only the definition and the count were compared, because
  the full lists are too large to keep here.
- Next: Phase 2, table design for the flattened AMT, which ends at Gate 2.
- Waiting on owner: nothing. No gate is open.

## 2026-12-27 (session 2)
- Done: recorded the owner's answer to both questions below. Use the published national lists on the open tx server,
  including their LOINC codes. LOINC.org directly is a later phase, because it needs a client ID and secret.
  - The LOINC notice keeps the publisher's wording from the pronouns list, so the licence notices task is ticked.
  - Pronouns can be coded. The checks and the list's exact terms are in `/reference/terminology-server.md`.
  - New task: save the national lists from tx. They were saved from r4 on 2026-12-26.
- Tests: `npm test`, 42 of 42 pass. Only the plan and notice files changed.
- Next: Phase 2, save the national lists from tx. Then the AMT table design, which ends at Gate 2.
- Waiting on owner: nothing. No gate is open.

## 2026-12-27
- Done: licence notices for SNOMED CT-AU, AMT and LOINC, with their releases, at the foot of every view and in a
  new `NOTICE.md`. The site still shows no real codes.
  - SNOMED CT-AU 20261231 contains the December 2026 International Edition, 20261201. This settles the clause
    8.3.2 question from 2026-12-26. Sources are in `NOTICE.md`.
  - The new tests compare the notices with the releases in `data/saved/index.json`, so a refresh that brings a new
    release fails until the notices are updated. The International Edition must be looked up by hand.
- Tests: `npm test`, 42 of 42 pass (3 new, 39 existing). Chromium only.
- Left, so the task is not ticked: the LOINC wording comes from the Agency's Australian Pronouns statement, with
  the years 1995-2024. loinc.org refused this session again (HTTP 403), so it is not checked against the licence.
- Next: Phase 2, table design for the flattened AMT, which ends at Gate 2. It uses no LOINC.
- Waiting on owner: no gate is open, and nothing blocks the next session. Needed before pronouns are shown:
  - Open https://loinc.org/license/ and send the copyright notice it asks for, to finish this task.
  - May the public site show the Australian Pronouns list? Its statement gives a Creative Commons licence, but also
    limits some material to "personal, non-commercial use or use within your organisation", without saying which.
    Options: (A) ask the Agency; (B) show it with its statement; (C) keep the site's own words, uncoded.
    Recommendation: A, and C until there is an answer. The list itself is already in `data/saved/`.

## 2026-12-26
- Done: `npm run save-terminology` saves the resources the demonstrator depends on to `data/saved/`, and reports
  what changed since the last save. It only reads from the server. How it works is in
  `/reference/save-and-restore.md`.
  - Nine items saved, all against SNOMED CT-AU 20261231 where they use it. Substance grouper exclusions (210
    concepts, version 0.1.1), the four small patient-detail lists and the Indigenous status codes are saved with
    their members. Problems, medicines and visit reasons are saved as definitions and counts only.
  - A second run against the real server reported no changes. A server that is wiped, empty or busy is
    reported, and the saved copy is kept.
  - `data/saved/NOTICE.md` carries licence wording for these files. The site still shows no real codes.
- Tests: `npm test`, 39 of 39 pass (7 new, 32 existing). The new ones use the official FHIR R4 schema and need no
  server. The R4 server's own `$validate` also found no issues in the 14 saved resources.
- For the licence notices task:
  - Clause 8.3.2 also asks for the version and date of the SNOMED CT International release inside
    SNOMED CT-AU 20261231. That has not been looked up yet.
  - The Australian Pronouns statement includes a line limiting use to "personal, non-commercial use or use within
    your organisation", beside its Creative Commons licence. Read it before the pronouns are shown.
  - loinc.org refused this session (HTTP 403), so the LOINC wording comes from that statement.
- Next: Phase 2, licence notices on the site. Then the AMT table design, which ends at Gate 2.
- Waiting on owner: nothing blocks the next session. No gate is open.

## 2026-12-25 (session 5)
- Done: recorded the owner's answers to both questions in session 4.
  - The exclusion set is Substance grouper exclusions. It is still growing, so it is refreshed, not fixed.
  - The public site may use the R4 development server, which may be wiped at any time. Saving and restoring
    is now a requirement, with its own tasks and `/reference/save-and-restore.md`.
- Licence check: public pages and saved copies may hold small extracts, not a substantial portion, and need
  notices. Full AMT tables therefore stay out of this repository, which settles that Gate 2 question.
- Planning only: no code changed and no tests run.
- Next: Phase 2, save the resources the demonstrator depends on, because the server could be wiped. Then the
  licence notices, then the AMT table design.
- Waiting on owner: nothing. No gate is open.

## 2026-12-25 (session 4)
- Done: recorded the terminology server check in `/reference/terminology-server.md`. The R4 server works from a
  Chromium page without sign-in, and holds the AMT, LOINC and the patient value sets. Scheduled sessions
  can now reach it, so nothing in Phase 2 is held up by the server. Planning only: no code changed.
- Next: unchanged. Phase 2, table design for the flattened AMT.
- Waiting on owner: no gate is open. This replaces the server and exclusion items from session 2.
  - Is `substance-grouper-exclusions` the set of concepts to exclude? Recommendation: yes, used only for the
    groups above an active ingredient.
  - May a public site rely on this development server? Recommendation: ask before publishing (Gate 5), and
    keep the cached provider as the fallback either way.

## 2026-12-25 (session 3)
- Done: added the owner's choice on patient data to the plan. It stays in the visitor's browser by default,
  with a FHIR server (MELD) as a setting. New Phase 3a in ROADMAP.md, with rules and untested points in
  `/reference/patient-data-storage.md`. Planning only: no code changed and no tests run.
- Next: unchanged. Phase 2, table design for the flattened AMT.
- Waiting on owner: no gate is open. Added to the list in session 2:
  - A MELD address for the save trial, when Phase 3a reaches it. Do not put it in this repository.
  - Two suggestions to decide: a "focus on one step" setting, and a check against the AU Patient Summary
    on a public Sparked server. Recommendation: yes to both, after the browser version works.

## 2026-12-25 (session 2)
- Done: the two conditions the owner set at Gate 1.
  - A dark mode button. It follows the device's setting until someone chooses, then remembers the choice.
  - "How this works" now opens and closes. It starts closed, and the view uses the spare room on desktop.
- Done: the owner's new requirements are in CLAUDE.md and ROADMAP.md, with background in `/reference`:
  - `amt-tables.md`: how to flatten the AMT, from the owner's earlier work, without its internal details.
  - `patient-coding.md`: standard codes for patient details, from the AU Patient Summary and AU Base.
    Most are SNOMED CT; pronouns are LOINC. No ethnicity value set was found there.
  - `value-lists.md`: Reference Set against ValueSet, and three ways to add local items (Phase 3).
  - A daily check that opens GitHub issues (Phase 6). GitHub Actions can do this, so no other service is
    needed. It must wait for publishing, because scheduled jobs run only from the default branch.
- Tests: `npm test`, 32 of 32 pass (4 new, 28 existing), including text contrast in both modes. Chromium only.
- Checked: the owner's full AMT tables for release 20261130 join with no orphaned rows.
- Not checked: https://r4.ontoserver.csiro.au/fhir. This session's network settings blocked it.
- Gate 1 passed: the owner approved the layout, and then the ten patients.
- Next: Phase 2, table design for the flattened AMT. It needs no server, so it can start now. It ends at Gate 2.
  While Gate 2 is open, code the patient details.
- Waiting on owner: no gate is open.
  - Needed before the server check and the live provider: let scheduled sessions reach
    r4.ontoserver.csiro.au (cloud environment, network access).
  - Needed before "exclude" can be used in AMT queries: the name or code of that set of concepts. A session
    with access to the server can look for it first.
  - To settle at Gate 2: may full AMT tables be in this public repository? Recommendation: no. Keep small
    worked examples here and fetch the rest from the server.

## 2026-12-25
- Done: one interface for terminology access (`js/terminology.js`) with a mock provider behind it.
  It asks three questions: look up a code, check a code against a value set, and search a value set.
  No view uses the search yet. The live and cached providers will plug in at `js/providers/index.js`.
- The views now show the ten patients:
  - Appointments are listed in date order. Patient record and medications have a patient picker, and
    the patient is part of the address, so it can be linked to.
  - The record's own words stay on screen. Where the coded term is worded differently, it appears underneath.
  - An inactive or unknown code is flagged and never replaced. "Example item 3" in the library shows this.
  - The teaching panel says how many calls were just made, and that all three approaches still get the
    same made-up answers.
- Tests: `npm test`, 28 of 28 pass (11 new, 17 existing). They check that only the providers and the
  patient loader contain network code, and that in the browser every view and approach reads only the
  site's own two data files. Not tested in Safari or Firefox.
- Limits: the medication library still holds three example rows until Phase 2. Appointment dates skip
  weekends but not public holidays. "Depressive disorder" and "Hypertensive disorder" are draft coded
  terms, not checked against SNOMED CT-AU.
- Next: Gate 1. After it, Phase 2 starts with the table design for the flattened AMT.
- Waiting on owner: **GATE 1 is open.**
  - Question: are the layout and the ten patients right to build on?
  - Options: (A) approve both; (B) approve with changes, listed by patient or view; (C) rethink the
    layout or the patients before Phase 2.
  - Recommendation: A, with a clinician's check of the draft conditions, medicines and doses before
    the site is published. The patients and choices to check are in the 2026-12-24 entry.
  - Also needed for Phase 2: the AMT flattening work in `/reference`. Without it the table design
    cannot start, even once Gate 1 is approved.
  - Also needed before the live provider: a terminology server the public site can call without secrets.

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
