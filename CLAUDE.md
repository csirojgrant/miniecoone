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
- Views: upcoming appointments, patient record, medications, medication library (formulary).
- Each view has a toggle between approaches, such as:
  - live FHIR calls to a terminology server
  - cached value sets, reference sets or code systems, refreshed monthly, with inactive codes
    detected and replacements proposed for review
  - different local mapping styles for different use cases
- A teaching panel shows what was called, why, the trade-off and a short summary of options.
  Side by side on desktop, top and bottom on mobile.

## Constraints
- Static hosting: no secrets, tokens or credentials in the site or the repo.
- Licensing: the owner confirms (2026-12-23) that they and their team are licensed and approved
  for NCTS, SNOMED CT-AU and AMT content. Use placeholder codes until the live and cached
  providers are built.
- Reuse existing work on flattening AMT into relational-style tables (owner to add it in `/reference`).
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
