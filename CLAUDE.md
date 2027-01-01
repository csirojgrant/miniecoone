# Project brief: terminology teaching EHR (demonstration only)

## Intent
A small, educational, static web app (GitHub Pages) showing different ways to link national
terminology (SNOMED CT-AU, including AMT) to a local clinical system. It is not a real EHR.
The lesson: what makes a map "good" depends on the use case.

## Audience
Implementers, clinical informaticians and analysts. Explain plainly and show the trade-offs.

## Scope
- About 10 synthetic patients varying in age, sex and gender characteristics, and medical history.
  Model sex and gender as separate data elements. Never use real patient data.
  As the build progresses, code patient details in SNOMED CT-AU where possible, and otherwise in the
  standard the AU Patient Summary uses (`/reference/patient-coding.md`).
- Views: upcoming appointments, patient record, medications, medication library (formulary).
- Later, a body scan view: one patient's conditions on an outline of the body, stepped through by date. Built near the
  end (`/reference/body-scan.md`).
- Each view has a toggle between approaches, such as:
  - live FHIR calls to a terminology server
  - cached value sets, reference sets or code systems, refreshed monthly, with inactive codes
    detected and replacements proposed for review
  - different local mapping styles for different use cases
- A teaching panel shows what was called, why, the trade-off and a short summary of options.
  Side by side on desktop, top and bottom on mobile. It is collapsible and starts closed, so the views
  can be used without it.
- Light and dark mode.
- Patient data as FHIR resources, kept in the visitor's browser by default, with a FHIR server such as
  MELD as a setting (`/reference/patient-data-storage.md`). Never commit a server address for patient data.
- A contrast between a field filled from a pure Reference Set and one filled from a ValueSet that needs
  local items added, with the strict and the lighter ways to add them (`/reference/value-lists.md`).
- Links to the Ontoserver exercise workbook for people who want to learn more. It is inspiration, not a
  format to copy: https://ontoserver.csiro.au/demo/allied/Exercise_Set_3_4_Workbook.html
- A daily check of a random sample of requests and pages, which opens a GitHub issue when something
  fails or looks wrong. Built last.

## Constraints
- Static hosting: no secrets, tokens or credentials in the site or the repo.
- Licensing: the owner confirms (2026-12-23) that they and their team are licensed and approved
  for NCTS, SNOMED CT-AU and AMT content. Use placeholder codes until the live and cached
  providers are built.
- Terminology server: the owner named https://r4.ontoserver.csiro.au/fhir (R4) on 2026-12-25. Keep the
  address in one setting (`/reference/terminology-server.md`).
  CSIRO may wipe this server at any time, so the site must work from saved copies, and what it depends on
  must be restorable (`/reference/save-and-restore.md`). Never write to it without the owner's go-ahead.
  No sign-in may be needed, because the site cannot hold secrets.
- National lists: use the published reference sets and value sets served openly at
  https://tx.ontoserver.csiro.au/fhir, including the LOINC codes in them (owner, 2026-12-27). Do not use LOINC.org
  directly yet, or any source that needs a client ID and secret (`/reference/terminology-server.md`).
- Reuse the owner's work on flattening AMT into relational-style tables (`/reference/amt-tables.md`).
- This repository is public. Do not commit full AMT tables, or names of people, organisations or internal
  projects from the owner's source material.
- Show a "demonstration only, not for clinical use" notice on every page.
- Never silently replace an inactivated code. Show the candidate and leave the decision to a person.

## How to work each session
1. Read this file, ROADMAP.md and PROGRESS.md.
2. Work on the branch `claude/work`, creating it from the default branch if needed.
3. Do the next unblocked task only, to about an hour of effort.
4. Run its tests. A task is done only when they pass.
5. Update ROADMAP.md and add a dated entry to PROGRESS.md, then commit and push.
6. At a GATE, stop. Write the question, the options and your recommendation in PROGRESS.md.
   While a gate is open, only do tasks that don't depend on its answer.
