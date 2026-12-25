# Where patient data is kept

The owner chose on 2026-12-25: patient data stays in the visitor's browser by default, and a FHIR server
(MELD) is a setting.

| | In the browser (default) | FHIR server (setting) |
|---|---|---|
| Shows | FHIR resources being made and kept, with nothing to set up | A real save to a server and a read back |
| Data | Private to that browser, and can be reset | Visible to anyone with the server address |

## Rules
- Views use one storage interface, with a provider for each place, as they do for terminology.
- Both providers handle FHIR R4 resources, so the ten patients need a FHIR form. Keep the local file as the
  source and convert it, because linking a local system to standards is the lesson.
- The server address is typed in by the presenter and kept in their browser. Never commit one: this
  repository is public and such a server may be open to anyone. Synthetic data only.
- After a save, read the resource back and show its id, version and time. Browser mode says plainly that
  no server was involved.

## Not tested yet
- Saving to any server, from a browser page or otherwise.
- Whether MELD accepts resources that name AU Patient Summary profiles.
- `@aehrc/sdc-template-extract` running in the page. The Smart Forms renderer needs React, so start with a
  plain form.

## Suggestions the owner has not approved
- A setting to show everything, or to focus on one step and refer to the rest. It is separate from storage.
- A "Check against AU Patient Summary" button that sends a resource to `$validate` on
  `https://smile.sparked-fhir.com/aucore/fhir/DEFAULT`. Of four servers compared, only that one held the
  profiles. It is a shared development server, so store nothing there, and the page must work without it.
