# Flattening the AMT into tables

Background for Phases 2 to 4. It comes from the owner's earlier work, checked there against SNOMED CT-AU
release 20261130 on a public Ontoserver. Counts are for that release. The
counts and a sample of the calls were repeated on 2026-12-25 (`terminology-server.md`).

The full tables, fixtures and scripts are not in this public repository, because they contain
SNOMED CT-AU release content. The owner holds them. Scheduled sessions can read a copy at
`/mnt/project-files/amt-handover/`, starting with its `CLAUDE.md`.

## The levels used here

| Level | Plain meaning | Reference set | Members |
|---|---|---|---|
| MP | Medicine name, such as Olanzapine | 929360061000036106 | 2,831 |
| MPUU | Medicine with strength and form, no brand | 929360071000036103 | 8,211 |
| TPUU | Branded medicine with strength and form | 929360031000036100 | 25,797 |
| TP | Brand name | found from the TPUUs (`^ 929360031000036100 . 774158006`) | 14,763 |

There are also pack levels: MPP 929360081000036101, TPP 929360041000036105, CTPP 929360051000036108.
Tell the levels apart by reference set membership, never by position in the hierarchy.

## The tables
Approved by the owner at Gate 2 on 2026-12-29. The exact columns, types and links are in `data/amt/tables.json`.

| Table | Columns | Why |
|---|---|---|
| MP | mp_code, mp_name | The first thing a person searches |
| MPUU | mpuu_code, mpuu_name, dose_form_code | 346 have no dose form |
| MPUU_MP | mpuu_code, mp_code | Own table, because 90 MPUUs have two or three most specific MPs |
| MPUU_INGREDIENT | mpuu_code, ingredient_seq, ingredient_code, quantity and concentration (value and unit code) | One row per ingredient. The same ingredient can appear twice, so the key includes the sequence, which we number ourselves (see Rules) |
| TP | tp_code, tp_name | No MP column, because 444 brands span more than one MP |
| TPUU | tpuu_code, tpuu_name, mpuu_code, tp_code, dose_form_code | Each has exactly one MPUU, which leads to its MP. 676 have no dose form |
| NAMES | code, name | Names for forms, ingredients and units |

Each table that can lose codes between releases (MP, MPUU, TP, TPUU) also needs `current`, `first_release` and
`last_release`. A code that leaves a release is marked not current and is never deleted, so old records still resolve.
These are the first and last releases *loaded here* that held the code, not the code's full history.

## Worked example
Following one brand through the tables, from `data/amt/examples.json`:

| Step | Table | Row |
|---|---|---|
| Branded product | TPUU | 5640011000036104, Suboxone 8/2 sublingual tablet |
| Its brand | TP | 7031000168100, Suboxone 8/2 |
| Its unbranded product | MPUU | 22109011000036100, Buprenorphine 8 mg + naloxone 2 mg sublingual tablet |
| Its medicine name | MPUU_MP, then MP | 425741009, Buprenorphine + naloxone |
| Its strengths | MPUU_INGREDIENT, then NAMES | Buprenorphine 8 mg; Naloxone 2 mg |
| Its form | NAMES | 385084005, Sublingual tablet |

The examples hold olanzapine tablets from two brands, and one brand of buprenorphine + naloxone: 73 rows in all. They
leave out other forms and brands, so never present them as a complete list. Checked on 2026-12-29 against r4:
every row is the same in releases 20261130 and 20261231.

`js/amt-tables.js` checks tables against the design and lists every problem, such as an orphaned row, a code with a
wrong check digit, or a value without a unit. The owner's full tables for 20261130 (75,719 rows) also pass it.

## Use cases to demonstrate
Approved with the tables.

1. **Find by medicine name**, then narrow to a product, then to a brand. Stop at the level that is known.
2. **Start from a brand** and find its medicine name, without reading either from the product name.
3. **Show strength and form from the data**, beside a name that words them differently (0.5 mg and 500 microgram).
4. **A code that leaves a release**: the old record still reads correctly, and a person reviews any replacement.

Left out for now: packs and kits, Schedule 8 flags, and searching by ingredient amount.

## Rules

- Keep every code as text. Spreadsheets and number types silently change long codes.
- The most specific MP is `(Q) MINUS > (Q)`, where `Q` is `> X AND ^ 929360061000036106`.
- `parent` can have more than one value. Keep only the parent that is in the MPUU table.
- Zero is a real strength value. Test for a missing value, not a false one.
- Ingredients come back in no fixed order. Sort by name before showing strengths.
- For the same reason, never use the order received as `ingredient_seq`. Sort each product's rows by ingredient code,
  then quantity, then concentration, and number them from 1. The server returned some of the example products in a
  different order for the two releases, which would look like a change when nothing had changed.
- 597 MPUUs have no ingredient rows. Report this; it is not a failure.
- Do not take the brand, strength or form from a TPUU name. Only 47% follow a regular pattern.
  Use the TP name for the brand, and the MPUU name plus the brand for a display line.
- Queries on packs must also follow `999000011000168107`, or kits return nothing.

## Server behaviour to expect

- Percent-encode the whole `url` parameter. A raw `^` or `|` is refused without an explanation.
- `$expand` pages at 5,000 rows. Check that the rows received equal `expansion.total`.
- `$expand` returns requested properties as extensions, directly or inside group `609096000`. It cannot return
  numeric strengths, so use `CodeSystem/$lookup` for those.
- The public server limits bursts (HTTP 429). Wait as told, pause between calls and keep responses.
- Pin the release in tests (`.../32506021000036107/version/20261130`), and store the release with every load.
- For an inactive code, `ConceptMap/$translate` with a historical association such as REPLACED BY
  (900000000000526001) gives candidates. A person decides.
