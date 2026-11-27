# AirWise — Urban Air Quality & Low-Emission Assistant

**AirWise** is a GenAI-powered web application that helps households and communities navigate severe winter smog and urban air pollution with personalized, budget-aware routines, indoor air quality hacks, sustainable alternatives, and transparent impact estimates.

---

## Architecture

```mermaid
flowchart TD
  User["User Browser (React + Vite + Tailwind)"] -->|"Search City / GPS / Profile / Chat"| API["Express API Server (/api/*, /health)"]
  User -->|"Saved Profile, Last Plan, Theme"| LocalStore["Browser localStorage"]
  API -->|"City Autocomplete"| GeoAPI["Open-Meteo Geocoding API"]
  API -->|"GPS Reverse Lookup"| Nominatim["Nominatim Reverse Geocode"]
  API -->|"Live AQI, PM2.5, PM10, NO2, O3 & Weather"| AQWeather["Open-Meteo Air Quality & Forecast APIs"]
  API -->|"Structured JSON Plan & Grounded Chat"| Gemini["Google Gemini API (gemini-3.8-flash)"]
  API -->|"Schema Validation + Retry + Fallback"| Shared["Shared Types, Zod Schemas, AQI & Impact Engine"]
```

---

## Tech Stack

- **Frontend (`/client`)**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide icons
- **Backend (`/server`)**: Node.js, Express, TypeScript, `helmet`, `compression`, `cors`, `express-rate-limit`, bounded in-memory TTL caching (`TtlCache`)
- **Shared (`/shared`)**: Shared TypeScript interfaces, Zod schemas, US EPA AQI breakpoints, deterministic Before-vs-After impact formulas, English/Hindi translations, and demo scenarios
- **GenAI**: Google Gemini API via official `@google/genai` SDK (`gemini-3.8-flash` Interactions API; note: `gemini-3.8-flash` replaces legacy/deprecated `gemini-2.5-flash` and can be overridden via `GEMINI_MODEL`)
- **Live Telemetry**: Open-Meteo Air Quality API (`us_aqi`, `european_aqi`, `pm2_5`, `pm10`, `nitrogen_dioxide`, `ozone`, 24h hourly curve) + Open-Meteo Forecast Weather API (`temperature_2m`, `relative_humidity_2m`, `wind_speed_10m`) + Open-Meteo Geocoding API (free, no API key required)

---

## How the AI Is Used

1. **System Role & Domain Grounding**: Gemini acts as an empathetic, practical urban air-quality advisor attuned to winter smog dynamics (morning/evening temperature inversions, calm wind trapping PM2.5, crop-residue/biomass plumes, and roadside traffic exposure) while supporting cities worldwide.
2. **Strict Telemetry Grounding**: Live AQI, pollutant concentrations, weather readings, and the computed cleanest 3-hour daytime window are injected into the prompt. The model is explicitly instructed never to invent missing numbers and to acknowledge when fallback data is shown.
3. **Structured JSON Output & Prioritization**: `POST /api/plan` passes `GEMINI_PLAN_JSON_SCHEMA` to Gemini's Interactions API (`response_format: { type: 'text', mime_type: 'application/json', schema }`). Every recommendation carries `{ title, action, why_it_matters, estimated_impact, cost_level, effort_level, impact_tier, impact_action_key }`, and the backend validates with Zod (`parseAndValidatePlanJson`), sanitizes strings, retries once with validation feedback if malformed, and ranks recommendations by impact relative to effort.
4. **Medical & Scientific Guardrails**: Prompts prohibit medical diagnoses or prescriptions, enforce a visible doctor-consultation disclaimer for sensitive groups (asthma, heart/lung conditions, children, elderly), and require honest caveats (e.g., noting that potted plants do not meaningfully filter severe PM2.5 compared with sealing and mechanical/DIY filtration).
5. **Resilient Fallback**: If `GEMINI_API_KEY` is omitted or the API is temporarily unreachable, `buildFallbackPlan` generates a deterministic, bilingual, AQI- and profile-tailored plan so the app remains fully functional.
6. **Contextual Follow-Up Chat**: `POST /api/chat` keeps conversations grounded in live telemetry, user profile, and generated plan summary, supporting stateful turn chaining via `previous_interaction_id` with automatic stateless history fallback.

---

## Project Structure

```text
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── index.html           # Semantic HTML + FOUC-safe color-scheme bootstrap
│   └── src/
│       ├── components/      # AqiHero, LocationSearch, DemoScenarios, ProfileForm, PlanSection, TipCard, ImpactSection, ChatSection, Header
│       ├── lib/             # API client, localStorage state persistence, theme toggle helpers
│       └── styles/          # Tailwind CSS v4 + light-dark() adaptive tokens & WCAG AA contrast
├── server/                  # Express API + Gemini & Open-Meteo integrations
│   ├── src/
│   │   ├── middleware/      # Rate limiters & Zod/HTTP error handler
│   │   ├── routes/          # /health, /api/locations, /api/air-quality, /api/plan, /api/chat
│   │   └── services/        # openMeteo.ts, prompts.ts, gemini.ts, fallbackPlan.ts
│   └── tests/               # Vitest unit & route tests (AQI, impact math, caching, CORS, JSON validation)
├── client/tests/            # React Testing Library + axe-core WCAG 2.1 AA UI tests
├── .github/workflows/ci.yml # CI pipeline (build, typecheck, server + client tests)
├── shared/                  # Shared TS types, Zod schemas, AQI scale, impact engine, i18n, scenarios
├── Dockerfile               # Multi-stage Cloud Run production container
├── .env.example             # Environment variable template
└── package.json             # Monorepo workspaces & scripts
```

---

## Environment Variables

Copy `.env.example` to `.env`:

| Variable               | Required    | Default                                       | Description                                                                  |
| ---------------------- | ----------- | --------------------------------------------- | ---------------------------------------------------------------------------- |
| `PORT`                 | No          | `8080`                                        | HTTP port for Express server                                                 |
| `NODE_ENV`             | No          | `development`                                 | `development`, `production`, or `test`                                       |
| `GEMINI_API_KEY`       | Recommended | `""`                                          | Server-side Google Gemini API key (never exposed to browser)                 |
| `GEMINI_MODEL`         | No          | `gemini-3.8-flash`                            | Gemini model ID (uses current Flash replacing deprecated `gemini-2.5-flash`) |
| `CORS_ORIGIN`          | No          | `http://localhost:5173,http://localhost:8080` | Comma-separated allowed origins                                              |
| `RATE_LIMIT_WINDOW_MS` | No          | `900000`                                      | Rate limit window in ms (15 minutes)                                         |
| `RATE_LIMIT_API_MAX`   | No          | `120`                                         | Max requests per window for `/api/*`                                         |
| `RATE_LIMIT_AI_MAX`    | No          | `30`                                          | Max requests per window for `/api/plan` and `/api/chat`                      |

---

## Local Setup & Run Commands

1. **Install dependencies**:

   ```bash
   npm install
   ```

2. **Configure environment**:

   ```bash
   cp .env.example .env
   # Add your GEMINI_API_KEY to .env (optional: app also runs in smart fallback mode without a key)
   ```

3. **Run in development mode** (starts Express backend on `:8080` and Vite client on `:5173`):

   ```bash
   npm run dev
   ```

4. **Typecheck, test, and build**:

   ```bash
   npm run typecheck
   npm test
   npm run build
   ```

5. **Run production build locally**:
   ```bash
   npm start
   # Visit http://localhost:8080 and http://localhost:8080/health
   ```

---

## Deploy to Google Cloud Run

1. **Authenticate & set project**:

   ```bash
   gcloud auth login
   gcloud config set project YOUR_GCP_PROJECT_ID
   gcloud services enable run.googleapis.com cloudbuild.googleapis.com secretmanager.googleapis.com
   ```

2. **Store your Gemini API key securely in Secret Manager** (recommended):

   ```bash
   printf '%s' "YOUR_GEMINI_API_KEY" | gcloud secrets create gemini-api-key --data-file=-
   ```

3. **Build and deploy directly from source**:

   ```bash
   gcloud run deploy airwise \
     --source . \
     --region asia-south1 \
     --allow-unauthenticated \
     --port 8080 \
     --set-env-vars "NODE_ENV=production,GEMINI_MODEL=gemini-3.8-flash" \
     --set-secrets "GEMINI_API_KEY=gemini-api-key:latest"
   ```

4. **Verify deployment**:
   Open the printed Cloud Run service URL and check `GET /health`.

---

## 3 Sample Demo Scenarios (Built-in Quick Launch)

1. **Delhi — Family with an Asthmatic Child**: Severe winter smog, 10 km car commute, drafty apartment without purifier, low budget. Highlights shifting school/play routines out of morning inversion, window gap sealing, N95 fit, and car-to-metro emissions savings.
2. **Lucknow — Elderly Couple in an Apartment**: High winter haze, heart/lung sensitivity, 2 km morning walk, sealed AC apartment with HEPA purifier. Highlights moving early-morning walks to the warmest afternoon dispersion window and optimizing existing HEPA placement.
3. **Pune — College Student on a Two-Wheeler**: Moderate-to-unhealthy roadside dust/NO₂ exposure, 12 km two-wheeler commute, dust allergies, zero-cost budget. Focuses on zero-cost route optimization, wet mopping, avoiding open burning, and bus/metro swaps.
