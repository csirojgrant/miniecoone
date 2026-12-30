# Coding patient details

The owner asked on 2026-12-25 for patient details to be coded with SNOMED CT-AU where possible, and for
standard terminology to be used as widely as possible, on the model of the
[AU Patient Summary](https://build.fhir.org/ig/hl7au/au-fhir-ps/en/terminology.html). Where the Australian
guides bind a field to another code system, follow the guide and say so.

Read on 2026-12-25 from the AU Patient Summary terminology page and the
[AU Base sex and gender page](https://hl7.org.au/fhir/sexgender.html). Check the codes against a
terminology server before using them.

| Detail | Value set | Codes |
|---|---|---|
| Sex at birth | `https://healthterminologies.gov.au/fhir/ValueSet/biological-sex-1` | SNOMED CT: male 248153007, female 248152002, intersex 32570691000036108, indeterminate sex 32570681000036106 |
| Gender identity | `https://healthterminologies.gov.au/fhir/ValueSet/gender-identity-response-1` | SNOMED CT: man or male 446151000124109, woman or female 446141000124107, non-binary 33791000087105. A different term is sent as text only |
| Pronouns | `https://healthterminologies.gov.au/fhir/ValueSet/australian-pronouns-1` | LOINC, not SNOMED CT, taken from this value set and not from LOINC.org: she/her LA29519-8, he/him LA29518-0, they/them LA29520-6 |
| No answer | none of its own | HL7 data-absent-reason: `asked-declined`, `asked-unknown`, `not-asked`, `unknown` |
| Indigenous status | `https://healthterminologies.gov.au/fhir/ValueSet/australian-indigenous-status-1` | Required by AU Base. Not SNOMED CT: 1 Aboriginal but not Torres Strait Islander origin, 2 Torres Strait Islander but not Aboriginal origin, 3 both, 4 neither, 9 not stated |
| Ethnicity | No Australian one on tx or r4 | Recorded in words for now. Use the ABS classification of cultural and ethnic groups (ASCCEG) |
| Variation of sex characteristics | None on these pages or by title on the server | Find a source. Do not work it out from sex at birth |
| Problems | `https://healthterminologies.gov.au/fhir/ValueSet/clinical-condition-1` | 133,967 concepts |
| Medicines | `https://healthterminologies.gov.au/fhir/ValueSet/australian-medication-1` | 173,028 concepts |
| Reason for visit | `https://healthterminologies.gov.au/fhir/ValueSet/reason-for-encounter-1` | 199,048 concepts |

## How it is built (2026-12-30)
`data/patients.json` keeps the local answers. `data/patient-coding.json` links each answer to a code, or says why there
is none. The tests compare every code and term with the saved lists in `data/saved/`.

- "Another term" for sex at birth has no code. "Intersex" and "Indeterminate sex" are in the list, but both would say more
  than the record does.
- "Not recorded" is now two answers. `not-asked` means nobody asked. `unknown` means there is no answer on file and
  nothing says why.
- Indigenous status has one code, 9, for every missing answer, so the reason for silence is lost. Its list has no
  HL7 reasons for no answer, unlike gender and pronouns.
- Variation of sex characteristics has no code. A search by title on tx and r4 found no list.
- Indigenous status and ethnicity are separate questions, and neither is worked out from the other or from a name.

## Problems, medicines and visit reasons (2026-12-31)
Each entry in `data/patients.json` holds a SNOMED CT-AU code, or `whyNoCode`. `codeNote` says what a code leaves out or
adds. All were matched by hand on tx, release 20261231, and none has been checked by a clinician. The members used are
saved in `data/saved/*.used.json`, so a refresh reports any that become inactive, are renamed or leave their list.

Rule used: never choose a code that says more than the record. A broader code is allowed, with a note. If neither
fits, there is no code.

| Record | Choice | Why |
|---|---|---|
| Gender-affirming hormone therapy | No code | No such term was found. General hormone therapy procedures are not in Clinical Condition, and its nearby terms describe hormone replacement events or identity |
| Heart failure review | No code | The list has an annual review, a medicine review, and monitoring of congestive heart failure |
| Asthma review, Diabetes review | Asthma monitoring, Diabetic monitoring | The reviews in the list are annual or for medicines |
| Infant health check | Child health check | Broader: any age of child |
| Thyroid blood test results | Discussion about result of investigation | Broader: any test |
| Ventolin 100 microgram inhaler | Salbutamol, no brand | Two Ventolin products fit, with and without a counter |
| Testosterone undecanoate injection | Medicine name only | An ampoule and a vial both fit |
| Fluticasone 50 microgram inhaler | Inhalation, not powder | The directions mention a spacer |
| Ferrous sulfate 325 mg tablet | Modified release tablet | The only tablet of that strength without another ingredient |

## Ethnicity: what was checked on 2026-12-30
- By title, tx and r4 hold ethnicity lists from other countries, but no Australian one.
- SNOMED CT-AU 20261231 has only six concepts at or under "Ethnic group" (372148003), so it cannot code most answers.
- ASCCEG 2025 is the current ABS release, according to web search results. The ABS website and its data service are
  closed until 9am on 4 January 2027 (AEDT), so no code was read from it. Other sites copy the codes, but the publisher's own
  list should be the source.
- Before adding it, check its licence, how it records more than one group, and its codes for no answer.
