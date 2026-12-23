# Progress log

Newest entry first.

## Entry format
- Date
- Done (with test results)
- Next
- Waiting on owner (gate, question, options, recommendation)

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
