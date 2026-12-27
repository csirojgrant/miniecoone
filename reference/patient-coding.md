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
| Ethnicity | None in the AU Patient Summary, and no Australian one by title on the server | Find a standard list, such as the ABS classification of cultural and ethnic groups |
| Variation of sex characteristics | None on these pages or by title on the server | Find a source. Do not work it out from sex at birth |
| Problems | `https://healthterminologies.gov.au/fhir/ValueSet/clinical-condition-1` | 133,967 concepts |
| Medicines | `https://healthterminologies.gov.au/fhir/ValueSet/australian-medication-1` | 173,028 concepts |
| Reason for visit | `https://healthterminologies.gov.au/fhir/ValueSet/reason-for-encounter-1` | 199,048 concepts |

To settle when this is built:
- The patients have no Indigenous status or ethnicity yet. Both need adding, as separate details.
- "Another term" for sex at birth has no direct match in the value set. Do not turn it into "intersex" unasked.
- "Not recorded" must become `unknown` or `not-asked`, which mean different things.
