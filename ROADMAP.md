# Roadmap

Mark tasks [x] only when the test passes.

## Gate 0: licensing (cleared)
- [x] Owner confirmed on 2026-12-23 that use of NCTS, SNOMED CT-AU and AMT content is approved.
- [x] Terminology server named by the owner on 2026-12-25: https://r4.ontoserver.csiro.au/fhir.
- [x] Check that server from a browser page: no sign-in, calls from another site allowed (CORS), and
      SNOMED CT-AU with AMT present. Passed 2026-12-25 in Chromium (`/reference/terminology-server.md`).
- [ ] Repeat the check from the published site, and in Safari and Firefox.

## Phase 1: skeleton (placeholder data only)
- [x] App shell with four views and the teaching panel.
      Test: works at desktop and phone widths.
- [x] Ten synthetic patients as data files.
      Test: passes schema validation and covers the agreed variation.
- [x] One interface for terminology access, with a mock provider.
      Test: views never call a server directly.
- [x] Gate 1 conditions: dark mode toggle, and a collapsible "How this works".
      Test: both work from the keyboard, are remembered, and text contrast passes in both modes.
- **GATE 1 (passed 2026-12-25):** layout approved on those two conditions, and the ten patients
  approved. A clinician should still check their conditions, medicines and doses before publishing.

## Phase 2: medication library
- [x] Save the resources the demonstrator depends on, starting with Substance grouper exclusions, using a
      script that can be run again (`/reference/save-and-restore.md`). Read-only calls.
      Test: each saved item has its address, version, release, date and count, and is valid FHIR; a second run
      reports what changed.
- [x] Licence notices for SNOMED CT-AU, AMT and LOINC, with the release, on the site and in the repository.
      Do this before any real code is shown.
      Test: the notices show in every view, with wording taken from each licence, or from the
      publisher's statement on the list we use.
      LOINC uses the statement on the Australian Pronouns value set, because the owner chose the published
      national lists as the source on 2026-12-27.
- [x] Save the national lists from the open tx server, and keep r4 for the exclusion set, which tx does not hold
      (`/reference/terminology-server.md`). Read-only calls.
      Test: each saved item records the server it came from, and any difference from the r4 copy is reported.
- [x] Table design for the flattened AMT, based on `/reference/amt-tables.md`. Use small worked examples
      only (olanzapine, and buprenorphine + naloxone).
      Test: fixtures load with no orphaned rows.
- **GATE 2 (passed 2026-12-29):** the owner approved the table design and the four use cases to demonstrate. Both are
  in `/reference/amt-tables.md`.
- [x] Code the patient details: sex at birth, gender, pronouns, Indigenous status and ethnicity
      (`/reference/patient-coding.md`). Does not depend on Gate 2. Pronouns use the LOINC codes in the
      Australian Pronouns value set, shown with its copyright statement.
      Test: every value is a code from its value set, or a stated reason for having none.
      Ethnicity is recorded in words with a stated reason, because its list could not be read.
- [ ] Code ethnicity from the Australian Bureau of Statistics list (ASCCEG). Its website is closed until 9am on
      4 January 2027 (AEDT), so do not start before then (`/reference/patient-coding.md`).
      Test: every group is a code read from the publisher's own list, or says why it has none.
- [x] Code the problems, medicines and visit reasons from the AU Patient Summary value sets.
      Test: every code is active and in its value set for a recorded release.
      Two entries have no code, with the reason stated (`/reference/patient-coding.md`).
- [x] Find the owner's set of concepts to exclude when moving through the AMT, held on the R4 server.
      Substance grouper exclusions, confirmed by the owner on 2026-12-25 (`/reference/terminology-server.md`).
- [x] Live provider, with the server address as a setting (`/reference/terminology-server.md`).
      Test: recorded responses replay correctly; errors and timeouts show a clear message; HTTP 429 is
      retried after a wait.
- [ ] Cached provider, holding only the codes the demonstrator shows.
      Test: gives the same answers as the live provider for the same terminology version, and every view works
      with the server unreachable or empty.
- [ ] Toggle and teaching text in the medications view, with a link to the Ontoserver workbook.
- **GATE 3:** owner reviews one complete view before the pattern is copied.

## Phase 3: value lists and mapping styles
- [ ] Add `system` to every search answer, so local and national codes cannot be confused.
      Test: two entries with the same code in different systems stay separate.
- [ ] Reference Set field: one list where every entry is SNOMED CT. Proposed: a problem list field.
      Test: every entry comes from the Reference Set, and nothing local can be added.
- [ ] ValueSet with local items, three ways: authored in FHIR, extended response, and transformed then
      extended (`/reference/value-lists.md`). Proposed: the appointment reason.
      Test: all three give the screen the same list, and a code clash or missing `system` is caught
      in the authored one and shown as a risk in the others.
- [ ] Two local mapping styles for different use cases, each with stated rules.
      Test: at least one example where the "right" map differs.
- [ ] Later: LOINC.org as a second direct source, to show several references working together. It needs its own
      client ID and secret, which this static site cannot hold, so do not start it without the owner.
- **GATE 4:** owner checks clinical and terminology correctness.

## Phase 3a: patient data as FHIR (does not depend on Gates 2 to 4)
Start after the patient details are coded. See `/reference/patient-data-storage.md`.
- [ ] Turn the ten patients into FHIR R4 resources, modelled on the AU Patient Summary.
      Test: every detail in the local file is in the resources or listed as left out, and they are valid FHIR R4.
- [ ] One storage interface with a browser provider: save, read back and reset.
      Test: a saved change survives a reload, reset restores the ten patients, and nothing leaves the browser.
- [ ] Trial a save to a FHIR server from a browser page, with synthetic data. Needs an address from the
      owner that is not committed.
      Test: a create and a read back work, or the reason they do not is written down.
- [ ] FHIR server provider, with the address as a setting. Needs the trial above.
      Test: recorded responses replay correctly; a wrong address or failed save shows a clear message; no
      address is in the repository.
- [ ] A short form that makes a FHIR resource, then shows it being saved and read back.
      Test: it works in both modes, and shows the id, version and time.
- [ ] Owner to decide: a "show everything or focus on one step" setting, and a button that checks a
      resource against the AU Patient Summary on a public server.

## Phase 4: maintenance
- [ ] Restore: load the saved resources onto a test FHIR server, not the CSIRO one.
      Test: starting from an empty server, the demonstrator's own lists expand to the saved answers. This needs
      a server that already holds SNOMED CT-AU.
- [ ] Monthly refresh job with a change report, including the exclusion set.
      Test: a fixture with an inactivated code is flagged with candidate replacements.
- [ ] Extend the toggle to patient record and appointments.

## Phase 4a: body scan view (needs Phase 3a's first task)
Start when every earlier task is done or blocked. Not held up by an open gate. One task a day. See `/reference/body-scan.md`.
- [ ] Give the patients' conditions made-up start and end dates, add a few symptoms, and add an eleventh patient with about
      20 years of history. Carry the dates into the FHIR Conditions, following the AU Patient Summary.
      Test: every condition has a start date on or after birth; an end date is never before the start and always has a
      matching status; every new code is active and in its value set; the Conditions are valid FHIR R4.
- [ ] Save the body sites and the table that places body structures on the figure, with a script that can be run again.
      Test: the worked examples in the design note come out as listed; every site is placed or reported; nothing is
      placed condition by condition; two runs give identical files.
- [ ] The view: our own sexless outline, a switch between heat map and numbered circles, and a panel for entries with
      no SNOMED CT location.
      Test: counts match the record for all patients; an entry with two places shows at both; the same record gives
      the same picture twice; it works at phone width, in both modes and from the keyboard, with a list of the same facts.
- [ ] Playback by date of onset, forward and back, with resolved conditions fading. Teaching text for the view.
      Test: the 20-year patient steps through in date order; stepping back restores each earlier picture exactly; past
      conditions are faint and not counted.
- [ ] Later, after Gate 5: an overlay of all patients, using the same table and counting.

## Phase 5: polish
- [ ] Accessibility, plain-language review, README.
- **GATE 5:** owner approves publishing, after a clinician has checked the body scan positions and made-up history.

## Phase 6: daily check (after publishing)
- [ ] GitHub Actions job, once a day: open a random sample of views, patients and approaches on the
      published site, and send a random sample of terminology requests. Log the random seed so a
      failure can be repeated, and keep the number of calls small.
      Test: a planted failure opens one issue with the seed, request and screenshot; a repeat adds to
      that issue instead of opening another; a timeout or HTTP 429 does not open one.
- [ ] "Report a problem" link that opens a GitHub issue with the view and approach filled in.
      Test: the link holds no patient or personal details.
