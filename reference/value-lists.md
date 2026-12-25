# Reference Set, ValueSet and local items

The owner's teaching point for Phase 3: where the list behind a field comes from, and what to do
when the national release does not hold everything a clinic needs.

## Two starting points

| | Reference Set | ValueSet with local items |
|---|---|---|
| Content | Every entry is in SNOMED CT | Mostly SNOMED CT, AMT or LOINC, plus local entries that no release holds |
| Suits | A field with deliberately limited scope | A field that must also cover local practice |
| Upkeep | Follows the release | Someone must also own the local codes |

## Three ways to add local items

| Way | How | Safeguards |
|---|---|---|
| 1. Author it in FHIR | Give local items their own CodeSystem. A ValueSet includes both systems, and a server expands it | Strongest: codes can be validated, versions are recorded, and other systems can use it |
| 2. Extend the response | Take the `$expand` JSON and add local rows to `expansion.contains` | Fewer: nothing checks the additions, and they must be added again after every refresh |
| 3. Transform, then extend | Reduce the JSON to the fields the screen needs, then add local rows | Fewest: simplest for the front end, but no longer a FHIR resource |

All three can feed the same screen if the key fields line up:

| Field | Rule |
|---|---|
| `system` | Always present. A local item uses the local system's address, never SNOMED CT's |
| `code` | Text, and unique within its system |
| `display` | The words shown |
| `inactive` | Kept if given, so an inactive entry is still flagged |
| `version` | Recorded for the entry or for the whole list |

`system` plus `code` identifies an entry. Without `system`, a local code can be mistaken for a national one.
The mock provider's search returns only `code` and `display` today, so it needs `system` before this work starts.
