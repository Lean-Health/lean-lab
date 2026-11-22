# Data-protection draft

Status: working draft for discussion. This is not a processing agreement, not a DPIA, and not a document a data-protection officer has accepted. A lawyer has to review it before any real patient data.

## What this build processes

The local demonstration stores synthetic cases in a file on the developer machine. The intended pilot stores them on a server inside the laboratory. The roles are secretary, technician, pathologist, resident, coordinator and admin.

Data categories: case number, specimen and stain, report text, gross photographs, request scans, audit events. Patient name and date of birth sit on a separate patient row. Technician and coordinator worklists do not receive them.

## Measures already in this branch

- Sign-in with a role, and a second factor for pathologists, residents and admins.
- Server checks on who may sign, cancel, bill and change settings.
- Append-only audit events. Signed report rows cannot be updated.
- Uploaded request files are no longer written into the public web folder. A file link lasts five minutes, or the person must be signed in.
- AI calls to Google or OpenAI are refused when `REAL_DATA=1`. The demonstration provider stays available only for synthetic data.
- The microphone uses the browser speech engine only when `REAL_DATA` is not set. The audio is not stored. With real records the microphone stays off, and typed text is still queued inside the lab.
- Alerts contain the case number, not a name.
- Error logs store a short message and the screen path.

## Not done, and required before a pilot

- A processing agreement, including the professional-secrecy clause where German law requires it.
- A data-protection impact assessment and a record of processing activities.
- Retention periods per country, and a deletion job.
- A tested encrypted backup and a restore rehearsal.
- An independent security test.
- A contracted EU AI provider, or a model running on the lab server. The synthetic-data key is not that contract.

## Retention to confirm with the pilot

| Data | Starting proposal |
|---|---|
| Signed report | National medical-record period, often measured in decades |
| Audit events | Same period as the report |
| Gross photographs | Shorter, agreed with the lab, then deleted |
| Dictation audio | Not stored in this build |
| Error log | 30 days, no report text |
