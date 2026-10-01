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
3. Ensure Supabase schema/migrations in `lib/supabase-*.sql` have been applied to your project (there is **no** `supabase/` CLI folder in this repo; SQL lives under `lib/`).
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
| `OPENAI_API_KEY` | Diagnosis text polish (`app/actions/ai-polish.ts`) |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Gemini: scan request + macro refine |
| `GEMINI_API_KEY` | Optional alias for Gemini in `app/api/test-models/route.ts` (falls back to `GOOGLE_GENERATIVE_AI_API_KEY`) |

Present in the developer’s local `.env.local` but **not referenced in application source** (dependency only / unused):

| Name | Notes |
|------|-------|
| `HUGGINGFACE_API_KEY` | `@huggingface/inference` is in `package.json` but not used in app code |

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

Schema / ad-hoc migration SQL files are under `lib/` (e.g. `lib/supabase-schema.sql`, `lib/supabase-migration-*.sql`, `lib/supabase-rls-policies.sql`). **No `supabase/migrations` directory exists** in this repository.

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
| **OpenAI API** | `openai` SDK → `gpt-4o-mini` in `app/actions/ai-polish.ts` (`polishTextAction`) |
| **Google Generative Language / Gemini** | `@google/generative-ai` → `gemini-2.5-flash` in `app/actions/scan-request.ts` and `refineMacroDescriptionAction` in `app/actions/ai-polish.ts`; models list via `https://generativelanguage.googleapis.com/v1beta/models` in `app/api/test-models/route.ts` |
| **QR Server** | `https://api.qrserver.com/v1/create-qr-code/` for printable accession labels (`components/workflow/NewCaseSheet.tsx`) |

Not called from application source (declared only): Hugging Face Inference API (`@huggingface/inference`).

---

## Hardcoded secrets found in source (excluded from zip)

Values are **not** printed here. Reviewers: rotate these keys if they were ever committed or shared.

| File | Line | Kind |
|------|------|------|
| `list-models.js` | 1 | Hardcoded Google API key string assigned to `API_KEY` |
| `test-google.js` | 4 | Hardcoded Google API key string assigned to `API_KEY` |

These two scripts were **omitted from the review zip**. Prefer env-based keys (`GOOGLE_GENERATIVE_AI_API_KEY`) as used by the Next.js server actions.

### Related non-secret hardcoding (included in zip)

| File | Lines | Note |
|------|-------|------|
| `app/(workflow)/diagnosis/[id]/diagnosis-client.tsx` | ~231–233 | Hardcoded public Supabase Storage URLs for demo slide images (project host visible; not an API/service-role key) |

`app/actions/ai-polish.ts` logs a truncated prefix of `OPENAI_API_KEY` when present (operational smell; not a committed secret).

---

## Packaging notes (what was excluded from `leanhealth-review.zip`)

- All `.env*` files
- `*.pem`, `*.key`
- Scripts holding hardcoded API keys: `list-models.js`, `test-google.js`
- `node_modules/`, `.next/`, `.vercel/`, `.turbo/`, `dist/`, `build/`, `coverage/`, `.git/`
- `tsconfig.tsbuildinfo` (build artifact)
- No uploaded clinical documents or data exports were present under `public/` (only static SVG assets)

Included: application source (`app/`, `components/`, `lib/` including SQL), `public/`, config files, `package.json` / `package-lock.json`, `README.md`, this `REVIEW_NOTES.md`.
