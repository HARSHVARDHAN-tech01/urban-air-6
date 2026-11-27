# AirWise — Urban Air Quality & Low-Emission Assistant

**AirWise** is a GenAI-powered urban air-quality and low-emission assistant helping families and communities navigate severe winter smog through live telemetry, thermal inversion detection, hourly exposure schedules, indoor CADR sizing, commute dose comparisons, community clean-air pledges, and transparent impact estimates across 4 languages (`EN`, `हिं`, `ES`, `العربية` RTL).

---

## Judging Criteria & Evidence Hub

| Evaluation Criterion  | Evidence Document                                                                            | Key Controls & Highlights                                                                                                                                                                                                                                        |
| :-------------------- | :------------------------------------------------------------------------------------------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Code Quality**      | [CODE_QUALITY.md](./CODE_QUALITY.md), [docs/DECISIONS.md](./docs/DECISIONS.md)               | Layered `@airwise/shared`, `@airwise/server`, `@airwise/client`; strict TS (`noUncheckedIndexedAccess`); ESLint layer boundaries (`0` warnings); `0` `any`/`@ts-ignore`/`eslint-disable`; Prettier + Husky pre-commit                                            |
| **Security**          | [SECURITY.md](./SECURITY.md)                                                                 | Helmet CSP without `'unsafe-inline'`, `style-src-attr 'none'`, exact CORS allowlist rejecting wildcards in production, `store: false` stateless Gemini privacy, `<<<UNTRUSTED_DATA>>>` prompt delimiting, `.strict()` Zod, rate limits, `0` prod vulnerabilities |
| **Efficiency**        | [EFFICIENCY.md](./EFFICIENCY.md), [docs/lighthouse-summary.md](./docs/lighthouse-summary.md) | Subpath `@airwise/shared/schemas` excludes Zod from client; lazy non-English locales & UI sections; initial critical-path JS+CSS <= 100 KB gzipped; TTL+LRU server caching; 100 Lighthouse Performance                                                           |
| **Testing**           | [TESTING.md](./TESTING.md), [docs/EVIDENCE.md](./docs/EVIDENCE.md)                           | 5-tier testing pyramid (Unit, Express API integration, RTL components & hooks, `axe-core` WCAG 2.1 AA, Playwright Chrome E2E) with >= 85% coverage thresholds enforced across all 3 workspaces                                                                   |
| **Accessibility**     | [ACCESSIBILITY.md](./ACCESSIBILITY.md), [docs/axe-summary.md](./docs/axe-summary.md)         | Non-color AQI tiers + symbols, semantic HTML table twins on every SVG chart, `role="alert"` severe smog banners, full Arabic RTL mirroring, WCAG 2.5.3 label-in-name, 0 Chromium `color-contrast` violations, 100 Lighthouse Accessibility                       |
| **Problem Alignment** | [PROBLEM_ALIGNMENT.md](./PROBLEM_ALIGNMENT.md), [DEMO_SCRIPT.md](./DEMO_SCRIPT.md)           | Direct challenge traceability matrix covering inversion detection, hourly schedule, CADR calculator & Corsi-Rosenthal BOM, commute inhaled-dose math, RWA pledges, demo simulator, impact chart, and grounded Q&A                                                |

---

## Architecture

```mermaid
flowchart TD
  User["User Browser (React 19 + Vite + Tailwind 4)"] -->|"Search City / GPS / Profile / Chat"| API["Express API (/api/*, /health)"]
  User -->|"Profile, Saved Plan, Pledges, Theme"| LocalStore["Browser localStorage"]
  API -->|"City Autocomplete (60m TTL)"| GeoAPI["Open-Meteo Geocoding API"]
  API -->|"GPS Reverse Geocode (24h TTL)"| Nominatim["Nominatim OpenStreetMap"]
  API -->|"Live AQI + Weather + 24h Hourly (10m TTL)"| AQWeather["Open-Meteo AQ & Forecast APIs"]
  API -->|"Stateless JSON Plan & Chat (store: false)"| Gemini["Google Gemini Interactions API (gemini-3.8-flash)"]
  Shared["@airwise/shared (Pure Domain Logic) + /schemas (Server Zod)"] --> API
  Shared -->|"Main Entry Only (Zero Zod)"| User
```

---

## Tech Stack

- **Frontend (`/client`)**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons (`EN`, `हिं`, `ES`, `العربية` RTL)
- **Backend (`/server`)**: Node.js, Express, TypeScript, Helmet strict CSP, exact CORS, `compression`, two-tier `express-rate-limit`, `TtlCache` LRU+TTL store, structured JSON logger
- **Shared (`/shared`)**: Pure isomorphic EPA AQI math, thermal inversion detector, hourly scheduler, CADR & decay calculator, 6-mode commute exposure model, community pledge aggregator, impact engine, modular i18n, and `@airwise/shared/schemas`
- **GenAI**: Official `@google/genai` SDK using Interactions API (`gemini-3.8-flash`, verified configurable via `GEMINI_MODEL`)
- **Live Telemetry**: Open-Meteo Air Quality, Weather Forecast, & Geocoding APIs (free, no key) + Nominatim reverse geocoding

---

## How the AI Is Used

1. **Domain-Grounded System Prompts**: Gemini acts as an empathetic air-quality advisor attuned to winter smog thermal inversions, calm wind stagnation, biomass smoke plumes, and roadside particulate hotspots across global cities.
2. **Strict Telemetry Grounding & Delimiting**: Current AQI, PM2.5, PM10, NO₂, O₃, wind speed, hourly dispersion windows, and household profile are injected while untrusted strings (city names, user chat turns, plan summaries) are wrapped in `<<<UNTRUSTED_DATA>>>` blocks (`server/src/services/prompts.ts`).
3. **Schema-Constrained JSON + Retry**: `POST /api/plan` passes `GEMINI_PLAN_JSON_SCHEMA` to Gemini (`store: false`). Outputs are parsed and sanitized by Zod (`parseAndValidatePlanJson`), automatically retried once on validation error, and ranked by impact-to-effort ROI.
4. **Visible Source Truthfulness & Resilient Fallback**: Every plan and chat reply displays a visible **`Generated by Gemini`** or **`Offline fallback`** badge, and `GET /health` exposes `geminiConfigured`, `lastModelCallStatus`, `lastModelCallAt`, and `modelVerified`. If `GEMINI_API_KEY` is absent or unavailable, deterministic localized plans and replies keep every workflow functional across all 4 languages.
5. **Medical Guardrails & Stateless Chat Privacy**: Prompts forbid medical diagnosis or prescriptions, enforce non-clinical disclaimers, and pass `store: false` with bounded 6-turn history on `POST /api/chat`.

---

## Known Limitations

- **Client Calculations Are Transparent Estimates**: Impact Score, inhaled PM2.5 µg doses, commute emissions, and DIY Corsi-Rosenthal costs rely on deterministic baseline formulas disclosed explicitly alongside each UI tool and chart; they are planning estimates rather than calibrated clinical dosimetry.
- **Public Upstream Dependencies**: Live city telemetry relies on Open-Meteo and Nominatim public APIs (mitigated with bounded 4s `AbortController` timeouts, `150ms` retries, TTL caching, and built-in scenario telemetry fallbacks).
- **Gemini Key Optionality**: In unauthenticated previews (`GEMINI_API_KEY=""`), `/health` accurately reports `geminiConfigured: false` and AI endpoints serve deterministic multilingual fallback plans clearly labeled `"Offline fallback"`.

---

## Project Structure

```text
├── api/                     # Vercel serverless Express entrypoint (api/index.ts)
├── client/                  # React 19 + Vite + Tailwind CSS v4 frontend
├── server/                  # Layered Express backend (routes -> services -> clients)
├── shared/                  # Pure domain math, modular 4-lang i18n, & /schemas Zod export
├── e2e/                     # Playwright Chromium E2E + light/dark WCAG contrast suite
├── scripts/                 # Automated verification gate (verify.mjs) & evidence generator
├── docs/                    # ADRs, Lighthouse report/summary, axe summary, & EVIDENCE.md
├── Dockerfile               # Multi-stage npm ci Cloud Run / Render container
├── vercel.json              # Root monorepo Vercel build, outputDirectory, & API rewrites
└── package.json             # npm workspaces root scripts
```

---

## Local Setup & Verification Commands

```bash
npm install
cp .env.example .env         # Optional: add GEMINI_API_KEY
npm run dev                  # Client (:5173) + Express API (:8080)
```

Full automated verification gate:

```bash
npm run verify               # Lint, Prettier, Typecheck, Build, <=100 KB bundle check, >=85% coverage, Audit, <8 MB Git check
npm run test:e2e             # Playwright Chromium E2E + live WCAG 2.1 AA contrast checks
npm run evidence             # Regenerates docs/EVIDENCE.md and updates metrics inside docs/
```

---

## Deployment

### Option A — Deploy to Vercel (`vercel.json` + `/api/index.ts`)

> **Important**: Leave **Root Directory** **empty** (repository root) in your Vercel Project Settings. Do **not** set it to `client` — a `client` root directory skips workspace installation and `/api/index.ts`.

1. **Vercel Build & Output Settings** (configured in [vercel.json](./vercel.json)):
   - **Root Directory**: Empty (repository root)
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build --workspace=shared && npm run build:api && npm run build --workspace=client` (compiles `@airwise/shared`, bundles `server/src/vercel.ts` + `@airwise/shared` + server deps into self-contained `server/dist/api-bundle.cjs` with `esbuild`, then compiles `@airwise/client`)
   - **Output Directory**: `client/dist`
   - **Region & Function Config**: `"regions": ["bom1"]`, `"maxDuration": 10`, `"includeFiles": "server/dist/api-bundle.cjs"` for [api/index.ts](./api/index.ts), with rewrites routing `/api/*` and `/health` to `/api` and all frontend paths to `/index.html`
2. **Environment Variables** in Vercel Project Settings (read strictly from `process.env`):
   - `GEMINI_API_KEY` — optional Google Gemini API key (server-side only; when omitted, `/api/plan` and `/api/chat` serve deterministic localized fallbacks labeled `"Offline fallback"`)
   - `GEMINI_MODEL` — optional model override (defaults to `gemini-3.8-flash`)
   - `CORS_ORIGIN` — optional comma-separated allowed origins for custom domains (`VERCEL_URL`, `VERCEL_BRANCH_URL`, and `VERCEL_PROJECT_PRODUCTION_URL` are automatically trusted)
   - `RATE_LIMIT_WINDOW_MS`, `RATE_LIMIT_API_MAX`, `RATE_LIMIT_AI_MAX` — optional rate-limit overrides (defaults in [.env.example](./.env.example))
3. Push `main` to GitHub and redeploy.

#### Vercel Troubleshooting (`500` on city search)

- Check **`GET https://<your-app>.vercel.app/health`**: it should return `HTTP 200` JSON (`{ "status": "ok", ... }`). If `/health` returns HTML or a plain `500`, open **Vercel → Logs / Functions → `api/index.ts`** and confirm **Root Directory** is **empty** and the build executed `npm run build:api`.
- Verify upstream connectivity (`geocoding-api.open-meteo.com`): transient upstream HTTP/timeout/network failures return structured JSON `HTTP 502` (`UPSTREAM_ERROR`) and trigger the client **Retry** prompt cleanly rather than `500`.

### Option B — Deploy to Google Cloud Run / Render (`Dockerfile`)

```bash
gcloud auth login
gcloud config set project YOUR_GCP_PROJECT_ID
gcloud services enable run.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com
printf '%s' "YOUR_GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=-

gcloud run deploy airwise \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 8080 \
  --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-3.8-flash,CORS_ORIGIN=https://your-service-url.run.app" \
  --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
```

---

## 3 Sample Scenarios

1. **New Delhi — Family with an Asthmatic Child**: Severe winter smog (`AQI 292`), 10 km car commute, drafty apartment, no HEPA purifier. Focuses on afternoon dispersion shift, gap sealing, N95 fit, and Emergency Advisory alert.
2. **Lucknow — Elderly Couple in an Apartment**: High winter haze (`AQI 215`), heart/lung sensitivity, 2 km morning walk, sealed AC + purifier. Shifts walk to clean midday hours and tunes purifier CADR positioning.
3. **Pune — College Student on a Two-Wheeler**: Moderate/unhealthy roadside PM2.5/NO₂ (`AQI 144`), 12 km ride, dust allergies, zero-cost budget. Focuses on wet mopping, avoiding open burning, and bus/metro commute savings.
