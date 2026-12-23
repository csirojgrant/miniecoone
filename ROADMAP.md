# Roadmap

Mark tasks [x] only when the test passes.

## Gate 0: licensing (cleared)
- [x] Owner confirmed on 2026-12-23 that use of NCTS, SNOMED CT-AU and AMT content is approved.
- [ ] Before the live provider: choose a terminology server the public site can call without secrets.

## Phase 1: skeleton (placeholder data only)
- [x] App shell with four views and the teaching panel.
      Test: works at desktop and phone widths.
- [ ] Ten synthetic patients as data files.
      Test: passes schema validation and covers the agreed variation.
- [ ] One interface for terminology access, with a mock provider.
      Test: views never call a server directly.
- **GATE 1:** owner reviews layout and patients.

## Phase 2: medication library
- [ ] Table design for the flattened AMT, based on `/reference`.
      Test: fixtures load with no orphaned rows.
- **GATE 2:** owner approves the table design and the use cases to demonstrate.
- [ ] Live provider (needs a server choice).
      Test: recorded responses replay correctly; errors and timeouts show a clear message.
- [ ] Cached provider.
      Test: gives the same answers as the live provider for the same terminology version.
- [ ] Toggle and teaching text in the medications view.
- **GATE 3:** owner reviews one complete view before the pattern is copied.

## Phase 3: mapping styles
- [ ] Two local mapping styles for different use cases, each with stated rules.
      Test: at least one example where the "right" map differs.
- **GATE 4:** owner checks clinical and terminology correctness.

## Phase 4: maintenance
- [ ] Monthly refresh job with a change report.
      Test: a fixture with an inactivated code is flagged with candidate replacements.
- [ ] Extend the toggle to patient record and appointments.

## Phase 5: polish
- [ ] Accessibility, plain-language review, README.
- **GATE 5:** owner approves publishing.
