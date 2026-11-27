# Efficiency, Performance & Resource Budgets

AirWise minimizes client bundle weight, upstream API latency, and token consumption while preserving offline resilience.

## Optimization Architecture

1. **Strict Initial Bundle Split (`<= 100 KB` gzipped)**:
   - Exposed validation schemas via subpath `@airwise/shared/schemas` (`shared/package.json`) so Zod never bundles into the browser.
   - Separated initial English copy (`EN_TRANSLATIONS`) from lazily loaded non-English locales (`loadTranslations('hi' | 'es' | 'ar')` in `shared/src/i18n/index.ts`).
   - Code-split secondary/below-the-fold sections (`DemoScenarios`, `EmergencyAdvisory`, `ProfileForm`, `PlanSection`, `HourlySchedule`, `IndoorAirCenter`, `CommuteComparison`, `CommunityHub`, `ImpactSection`, `ChatSection`) using `React.lazy` with fixed-height mobile skeletons to keep `CLS = 0`.
2. **Bounded Server TTL + LRU Caching** (`server/src/utils/ttlCache.ts`):
   - Geocoding queries cached `60 min` (max `200` entries), reverse geocoding `24 h`, Open-Meteo AQ + weather telemetry `10 min` (`150` entries), and personalized AI plans `5 min` keyed cleanly by coordinates, EPA AQI band, simulation flag, and household profile (`120` entries).
3. **Bounded Upstream Timeouts & Retries** (`server/src/clients/openMeteoClient.ts`):
   - Parallel Open-Meteo Air Quality + Weather fetches (`Promise.all`) guarded by `AbortController` `8s` timeouts and bounded 2-attempt exponential backoff on transient 5xx responses.
   - Client autocomplete uses `300 ms` debouncing plus request cancellation (`AbortController`) to prevent redundant requests while typing.
4. **Express Compression & Static Asset Caching** (`server/src/app.ts`):
   - `compression` middleware for API/HTML responses and `max-age=31536000, immutable` on hashed `/assets/*` while keeping `index.html` `no-cache`.

## Live Captured Efficiency Telemetry

<!-- EVIDENCE_EFFICIENCY:START -->

**Initial critical-path JS + CSS**: **95.85 KB gzipped** (322.17 KB uncompressed, budget `<= 100.00 KB`) • HTML: `0.46 KB` gzipped • Repo object store: **677 KiB** (0.66 MiB) • Captured `2026-11-27T14:03:14.800Z`

| Initial Critical-Path Asset        | Raw (KB) | Gzipped (KB) |
| :--------------------------------- | :------: | :----------: |
| `/assets/index-HHe4siLR.js`        |  57.09   |    19.89     |
| `/assets/react-vendor-CI6SGl1L.js` |  217.85  |    67.55     |
| `/assets/index-CzUgdxj0.css`       |  47.24   |     8.41     |

**Lighthouse Production Scores**: Performance **100/100** | Accessibility **100/100** | Best Practices **100/100** | SEO **100/100** (FCP 0.9 s, LCP 0.9 s, CLS 0, TBT 20 ms)
<!-- EVIDENCE_EFFICIENCY:END -->

See [docs/lighthouse-summary.md](./docs/lighthouse-summary.md) and [docs/EVIDENCE.md](./docs/EVIDENCE.md) for raw measurements.
