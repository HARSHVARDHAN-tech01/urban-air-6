# AirWise Verification Evidence Report

> Auto-generated exclusively from live script executions by `scripts/generate-evidence.mjs`.
> Timestamp: `2026-11-27T14:03:14.800Z`

## 1. Repository Footprint & Hygiene
- **Repository object store size** (`git count-objects -v`): **677 KiB** (0.66 MiB — strict limit < 8.00 MiB)
- **Tracked artifacts check**: `node_modules`, `dist`, `coverage`, and `.env` are absent from Git index.
- **Static checks**: `eslint . --max-warnings 0` (0 errors, 0 warnings), `prettier --check .` (clean), strict `tsc --noEmit` with `noUncheckedIndexedAccess` (clean).
- **Production Security Audit**: 0 high or critical vulnerabilities (`npm audit --omit=dev --audit-level=high` exited 0)

## 2. Multi-Tier Test & Coverage Summary
**Total verified automated tests**: **116** (`112` Vitest + `4` Playwright E2E) • Captured `2026-11-27T14:03:14.800Z`

| Workspace / Tier | Passed | Failed | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `@airwise/shared` (Unit) | 59 | 0 | 98.4% | 85.89% | 96.15% | 98.4% |
| `@airwise/server` (Unit + API/Security Integration) | 27 | 0 | 98.8% | 88.6% | 97.82% | 98.8% |
| `@airwise/client` (RTL Components + Hooks + jsdom `axe-core`) | 26 | 0 | 98.56% | 89.27% | 92.3% | 98.56% |
| Playwright E2E + Chromium `axe-core` Contrast (`e2e/airwise.spec.ts`) | 4 | 0 | — | — | — | — |

## 3. Initial Client Asset Budget (`client/dist/index.html`)
**Initial critical-path JS + CSS**: **95.85 KB gzipped** (322.17 KB uncompressed, budget `<= 100.00 KB`) • HTML: `0.46 KB` gzipped • Repo object store: **677 KiB** (0.66 MiB) • Captured `2026-11-27T14:03:14.800Z`

| Initial Critical-Path Asset | Raw (KB) | Gzipped (KB) |
| :--- | :---: | :---: |
| `/assets/index-HHe4siLR.js` | 57.09 | 19.89 |
| `/assets/react-vendor-CI6SGl1L.js` | 217.85 | 67.55 |
| `/assets/index-CzUgdxj0.css` | 47.24 | 8.41 |

**Lighthouse Production Scores**: Performance **100/100** | Accessibility **100/100** | Best Practices **100/100** | SEO **100/100** (FCP 0.9 s, LCP 0.9 s, CLS 0, TBT 20 ms)
