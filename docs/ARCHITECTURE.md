# AirWise Architecture & Layer Boundaries

AirWise is organized into three pure TypeScript workspaces (`shared`, `server`, `client`) plus a lightweight Vercel Serverless wrapper (`api/index.ts`) and build/verification automation (`scripts/`).

## 1. Layer Dependency Graph

```
+-------------------------------------------------------------------+
|                           /shared (Pure)                           |
|  Domain calculators & types (no Node built-ins, Express, React)   |
|  - aqi.ts, advisory.ts, cadr.ts, commute.ts, community.ts          |
|  - impact.ts + impactAssumptions.ts, inversion.ts, schedule.ts     |
|  - simulation.ts, scenarios.ts, defaultAirQuality.ts               |
|  - schemas/* (Zod schemas + sanitizePlainText exported via          |
|    `@airwise/shared/schemas` to isolate Zod from browser bundle)   |
|  - i18n/* (en, hi, es, ar + RTL direction metadata)                |
+-----------------------------+-------------------------------------+
                              |
          +-------------------+-------------------+
          v                                       v
+-------------------------+             +---------------------------+
|         /server         |             |          /client          |
| Express API & AI engine |             | React 19 + Tailwind CSS   |
|                         |             |                           |
| routes/ (HTTP & Zod)    |             | containers/ (Layout glue) |
|   -> services/ (Logic,  |             | components/ (Presentational|
|      caching, fallbacks)|             |   & SVG + table twins)    |
|   -> clients/ (External |             |   -> hooks/ (State/async) |
|      Gemini & OpenMeteo)|             |   -> lib/ (API/storage)   |
+-------------------------+             +---------------------------+
```

## 2. Clean-Clone Source Aliasing (`shared` -> `server` & `client`)

In development, unit tests, and typechecking (`npm run typecheck`, `npm test`), `server/` and `client/` resolve `@airwise/shared` and `@airwise/shared/schemas` directly from `shared/src/*` rather than requiring a pre-built `shared/dist/`:

- Typecheck: `server/tsconfig.typecheck.json` and `client/tsconfig.json` define `paths` pointing `@airwise/shared` -> `../shared/src/index.ts` and `@airwise/shared/schemas` -> `../shared/src/schemas.ts`.
- Vitest: `server/vitest.config.ts` and `client/vitest.config.ts` configure `resolve.alias` to point at `shared/src/*`.
- Production build & Vercel bundle: `npm run build` compiles `shared/dist/` (`prebuild` in `client/package.json` also builds `shared`), `scripts/build-api.mjs` bundles the API + server + shared dependencies into `server/dist/api-bundle.cjs`, and Vite bundles `client/dist/`.

## 3. Enforced Automated Boundaries (`eslint.config.mjs`)

1. **`shared/src/**`**: Forbidden from importing `node:*`, `fs`, `path`, `http`, `https`, `express`, `react`, or `react-dom`.
2. **`server/src/routes/**`**: Forbidden from importing `../clients/*` or `@google/genai` directly; HTTP handlers validate input via Zod and delegate exclusively to `services/`.
3. **`client/src/components/**` and `client/src/containers/**`**: Forbidden from importing `../lib/*` directly; UI layers interact only with `@airwise/shared` and `hooks/`.
4. **Raw Console Logging**: Disallowed (`no-console`) outside `server/src/utils/logger.ts`, `client/src/lib/logger.ts`, and `scripts/**/*.mjs`.
5. **Structural Complexity Limits (`error`)**: `complexity <= 10`, `max-lines-per-function <= 60`, `max-lines <= 250` (excluding blank lines & comments), `max-depth <= 3`, `max-params <= 4`, zero `any`, zero `@ts-*` suppressions, zero `eslint-disable`.
