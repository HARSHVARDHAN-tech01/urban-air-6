# Code Quality & Architecture

AirWise is engineered as a strictly typed, layered TypeScript monorepo (`shared`, `server`, `client`, plus `api/` Vercel wrapper) with zero escape hatches and automated complexity, size, and architectural boundary checks. See [docs/ARCHITECTURE.md](./ARCHITECTURE.md) for the full layer contract.

## Measured Code Quality Metrics

<!-- EVIDENCE_QUALITY:START -->

Captured via `node scripts/measure-quality.mjs` on `2026-11-27T18:54:15.538Z` across all `src/` files:

| Metric                              | Before Phase 1 (`72` files) |            After Phase 1 (`96` files)             | Enforced Limit |
| :---------------------------------- | :-------------------------: | :-----------------------------------------------: | :------------: |
| Total strict rule violations        |             56              |                         0                         |       0        |
| `complexity` violations             |             20              |                         0                         |     max 10     |
| `max-lines-per-function` violations |             29              |                         0                         |     max 60     |
| `max-lines` violations              |              6              |                         0                         |    max 250     |
| `max-depth` violations              |              1              |                         0                         |     max 3      |
| `max-params` violations             |              0              |                         0                         |     max 4      |
| Largest source file (code lines)    | 409 (shared/src/schemas.ts) | 243 (server/src/services/fallbackData/builder.ts) |     <= 250     |

<!-- EVIDENCE_QUALITY:END -->

## Strictly Enforced Engineering Standards

1. **Strict TypeScript Everywhere**: All packages (`shared/tsconfig.json`, `server/tsconfig.json`, `server/tsconfig.typecheck.json`, `client/tsconfig.json`, root `tsconfig.json`) enforce `"strict": true`, `"noUncheckedIndexedAccess": true`, `"noUnusedLocals": true`, `"noUnusedParameters": true`, `"noImplicitReturns": true`, and `@typescript-eslint/strict-type-checked`.
2. **Zero Suppressions Guarantee**: ESLint (`eslint.config.mjs`) and automated static checks fail if any source file contains `any`, `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, or `eslint-disable`.
3. **Strict Structural & Complexity Caps (`eslint.config.mjs`, errors on `src/` & `api/`)**:
   - `complexity <= 10`
   - `max-lines-per-function <= 60` (`skipBlankLines: true, skipComments: true`)
   - `max-lines <= 250` (`skipBlankLines: true, skipComments: true`)
   - `max-depth <= 3` and `max-params <= 4`
   - `no-console` banned outside dedicated loggers (`server/src/utils/logger.ts`, `client/src/lib/logger.ts`) and build/verification scripts.
4. **Architectural Import Boundaries**:
   - `shared/src/**` cannot import Node built-ins (`node:*`, `fs`, `path`, `http`) or framework packages (`express`, `react`).
   - `server/src/routes/**` cannot import `../clients/*` or `@google/genai` directly; HTTP handlers delegate strictly through `services/`.
   - `client/src/components/**` and `client/src/containers/**` cannot import `../lib/*` directly; UI components delegate side effects cleanly to `hooks/`.
5. **Single-Source Shared Logic**: Localized fallback payloads (`server/src/services/fallbackData/{en,hi,es,ar}.ts`) share a single parametrized generator (`server/src/services/fallbackData/builder.ts`), and `@airwise/shared/schemas` is modularized across `shared/src/schemas/*`.

For live captured verification metrics across lint, types, bundle size, and coverage, see [docs/EVIDENCE.md](./EVIDENCE.md). Architectural rationales are recorded in [docs/DECISIONS.md](./DECISIONS.md).
