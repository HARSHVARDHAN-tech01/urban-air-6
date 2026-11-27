# Testing Strategy & Multi-Tier Coverage

AirWise enforces a five-tier verification pyramid across shared domain logic, server services/APIs, React UI components/hooks, WCAG accessibility audits, and real-browser end-to-end flows. All Vitest workspaces enforce `>= 85%` coverage thresholds across statements, branches, functions, and lines (`@vitest/coverage-v8`).

## Test Pyramid Tiers

1. **Tier 1 — Domain & Utility Unit Tests** (`shared/tests/*.test.ts`, `server/tests/cacheAndSecurity.test.ts`, `server/tests/services.test.ts`):
   - EPA AQI breakpoints & PM2.5 conversion, thermal inversion risk heuristic, hourly exposure & ventilation scheduler, CADR & decay math, commute inhaled PM2.5 dose comparison, community pledges aggregation, impact metrics, Zod `.strict()` schemas, sanitization, LRU+TTL cache expiry/eviction, Open-Meteo 5xx retries, and Gemini retry/fallback across all 4 locales.
2. **Tier 2 — Express Server Integration & Security Tests** (`server/tests/integration.test.ts`):
   - In-process middleware invocation testing Helmet CSP (`script-src 'self'`, `frame-ancestors 'none'`), `Permissions-Policy`, `Referrer-Policy`, exact CORS allowlist & suffix-spoof rejection (`403`), oversized `256kb` payload rejection (`413`), strict Zod query/body `400`s, prompt-injection sanitization, upstream `502` error formatting, and repository static checks (`0` `any`/`@ts-ignore`/`eslint-disable`).
3. **Tier 3 — Client Component, Hook & Storage Unit Tests** (`client/tests/componentsCore.test.tsx`, `client/tests/componentsFeatures.test.tsx`, `client/tests/hooks.test.tsx`, `client/tests/libAndApp.test.tsx`):
   - 300ms autocomplete debouncing, keyboard navigation, profile toggles, cost filters, reactive CADR math, IME-safe chat Enter handling, geolocation states, corrupted `localStorage` recovery, theme persistence, and Arabic RTL layout switching.
4. **Tier 4 — Component & Page Accessibility Audits (`axe-core`)**:
   - Executed via `axe-core` inside jsdom on every UI component and full `<App />`, plus live headless Chromium `axe-core` including real computed `color-contrast` across Light and Dark modes (`e2e/airwise.spec.ts`).
5. **Tier 5 — End-to-End Browser Flow (`Playwright + Chrome`)** (`e2e/airwise.spec.ts`):
   - Verifies live production Express static serving + HTTP headers + `/health`, city search autocomplete, severe smog Emergency Advisory toggle, interactive CADR & chat flows, dark mode, and Arabic RTL reload persistence.

## Live Captured Results

<!-- EVIDENCE_TESTING:START -->

**Total verified automated tests**: **122** (`118` Vitest + `4` Playwright E2E) • Captured `2026-11-27T17:09:08.911Z`

| Workspace / Tier                                                      | Passed | Failed | Statements | Branches | Functions | Lines  |
| :-------------------------------------------------------------------- | :----: | :----: | :--------: | :------: | :-------: | :----: |
| `@airwise/shared` (Unit)                                              |   59   |   0    |   98.4%    |  85.89%  |  96.15%   | 98.4%  |
| `@airwise/server` (Unit + API/Security Integration)                   |   32   |   0    |   96.85%   |  87.25%  |  97.95%   | 96.85% |
| `@airwise/client` (RTL Components + Hooks + jsdom `axe-core`)         |   27   |   0    |   97.7%    |  88.97%  |  92.59%   | 97.7%  |
| Playwright E2E + Chromium `axe-core` Contrast (`e2e/airwise.spec.ts`) |   4    |   0    |     —      |    —     |     —     |   —    |

<!-- EVIDENCE_TESTING:END -->

See full machine-captured evidence in [docs/EVIDENCE.md](./docs/EVIDENCE.md).
