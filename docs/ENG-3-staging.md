# Staging and errors

## What this branch does

A screen that throws sends the error message and the path to `/api/errors`. The line is appended to `data/error-log.ndjson`, which git ignores. The log is not a patient record. Do not put a name, a date of birth or report text in the message.

## Cloud document

Vercel uses `NEXT_PUBLIC_DATA_STORE=document` and `DATA_BACKEND=postgres`. The browser still talks to this app. The app keeps the workflow in `app_document` and the photos in `app_files` on the existing Supabase project. Those two tables are closed to the public API. The older `cases` table is left in place for the deployment that is already live. `SUPABASE_DB_URL` and `LOCAL_SESSION_SECRET` live in Vercel only.

## What is not set up

There is no second Supabase project, no Vercel staging environment, and no Sentry organisation on this branch. Creating them needs the team's accounts. When those exist:

1. A Supabase project used only with synthetic data.
2. A separate Vercel environment named staging. Production now carries the document-store variables above. `REAL_DATA` stays unset.
3. An error service whose DSN is an environment variable, never written into the repository.

Pull-request previews already come from the existing GitHub workflow for lint, types, tests and build. They are not a staging database.
