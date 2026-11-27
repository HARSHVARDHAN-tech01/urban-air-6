# AirWise Verification Evidence Report

> Auto-generated exclusively from live script executions by `scripts/generate-evidence.mjs`.
> Timestamp: `2026-11-27T18:52:34.988Z`

## 1. Repository Footprint & Hygiene
- **Repository object store size** (`git count-objects -v`): **1428 KiB** (1.39 MiB — strict limit < 8.00 MiB)
- **Tracked artifacts check**: `node_modules`, `dist`, `coverage`, and `.env` are absent from Git index.
- **Static checks**: `eslint . --max-warnings 0` (0 errors, 0 warnings), `prettier --check .` (clean), strict `tsc --noEmit` with `noUncheckedIndexedAccess` (clean).
- **Production Security Audit**: 0 moderate, high, or critical vulnerabilities (`npm audit --omit=dev --audit-level=moderate` exited 0)

## 2. Multi-Tier Test & Coverage Summary
**Total verified automated tests**: **146** (`141` Vitest + `5` Playwright E2E) • Captured `2026-11-27T18:52:34.988Z`

| Workspace / Tier | Passed | Failed | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `@airwise/shared` (Unit) | 64 | 0 | 99.79% | 94.38% | 97.72% | 99.79% |
| `@airwise/server` (Unit + API/Security Integration) | 42 | 0 | 99.21% | 92.92% | 100% | 99.21% |
| `@airwise/client` (RTL Components + Hooks + jsdom `axe-core`) | 35 | 0 | 99.76% | 96.34% | 97.88% | 99.76% |
| Playwright E2E + Chromium `axe-core` Contrast (`e2e/airwise.spec.ts`) | 5 | 0 | — | — | — | — |

## 3. Initial Client Asset Budget (`client/dist/index.html`)
**Initial critical-path JS + CSS**: **98.41 KB gzipped** (332.34 KB uncompressed, budget `<= 100.00 KB`) • HTML: `0.47 KB` gzipped • Repo object store: **1428 KiB** (1.39 MiB) • Captured `2026-11-27T18:52:34.988Z`

| Initial Critical-Path Asset | Raw (KB) | Gzipped (KB) |
| :--- | :---: | :---: |
| `/assets/index-COSOuDfO.js` | 65.99 | 22.33 |
| `/assets/react-vendor-CI6SGl1L.js` | 217.85 | 67.55 |
| `/assets/index-Br3IRmYv.css` | 48.51 | 8.53 |

**Lighthouse Production Scores**: Performance **100/100** | Accessibility **100/100** | Best Practices **100/100** | SEO **100/100** (FCP 0.9 s, LCP 0.9 s, CLS 0, TBT 20 ms)
