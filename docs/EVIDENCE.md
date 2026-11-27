# AirWise Verification Evidence Report

> Auto-generated exclusively from live script executions by `scripts/generate-evidence.mjs`.
> Timestamp: `2026-11-27T17:09:08.911Z`

## 1. Repository Footprint & Hygiene
- **Repository object store size** (`git count-objects -v`): **1245 KiB** (1.22 MiB — strict limit < 8.00 MiB)
- **Tracked artifacts check**: `node_modules`, `dist`, `coverage`, and `.env` are absent from Git index.
- **Static checks**: `eslint . --max-warnings 0` (0 errors, 0 warnings), `prettier --check .` (clean), strict `tsc --noEmit` with `noUncheckedIndexedAccess` (clean).
- **Production Security Audit**: 0 high or critical vulnerabilities (`npm audit --omit=dev --audit-level=high` exited 0)

## 2. Multi-Tier Test & Coverage Summary
**Total verified automated tests**: **122** (`118` Vitest + `4` Playwright E2E) • Captured `2026-11-27T17:09:08.911Z`

| Workspace / Tier | Passed | Failed | Statements | Branches | Functions | Lines |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| `@airwise/shared` (Unit) | 59 | 0 | 98.4% | 85.89% | 96.15% | 98.4% |
| `@airwise/server` (Unit + API/Security Integration) | 32 | 0 | 96.85% | 87.25% | 97.95% | 96.85% |
| `@airwise/client` (RTL Components + Hooks + jsdom `axe-core`) | 27 | 0 | 97.7% | 88.97% | 92.59% | 97.7% |
| Playwright E2E + Chromium `axe-core` Contrast (`e2e/airwise.spec.ts`) | 4 | 0 | — | — | — | — |

## 3. Initial Client Asset Budget (`client/dist/index.html`)
**Initial critical-path JS + CSS**: **96.54 KB gzipped** (325.31 KB uncompressed, budget `<= 100.00 KB`) • HTML: `0.46 KB` gzipped • Repo object store: **1245 KiB** (1.22 MiB) • Captured `2026-11-27T17:09:08.911Z`

| Initial Critical-Path Asset | Raw (KB) | Gzipped (KB) |
| :--- | :---: | :---: |
| `/assets/index-CnQnhQkG.js` | 58.96 | 20.46 |
| `/assets/react-vendor-CI6SGl1L.js` | 217.85 | 67.55 |
| `/assets/index-Br3IRmYv.css` | 48.51 | 8.53 |

**Lighthouse Production Scores**: Performance **100/100** | Accessibility **100/100** | Best Practices **100/100** | SEO **100/100** (FCP 0.9 s, LCP 0.9 s, CLS 0, TBT 20 ms)
