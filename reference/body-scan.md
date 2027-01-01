# Body scan view

Asked for by the owner on 2027-01-01. One patient's conditions and symptoms are shown on a sexless outline of the body, as a
heat map or as numbered circles, and can be stepped forward and back by date of onset. An overlay of all patients comes later.

## Decided by the owner (2027-01-01)
- Use SNOMED CT's own location data, so the approach scales. Do not place conditions one by one.
- Made-up dates are fine, held in FHIR structures that follow the AU Patient Summary.
- A resolved condition fades. It does not disappear.
- The panel beside the figure is only for entries with no SNOMED CT location. An entry with several locations shows at each.
- Build it after the present work, near the end.

## Who supplies what
| Part | Source |
|---|---|
| Which body structure a condition affects | SNOMED CT: Finding site (363698007) |
| Which wider structure that belongs to | SNOMED CT: the is-a hierarchy |
| Where a structure sits on the drawing | Our own saved table. SNOMED CT holds no coordinates |

The table places body structures, never conditions, so a new condition needs no new row. "Deterministic" means the
same record, table version and SNOMED CT release always give the same picture. Nothing is guessed at run time.

## Checked on 2027-01-01 (r4, release 20261231)
- 90,691 of the 130,671 clinical findings have a finding site. 15,738 have two or more finding site values.
- The 43 draft structures below cover 86,395 of those with a site (95%). The first of the 4,296 left over are chromosome
  disorders. The rest were not reviewed.
- Patients' 21 coded conditions: 17 have a site. Anxiety, depression, iron deficiency anaemia and pregnancy have none.

| Condition | Finding site | Place on the figure |
|---|---|---|
| Headache | Head | Head |
| Migraine | Vascular structure of head | Head |
| Epilepsy | Brain | Brain |
| Alzheimer disease | Cerebrum | Brain |
| URTI | Upper respiratory tract | Upper respiratory tract |
| Asthma | Airway | Respiratory system |
| COPD | Tracheobronchial tree | Lower respiratory tract |
| Hypothyroidism | Thyroid | Thyroid |
| Diabetes: type 1, type 2, gestational | Endocrine system | Endocrine system, not the pancreas |
| Atrial fibrillation | Atrium, and cardiac conducting system | Heart, counted once |
| Heart failure | Heart | Heart |
| Hypertension | Systemic circulatory system | Systemic circulation |
| Chronic kidney disease stage 3 | Kidney | Kidney |
| Low back pain | Lumbar region of back | Back |
| Osteoarthritis of knee | Knee joint | Knee |
| Fracture of neck of femur | Neck of femur | Hip |
| Osteoporosis, osteopenia | Bone | Bone |
| Eczema | Skin | Skin |

Diabetes is a good teaching point: many people expect the pancreas, but the code says only "endocrine system".
Show what the code says, and explain it.

## Draft table
Each row has a SNOMED CT code, a kind, and a position on the drawing. Kinds:
- **Local:** a mark at one place.
- **Area:** shading over a stretch of the body, with its number inside it.
- **Body-wide:** light shading over the whole extent. Its number sits outside the outline with a line to it, so that it is not
  read as one organ.

| Kind | Structures |
|---|---|
| Local | Head 69536005, brain 12738006, eye region 371398005, ear 117590005, nose and nasopharynx 400112001, mouth region 123851003, neck 45048000, thyroid 69748006, lung 39607008, heart 80891009, breast 76752008, liver 10200004, stomach 69695003, pancreas 15776009, kidney 64033007, shoulder 16982005, hand 85562004, hip 29836001, knee 72696002, foot 56459004 |
| Area | Upper respiratory tract 58675001, lower respiratory tract 82094008, respiratory system 20139000, thorax 51185008, abdomen 818983003, pelvis 12921003, back 77568009, upper limb 53120007, lower limb 61685007, digestive system 86762007, urinary system 122489005, female genital system 699879001, male genital system 699882006 |
| Body-wide | Endocrine system 113331007, cardiovascular system 113257007, systemic circulation 51840005, nervous system 25087005, musculoskeletal system 26107004, bone 272673000, skin 39937001, integumentary system 48075008, haematological system 414387006, immune system 116003000 |

## Rules
For each finding site of a condition:
1. Find the table's structures that are the site itself or above it in the hierarchy.
2. Drop any that is above another one found. Thyroid wins over neck and endocrine system.
3. If a local or area structure is left, drop the body-wide ones. Neck of femur gives hip, not bone.
4. Show every one still left. If none is, list the entry in the panel as "location not on the figure".

Then:
- Two sites that lead to one place count once there. A condition at two places counts at each, and the total of conditions is
  shown separately so the numbers are not added up wrongly.
- No finding site, or no code: list it in the panel, with the reason.
- Knee and hip codes here do not give a side. Light both sides, count once, and say "side not recorded".
- The figure faces forward, so label the back as "back".

## Playback
- Each step is a date on which something started or ended. Forward adds or fades; back reverses it exactly.
- Heat and counts use conditions current on that date. Past ones stay as a faint mark, outside the count.
- FHIR dates may be only a year or a month. Treat those as the start of that period, and show them as recorded.
- An entry with no onset date is listed as "date not recorded" and appears only in the "everything" position. Never invent one at run time.
- No autoplay when the reader prefers reduced motion. Everything works from the keyboard, and a plain list gives the same facts.

## Data
- `data/patients.json` stays the source and is converted to FHIR, as in `/reference/patient-data-storage.md`. The view reads
  the FHIR Conditions.
- Use `onsetDateTime` and `abatementDateTime`. Both are must-support in the
  [AU PS Condition](https://build.fhir.org/ig/hl7au/au-fhir-ps/en/StructureDefinition-au-ps-condition.html) profile (1.2.0 draft
  build). With an abatement, `clinicalStatus` must be inactive, resolved or remission. `category` and `code` are required.
- Do not fill `bodySite` from the finding site. It would look as if a clinician had recorded it.
- Add one patient with about 20 years of history: asthma, URTI, then type 2 diabetes and hypothyroidism. Add a few
  symptoms, such as headache, to existing patients. All need a clinician's check.

## Saved files and licences
- Save only the sites and hierarchy links that the patients' codes need, plus the table. The live approach asks the server the same
  questions, and both use the same saved positions.
- Draw the outline ourselves. Images found online have mixed licences, and some need share-alike.

## Later: all patients
Keep one function that turns a list of conditions and a date into counts per place. The overlay can then count patients per place
with the same table.
