# AirWise — Urban Air Quality & Low-Emission Assistant

AirWise combines live air-quality and meteorological telemetry with household-tailored protective routines, indoor filtration calculators, commute exposure modeling, and deterministic offline fallback support.

## Capabilities

- **Live Telemetry & Thermal Inversion Analysis**: Pulls US/EU AQI, PM2.5, PM10, NO2, O3, wind speed, humidity, and temperature from Open-Meteo and detects boundary-layer smog trapping conditions.
- **Personalized Daily Plans & Grounded Chat**: Generates structured morning/afternoon/evening plans, ROI-ranked indoor hacks, sustainable commute swaps, and grounded Q&A via Google Gemini (`gemini-3.8-flash`) with deterministic localized fallback when unconfigured or unreachable.
- **Practical Decision Calculators**: Includes an AHAM room CADR and decay-time calculator, Corsi-Rosenthal DIY bill of materials, 6-mode exertion-adjusted commute dose comparison, 24-hour ventilation window scheduler, before-vs-after PM2.5/CO2e Impact Explainer, and multi-household community pledge organizer.
- **Multilingual & Accessible UI**: Supports English (`en`), Hindi (`hi`), Spanish (`es`), and RTL Arabic (`ar`) with lazy-loaded non-English locale bundles, WCAG 2.1 AA contrast across Light/Dark themes, and accessible data tables paired with every SVG chart.

## Architecture

```mermaid
flowchart LR
  User["Browser Client (React + Vite)"] -->|"/api/locations, /api/air-quality"| API["Express API / Vercel Serverless"]
  User -->|"/api/plan, /api/chat"| API
  API -->|"Validated Inputs + Delimited Context"| Gemini["Google Gemini Interactions API"]
  API -->|"4s Timeout + Retry"| OpenMeteo["Open-Meteo Air Quality, Weather & Geocoding"]
  API -->|"Nominatim"| Reverse["OpenStreetMap Reverse Geocode"]
  API -.->|"Deterministic Localized Fallback"| Fallback["Offline Rule-Based Planner & Chat"]
```

Detailed layer boundaries and request contracts are documented in [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md).

## Quick Start

```bash
npm install
cp .env.example .env   # Optional: configure GEMINI_API_KEY (offline fallback works without it)
npm run dev
```

For a production build and local server run:

```bash
npm run build
npm start
```

## Scripts

| Command                 | Description                                                                                    |
| :---------------------- | :--------------------------------------------------------------------------------------------- |
| `npm run dev`           | Start Express backend and Vite frontend dev servers concurrently                               |
| `npm run build`         | Compile `shared`, `server`, self-contained `api-bundle.cjs`, and `client`                      |
| `npm start`             | Start compiled production Express server (`server/dist/index.js`)                              |
| `npm run lint`          | Run type-aware ESLint (`--max-warnings 0`) across workspaces                                   |
| `npm run format:check`  | Verify Prettier formatting across repository files                                             |
| `npm run typecheck`     | Type-check `shared`, `server`, and `client` (`tsc --noEmit`)                                   |
| `npm run typecheck:api` | Type-check Vercel serverless entry against root `tsconfig.json`                                |
| `npm test`              | Run Vitest unit and integration suites across all workspaces                                   |
| `npm run test:coverage` | Run Vitest suites with V8 coverage enforcement                                                 |
| `npm run test:e2e`      | Run Chromium Playwright end-to-end and WCAG contrast audits                                    |
| `npm run evidence`      | Capture live metrics into `docs/EVIDENCE.md` and `docs/*.md`                                   |
| `npm run verify`        | Run full verification gate (lint, format, types, build, audit, size, tests, clean-clone check) |

## Configuration

Validated at startup/creation in [server/src/config.ts](./server/src/config.ts). Unless `NODE_ENV` is `development` or `test`, runtime defaults to production security behavior.

| Variable                | Default                                                | Description                                                                      |
| :---------------------- | :----------------------------------------------------- | :------------------------------------------------------------------------------- |
| `PORT`                  | `8080`                                                 | HTTP server listen port (`1`–`65535`)                                            |
| `NODE_ENV`              | `development` (production unless `development`/`test`) | Runtime mode controlling error redaction and CORS strictness                     |
| `GEMINI_API_KEY`        | `""`                                                   | Server-only Google Gemini API key; omits live Gemini calls when unset            |
| `GEMINI_MODEL`          | `gemini-3.8-flash`                                     | Gemini model identifier                                                          |
| `HEALTH_TOKEN`          | `""`                                                   | Bearer/`X-Health-Token` secret enabling `GET /health/details` (`404` when unset) |
| `CORS_ORIGIN`           | `localhost:5173,8080,4173` + Vercel hosts              | Comma-separated allowlist (`*` rejected in production)                           |
| `RATE_LIMIT_WINDOW_MS`  | `900000`                                               | Sliding rate-limit window in milliseconds (`15` min)                             |
| `RATE_LIMIT_API_MAX`    | `120`                                                  | General API request cap per IP per window                                        |
| `RATE_LIMIT_AI_MAX`     | `30`                                                   | `/api/plan` and `/api/chat` request cap per IP per window                        |
| `RATE_LIMIT_HEALTH_MAX` | `120`                                                  | `/health` endpoint request cap per IP per window                                 |

## Documentation

- [Architecture & Layer Boundaries](./docs/ARCHITECTURE.md)
- [Engineering & Architectural Decisions](./docs/DECISIONS.md)
- [Code Quality Standards & Metrics](./docs/CODE_QUALITY.md)
- [Testing Strategy & Coverage Pyramid](./docs/TESTING.md)
- [Efficiency & Asset Budgets](./docs/EFFICIENCY.md)
- [Accessibility & WCAG 2.1 AA Compliance](./docs/ACCESSIBILITY.md)
- [Problem Alignment & Traceability](./docs/PROBLEM_ALIGNMENT.md)
- [Verification Evidence Report](./docs/EVIDENCE.md)
- [Lighthouse Audit Summary](./docs/lighthouse-summary.md)
- [axe-core Contrast Audit Summary](./docs/axe-summary.md)
- [3-Minute Demo Script](./docs/DEMO_SCRIPT.md)
- [Security Posture & Threat Model](./SECURITY.md)
- [Contributing Guidelines](./CONTRIBUTING.md)
- [License](./LICENSE)
