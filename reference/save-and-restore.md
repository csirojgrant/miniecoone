# Saving and restoring terminology content

On 2026-12-25 the owner said CSIRO is happy for the public site to use the R4 development server, but may wipe
it at any time. Saving what the demonstrator needs, and being able to restore it, is a requirement.

## What "restore" means here
1. The site keeps working from saved copies when the server is empty, changed or down.
2. The resources the demonstrator depends on are kept as FHIR JSON, so they can be loaded onto a server again.

Loading anything onto the CSIRO server writes to a shared service. Do it only when the owner says so.

SNOMED CT-AU, AMT and LOINC are not ours to restore. A wiped server gets those from their publishers. We keep
the definitions of the lists we use, and the small set of answers the site needs.

## What to save

| Item | Where | Refresh |
|---|---|---|
| Substance grouper exclusions, definition and members | Repository | Monthly. It is still changing, and may grow from 210 to about 500 concepts by the end of March 2027 |
| Our own ValueSets, local CodeSystems and maps | Repository, because it is their source | When we change them |
| Definitions of the national value sets the demonstrator uses | Repository, if their terms allow it | Monthly |
| Answers for the codes shown in the demonstrator | Repository, small extracts only | Monthly |
| Full AMT tables and full expansions | Never in the repository | Rebuilt from a server |

With each saved item, record its address, version, the SNOMED CT-AU release, the date saved and the number of
concepts. Report changes between copies for a person to review. Never test for a fixed count on a list that is
still changing.

## How to save
`npm run save-terminology` saves what is listed in `scripts/saved-items.json` to `data/saved/`, and prints what
changed since the last save. It only reads from the servers.

- Each item in the list names its server: `tx` for the national lists, `r4` for the exclusion set. The addresses are
  at the top of that file.
- Add `-- --check` to see the changes without saving.
- Add `-- --against r4` to see how the saved copies differ from r4, the fallback, without saving. Items that already
  come from r4 are left out.

- `index.json` holds the server, address, version, release, date and count for each item. `saved` is the date the
  content last changed, not the date it was last checked.
- `<name>.json` is the resource as the server holds it. `<name>.expansion.json` is its members, kept only for
  lists marked `members: true`. Never mark a large list that way.
- `<name>.used.json` holds only the members of a large list that the patients use, for lists with `usedBy`. Run the
  script again after changing a code in `data/patients.json`. This check is a POST, because the question is itself a
  ValueSet, but it stores nothing on the server.
- An item that is missing, empty or refused is reported as failed, and its saved copy is kept.
- The cached approach reads `index.json` and the three `<name>.used.json` files. A code outside them shows as "Not in the
  saved copy, so not checked", because the copy cannot tell whether that code exists.

## Licence limits
Read on 2026-12-25. This is a plain reading, not legal advice.

- **SNOMED CT-AU and AMT.** Both the
  [Australian agreement](https://www.healthterminologies.gov.au/library/DH_2400_2016_AustralianNationalTerminologyLicenceAgreement_v20160809.pdf)
  and a copy of the SNOMED CT affiliate agreement allow a free public system only if people cannot extract a
  substantial portion (clause 2.2.4). Both ask for a notice, and for the version and date of the release (8.3).
  "Substantial" is not given a number in what was read.
- **LOINC.** The [licence](https://loinc.org/license/) allows redistribution with its notice, and an official name
  beside each code.
- **So:** publish only the codes the demonstrator shows, plus the exclusion set. Put the notices and release on
  the site and in the repository before the first real code is published.
- The affiliate agreement was read from a UK copy. The Australian government's copy did not open.
