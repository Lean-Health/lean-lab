# Cursor tasks, batch 1 (foundations)

How to use: put `ARCHITECTURE.md` in `docs/` and add a rule in `.cursor/rules` saying "Always follow docs/ARCHITECTURE.md". Run one task at a time in agent mode, on its own git branch. After each task, send Claude the diff summary and any errors before starting the next.

Order matters: T2 and T3 must be done before T4, otherwise locking down the database breaks the app.

---

## T0. Containment and hygiene (today)

```
Read docs/ARCHITECTURE.md sections 7 and 8. Then:
1. Delete the root scratch scripts that held hardcoded Google keys and the models-list API route under app/api. If any of them were ever committed, report the commit hashes (do not print key values).
2. In app/actions/ai-polish.ts remove all console.log statements that mention keys or request content.
3. Add an env flag AI_PROVIDER with default "none". When AI_PROVIDER is "none", polishTextAction, refineMacroDescriptionAction and the scan-request action must return immediately without calling any external API, and the UI buttons for these features must be hidden.
4. Replace the external QR host in components/workflow/NewCaseSheet.tsx with local QR generation using the already installed react-qr-code package, rendered into the print window. No case data may leave the browser for label printing.
5. Remove unused dependencies: Hugging Face inference client, dotenv (if unused), file-saver and docx (if unused). Run the build.
Acceptance: npm run build passes; ripgrep finds no external-QR host string, no deleted models-route path, and no hardcoded API key assignments in source; with AI_PROVIDER unset no request goes to openai.com or googleapis.com (verify in the browser network tab).
```

---

## T1. Migrations baseline and CI

```
Read docs/ARCHITECTURE.md sections 3 and 10. Then:
1. Initialise the Supabase CLI in the repo (supabase/ folder). Create a baseline migration that reproduces the current schema exactly (tables cases, specimens, blocks, slides, pathologists, doctors with current columns, constraints and policies).
2. Move all lib/supabase-*.sql files to docs/legacy-sql/ and add a README there saying they are historical and must not be run.
3. Add scripts: "typecheck": "tsc --noEmit", "test": "vitest run". Install vitest.
4. Add a GitHub Actions workflow that runs install, lint, typecheck, test and build on every push and pull request.
5. Generate TypeScript types from the database (supabase gen types) into core/db/database.types.ts and fix any type errors this reveals in lib/types.ts (types must match the real schema; remove fields that do not exist in the DB).
Acceptance: `supabase db reset` on a local stack produces the current schema; the CI workflow passes on the branch.
```

---

## T2. Authentication and staff roles

```
Read docs/ARCHITECTURE.md section 6. Then:
1. Install @supabase/ssr. Create server and browser Supabase clients in core/db/ following the official Next.js App Router pattern (cookies-based session).
2. Migration: create table staff (id uuid primary key references auth.users(id), lab_id uuid, display_name text not null, role text not null check (role in ('secretary','technician','pathologist','coordinator','admin')), is_active boolean default true, created_at timestamptz default now()). Create table labs with the columns in section 4 and insert one default lab.
3. Create a SQL function current_staff_role() returning the role of auth.uid() from staff (security definer, stable).
4. Add a /login page (email + password). Enable TOTP MFA enrolment for pathologist and admin roles.
5. Add middleware that redirects unauthenticated users to /login for every route except /login.
6. Replace the localStorage pathologist identity (currentPathologistName) everywhere with the logged-in staff member. The "select pathologist" gate in /diagnosis is removed.
7. Migrate cases.assigned_pathologist (text) to a new column assigned_pathologist_id uuid references staff(id). Keep the old column for now, but stop writing to it.
8. Add a seed script for local/staging that creates one user per role with synthetic names.
Acceptance: without login every route redirects to /login; a technician cannot open /diagnosis; the pathologist dashboard shows cases assigned to the logged-in user.
```

---

## T3. Domain core: lifecycle, events, atomic case numbers, server-side writes

```
Read docs/ARCHITECTURE.md sections 3, 4 and 5. Then:
1. Create core/domain/case-lifecycle.ts with the statuses and the allowed-transition table from section 5 as the single source of truth, plus unit tests (Vitest) covering every allowed and every forbidden transition.
2. Migration: create table case_events as in section 4. Revoke update and delete on it from all roles and add a trigger that raises an exception on update or delete.
3. Migration: create function next_case_id(p_lab uuid) that returns '<prefix>-<year>-<5-digit counter>' using a per-lab, per-year counter row locked with SELECT ... FOR UPDATE. Use it as the only way to create case IDs. Remove the client-side generateCaseId logic in NewCaseSheet.tsx and NewCaseModal.tsx, and fix app/seed/page.tsx to use the same function.
4. Migration: create function transition_case(p_case text, p_to text, p_reason text) (security definer) that checks the allowed transition and the caller's role, updates cases.status and inserts a case_events row in one transaction.
5. Create server actions in core/services/cases.ts for: createCase, finishMacro, finishLab, requestAdditionalWork, signOut, cancelCase. They must call the database functions above. Replace every direct status update in the UI (search for .update({ status) with these actions.
6. Merge "finalized" into "reported". Move "archived" and "billed" to a new column billing_status ('not_ready','ready','exported','billed'), default 'not_ready', set to 'ready' on sign-out. Update the billing page accordingly.
7. Keep one new-case component: remove whichever of NewCaseSheet.tsx and NewCaseModal.tsx is not used, after checking imports.
Acceptance: unit tests pass; creating two cases from two browser tabs at the same moment gives two different IDs; a forbidden transition (e.g. registered to reported) is rejected by the database even if called directly; every status change appears in case_events with actor and time.
```

---

## T4. Lock down the database and storage

```
Read docs/ARCHITECTURE.md sections 6 and 7. Only start after T2 and T3 are merged. Then:
1. Migration: enable RLS on every table in the public schema. Drop all existing "Public Access" policies. Create policies per role using current_staff_role() and lab_id, following the permissions table in section 6. Nothing is granted to the anon role.
2. Make buckets requests and slides private. Create a private bucket case-files and a table attachments (section 4). Serve files only through server-generated signed URLs valid for 5 minutes. Migrate request_url usage to attachments.
3. Remove the hardcoded public storage URLs in app/(workflow)/diagnosis/[id]/diagnosis-client.tsx (demo slide images); use a local placeholder image instead.
4. Write e2e tests (Playwright) proving: an anonymous request to the Supabase REST endpoint for cases returns nothing; a technician cannot read patients; a secretary cannot sign out a report.
Acceptance: the e2e tests pass; the app works end to end for each role with the seeded users.
```

---

## T5. Patient identity split and immutable reports

```
Read docs/ARCHITECTURE.md sections 4, 5 and 7. Then:
1. Migration: create table patients (section 4) and table senders. Move patient_name and dob from cases into patients (one patient row per existing case for now), set cases.patient_id, then drop the two columns from cases. Restrict patients with RLS per section 6.
2. Update all screens: queues and workspaces show the case number first; patient name and date of birth are fetched only where the role allows it (acceptance, pathologist cockpit, label printing).
3. Migration: create table reports (section 4). Sign-out creates a report row with status 'signed', signed_by = current user, signed_at = now(), content_hash = sha256 of the report content. Add a trigger that forbids any update of a signed report.
4. In the pathologist cockpit: after sign-out all report fields become read-only. Add an "Addendum" action that creates a new report version of kind 'addendum', which must be signed separately. The PDF shows all versions in order.
Acceptance: after sign-out no field can be changed (UI and direct DB update both fail); an addendum appears as version 2 with its own signer and time; queue screens no longer load patient names for technicians.
```

---

## Next batch (after these are merged)

T6 orders table and lab order queue, T7 grossing photos (scan → photo → case), T8 German module (next-intl, senders with BSNR/LANR, payer type, billing codes, German report template), T9 secretary typing queue, T10 on-premise packaging (Docker Compose, backup and restore scripts, restore test), T11 golden-path and edge-case e2e suite.
