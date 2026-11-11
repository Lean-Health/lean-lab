# LeanLab — External Code Review Notes

Package prepared for review. Secrets and build artifacts are excluded from the zip (see packaging notes at the end).

---

## Runtime versions

| Component | Version |
|-----------|---------|
| **Node.js** (dev machine used for packaging) | `v24.13.0` |
| **Next.js** (from `package.json`) | `16.1.6` |
| **React** | `19.2.3` |
| **TypeScript** | `^5` (devDependency) |

There is no `engines` field in `package.json`. Next.js 16 typically expects a recent Node LTS (18+; 20/22 recommended). Use Node 20+ or 22 LTS if the reviewer’s environment differs.

---

## How to run locally

1. Copy env template names into `.env.local` (values not shipped in this package).
2. Install dependencies:
   ```bash
   npm install
   ```
3. Ensure the baseline in `supabase/migrations/` has been applied (`npx supabase db reset` locally, or run migrations against your project). Historical ad-hoc SQL lives under `docs/legacy-sql/` and must not be run.
4. Start the app:
   ```bash
   npm run dev
   ```
5. Open [http://localhost:3000](http://localhost:3000).

Other scripts: `npm run build`, `npm start`, `npm run lint`.

---

## Environment variable names (values not included)

Required / used by application code:

| Name | Used for |
|------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL (`lib/supabase.ts`, pathologist dashboard) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase anon key (client) |
| `OPENAI_API_KEY` | Diagnosis text polish (`app/actions/ai-polish.ts`); gated by `AI_PROVIDER` |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini: scan request + macro refine; gated by `AI_PROVIDER` |
| `AI_PROVIDER` | `none` (default) \| `local` \| `eu`. When `none`, AI actions no-op and UI controls are hidden |

Present in the developer’s local `.env.local` but **not referenced in application source**:

| Name | Notes |
|------|-------|
| `HUGGINGFACE_API_KEY` | Legacy; Hugging Face package removed from dependencies |

---

## Supabase tables referenced in code

| Table | Typical usage |
|-------|----------------|
| `cases` | Core case CRUD, queues, assignment, diagnosis, billing |
| `specimens` | Specimen labels / descriptions under a case |
| `blocks` | Cassette/block creation and deletion (macro) |
| `slides` | Stains, lab status, pathologist extra tests |
| `pathologists` | Active pathologist list (coordinator / diagnosis identity) |
| `doctors` | Fallback when `pathologists` query fails (legacy) |

Schema changes live only in `supabase/migrations/`. Historical ad-hoc SQL is archived under `docs/legacy-sql/` and must not be run.

---

## Supabase storage buckets referenced in code

| Bucket | Usage |
|--------|--------|
| `requests` | Upload of clinical request PDF/images; public URL stored on case (`request_url`) via `supabase.storage.from("requests")` |
| `slides` | Referenced as public object URLs for sample histology images in the diagnosis cockpit (hardcoded demo image paths under `/storage/v1/object/public/slides/...`) |

---

## External APIs / services called

| Service | How / where |
|---------|-------------|
| **Supabase** (Postgres + Storage + JS client) | `@supabase/supabase-js` throughout UI and pages |
| **OpenAI API** | `openai` SDK → `gpt-4o-mini` in `app/actions/ai-polish.ts` (`polishTextAction`), only when `AI_PROVIDER` ≠ `none` |
| **Google Generative Language / Gemini** | `@google/generative-ai` → `gemini-2.5-flash` in `app/actions/scan-request.ts` and `refineMacroDescriptionAction` in `app/actions/ai-polish.ts`, only when `AI_PROVIDER` ≠ `none` |

QR labels are generated locally with `react-qr-code` (no external QR host).

---

## Hardcoded secrets (removed from tree)

Values are **not** printed here. Reviewers: rotate these keys if they were ever committed or shared.

Legacy scratch scripts that held hardcoded Google API key strings have been deleted from the working tree. Prefer env-based keys (`GOOGLE_GENERATIVE_AI_API_KEY`) as used by the Next.js server actions.

### Related non-secret hardcoding

| File | Lines | Note |
|------|-------|------|
| `app/(workflow)/diagnosis/[id]/diagnosis-client.tsx` | ~231–233 | Hardcoded public Supabase Storage URLs for demo slide images (project host visible; not an API/service-role key) |

Key-prefix logging in `app/actions/ai-polish.ts` has been removed.

---

## Packaging notes (what was excluded from `leanhealth-review.zip`)

- All `.env*` files
- `*.pem`, `*.key`
- Former scratch scripts that held hardcoded API keys (deleted in T0)
- `node_modules/`, `.next/`, `.vercel/`, `.turbo/`, `dist/`, `build/`, `coverage/`, `.git/`
- `tsconfig.tsbuildinfo` (build artifact)
- No uploaded clinical documents or data exports were present under `public/` (only static SVG assets)

Included: application source (`app/`, `components/`, `lib/` including SQL), `public/`, config files, `package.json` / `package-lock.json`, `README.md`, this `REVIEW_NOTES.md`.
