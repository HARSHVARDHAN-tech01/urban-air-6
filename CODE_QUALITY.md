# Code Quality & Architecture

AirWise is engineered as a strictly typed, layered TypeScript monorepo (`shared`, `server`, `client`) with zero escape hatches and automated architectural boundary checks.

## Monorepo Layer Architecture

```
+-------------------------------------------------------------------+
|                           /shared (Pure)                           |
|  - Isomorphic domain math: AQI, Inversion, Schedule, CADR,        |
|    Commute Dose, Community Pledges, Impact Explainer, Advisory     |
|  - Lazy-loaded i18n bundles (en, hi, es, ar + RTL metadata)        |
|  - Subpath `@airwise/shared/schemas` isolates Zod from browser     |
+------------------------------+------------------------------------+
                               |
          +--------------------+--------------------+
          v                                         v
+------------------------+             +----------------------------+
|         /server        |             |           /client          |
| routes/ (HTTP validate)|             | components/ (Presentational|
|   -> services/ (logic) |             |   -> hooks/ (state/effects)|
|   -> clients/ (fetch & |             |   -> lib/ (API/storage)    |
|      Gemini SDK only)  |             |                            |
+------------------------+             +----------------------------+
```

## Strictly Enforced Engineering Standards

1. **Strict TypeScript Everywhere**: All three packages (`shared/tsconfig.json`, `server/tsconfig.json`, `client/tsconfig.json`) enforce `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, and `"noImplicitReturns": true`.
2. **Zero Suppressions Guarantee**: Both ESLint (`eslint.config.mjs`) and automated test invariants (`server/tests/integration.test.ts`) fail if any source file contains `: any`, `as any`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, or `eslint-disable`.
3. **ESLint Architectural Boundaries (`--max-warnings 0`)**:
   - `shared/src/**` cannot import Node built-ins (`node:*`, `fs`, `path`, `http`) or framework packages (`express`, `react`).
   - `server/src/routes/**` cannot import `../clients/*` or `@google/genai` directly; HTTP handlers delegate strictly through `services/`.
   - `client/src/components/**` cannot import `../lib/*` directly; UI components delegate side effects cleanly to `hooks/`.
4. **Automated Pre-Commit & CI Parity**: `.prettierrc`, `.editorconfig`, Husky `.husky/pre-commit` (`lint-staged`), and `.github/workflows/ci.yml` verify formatting, linting, typing, builds, coverage, and E2E before every commit or merge.
5. **Modular Maintainability**: Localized fallback plans (`server/src/services/fallbackData/{en,hi,es,ar}.ts`), modular translations (`shared/src/i18n/{en,hi,es,ar}.ts`), custom React hooks (`useAirQuality`, `useLocationSearch`, `usePlan`, `useChat`, `useLocale`, `useTheme`, `useSimulation`), and isolated domain calculators stay single-responsibility and testable in isolation.

For live captured verification metrics across lint, types, bundle size, and coverage, see [docs/EVIDENCE.md](./docs/EVIDENCE.md). Architectural rationales are recorded in [docs/DECISIONS.md](./docs/DECISIONS.md).
