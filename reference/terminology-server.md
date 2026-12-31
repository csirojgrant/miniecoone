# Terminology server

Checked on 2026-12-25 with read-only calls. Main: `https://r4.ontoserver.csiro.au/fhir`.
Alternative: `https://tx.ontoserver.csiro.au/fhir`.

| Check | r4 | tx |
|---|---|---|
| Works without sign-in | Yes | Yes |
| Called from a page on a simulated github.io address (Chromium) | GET and POST batch work | GET and POST batch work |
| Software | Ontoserver 6.32.4-SNAPSHOT, a development build | Ontoserver 6.32.4 |
| Refused as too busy (HTTP 429) | Never | 6 of 23 calls in one run |

- r4 holds SNOMED CT-AU 20261130 and 20261231. A call that names no release gets 20261231.
- MP, MPUU, TP and TPUU counts match the ones in `amt-tables.md` for 20261130. For 20261231 they are
  2,835, 8,240, 14,834 and 25,932.
- A batch of 400 strength lookups took 3.8 seconds, and most single calls about 1 second.
- LOINC 2.83 and the value sets in `patient-coding.md` are on r4.

## Rules for the build
- Keep the addresses in one setting. National lists come from tx, with r4 as the fallback. The exclusion set is
  only on r4. AMT relationship calls stay r4 first and tx second.
- Show the release the server reports. Pin 20261130 only where a lesson needs fixed counts.
- Wait and retry on HTTP 429. No page may depend on the server alone: the cached provider is the fallback.
- In the daily check, a 429 or a timeout means "try later", not a content fault.

## How the live approach works (2027-01-01)
The addresses are in `js/providers/settings.js`, for the site and the scripts. Appointments, patient record and
medications ask tx first, then r4 if tx cannot answer. The medication library stays on placeholders.

- Each call has 10 seconds, and at most four run at once. HTTP 429 is tried three times, waiting 2 then 4 seconds, or
  as long as the server asks, up to 10 seconds.
- Neither server lets a page read `Retry-After`, because it is not in `Access-Control-Expose-Headers`. In a browser our
  own waits apply.
- HTTP 404 has two meanings: an unknown code, which is an answer, and a list or code system that is not
  there, which is a fault. The code `invalid-code` in the reply marks the first. Without this check, a wiped
  server would make every code look unknown.
- `ValueSet/$validate-code` says no for an inactive medicine, because the national list leaves inactive codes out. It also
  returns `inactive`, so the screen shows both.
- `npm run record-live` saves the real answers to `tests/recorded/live.json`, and the tests replay them.

## National lists come from tx
On 2026-12-27 the owner chose the reference sets and value sets that are openly available under the general licence
at the tx address, including their LOINC content. LOINC.org needs its own client ID and secret, so using it directly
is a later phase. "tx" is read here as `https://tx.ontoserver.csiro.au/fhir`, which works without sign-in.

Checked that day with read-only calls:
- tx holds all seven national value sets in `scripts/saved-items.json`, but not the exclusion set.
- Australian Pronouns 1.0.0 has the same definition on tx and r4, and expands to the same seven entries: three LOINC
  codes (2.83) and four reasons for no answer.
- `https://api.healthterminologies.gov.au/fhir` refuses calls without credentials (HTTP 403), so do not use it.

Saved from tx and compared with the r4 copies on 2026-12-28:
- The codes, names, counts, list versions and SNOMED CT-AU and LOINC releases are the same.
- tx uses version 4.3.0 of the HL7 reasons for no answer, and r4 uses 5.0.0-ballot. The four reasons are the same.
- Two lists have an extra field on tx giving their web address. Some have a different id on each server, so
  find a list by its canonical address, never by its id.

The pronouns list carries this sentence, with no conditions after it: "You may download, display, print and reproduce
any material for your personal, non-commercial use or use within your organisation subject to the following terms and
conditions:". It does not say which material it covers. The rest is under CC BY 4.0, apart from the LOINC and HL7
material it names. The owner's choice above settles its use here. Keep the whole statement with the list.

## Not checked
The published site's real address, Safari, Firefox and a full table build.

## Use by the public site
CSIRO is happy for the public site to use this development server, but may wipe it at any time (owner,
2026-12-25). See `save-and-restore.md`.

## Concepts to exclude
Substance grouper exclusions, confirmed by the owner on 2026-12-25. Its canonical address is
`https://aehrc.csiro.au/fhir/ValueSet/substance-grouper-exclusions`, and it can be read at
`https://r4.ontoserver.csiro.au/fhir/ValueSet/aehrc-substance-grouper-exclusions`. It is on r4 only.

- It is work in progress: 210 concepts in draft version 0.1.1, and it may grow to about 500 by the end of March
  2027. Refresh it, and record its version and date. Never rely on a fixed count.
- It removes broad substance groups from the ancestors of a medicine's active ingredient. For olanzapine that
  leaves 4 of 13.
- Use it only there, by sending a ValueSet with the query in `compose.include` and this set in
  `compose.exclude[].valueSet`.
- Never use it to filter products or ingredients. Magnesium sulfate and magnesium oxide are in it, and both
  are real ingredients.
