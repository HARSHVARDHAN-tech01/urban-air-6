# AirWise Verification Evidence Report

> Auto-generated exclusively from live script executions by `scripts/generate-evidence.mjs`.
> Timestamp: `2026-11-28T08:22:49.111Z`

## 1. Repository Footprint & Hygiene
- **Repository object store size** (`git count-objects -v`): **2472 KiB** (2.41 MiB — strict limit < 8.00 MiB)
- **Tracked artifacts check**: `node_modules`, `dist`, `coverage`, and `.env` are absent from Git index.
- **Static checks**: `eslint . --max-warnings 0` (0 errors, 0 warnings), `prettier --check .` (clean), strict `tsc --noEmit` with `noUncheckedIndexedAccess` (clean).
- **Production Security Audit**: 0 moderate, high, or critical vulnerabilities (`npm audit --audit-level=moderate` exited 0)

## 2. Multi-Tier Test & Coverage Summary
**Total verified automated tests**: **149** (`144` Vitest + `5` Playwright E2E) • Captured `2026-11-28T08:22:49.111Z`

| Workspace / Tier | Passed | Failed | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `@airwise/shared` (Unit) | 64 | 0 | 99.16% | 94.57% | 96.22% | 99.38% |
| `@airwise/server` (Unit + API/Security Integration) | 45 | 0 | 98.12% | 92.53% | 99.32% | 98.5% |
| `@airwise/client` (RTL Components + Hooks + jsdom `axe-core`) | 35 | 0 | 98.1% | 93.24% | 98.45% | 98.68% |
| Playwright E2E + Chromium `axe-core` Contrast (`e2e/*.spec.ts`) | 5 | 0 | — | — | — | — |

## 3. Initial Client Asset Budget (`client/dist/index.html`)
**Initial critical-path JS + CSS**: **98.67 KB gzipped** (333.39 KB uncompressed, budget `<= 100.00 KB`) • HTML: `0.46 KB` gzipped • Repo object store: **2472 KiB** (2.41 MiB) • Captured `2026-11-28T08:22:49.111Z`

| Initial Critical-Path Asset | Raw (KB) | Gzipped (KB) |
| :--- | :---: | :---: |
| `/assets/index-BSHg7C3H.js` | 67.03 | 22.60 |
| `/assets/react-vendor-CI6SGl1L.js` | 217.85 | 67.55 |
| `/assets/index-Br3IRmYv.css` | 48.51 | 8.53 |

**Lighthouse Production Scores**: Performance **97/100** | Accessibility **100/100** | Best Practices **100/100** | SEO **100/100** (FCP 1.0 s, LCP 1.0 s, CLS 0, TBT 200 ms)
