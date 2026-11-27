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
   - Parallel Open-Meteo Air Quality + Weather fetches (`Promise.all`) guarded by `AbortController` `4s` timeouts and bounded 2-attempt `150ms` backoff on transient failures.
   - Client autocomplete uses `300 ms` debouncing plus request cancellation (`AbortController`) to prevent redundant requests while typing.
4. **Express Compression & Static Asset Caching** (`server/src/app.ts`):
   - `compression` middleware for API/HTML responses and `max-age=31536000, immutable` on hashed `/assets/*` while keeping `index.html` `no-cache`.

## Live Captured Efficiency Telemetry

<!-- EVIDENCE_EFFICIENCY:START -->

**Initial critical-path JS + CSS**: **98.41 KB gzipped** (332.34 KB uncompressed, budget `<= 100.00 KB`) • HTML: `0.47 KB` gzipped • Repo object store: **1428 KiB** (1.39 MiB) • Captured `2026-11-27T18:52:34.988Z`

| Initial Critical-Path Asset        | Raw (KB) | Gzipped (KB) |
| :--------------------------------- | :------: | :----------: |
| `/assets/index-COSOuDfO.js`        |  65.99   |    22.33     |
| `/assets/react-vendor-CI6SGl1L.js` |  217.85  |    67.55     |
| `/assets/index-Br3IRmYv.css`       |  48.51   |     8.53     |

**Lighthouse Production Scores**: Performance **100/100** | Accessibility **100/100** | Best Practices **100/100** | SEO **100/100** (FCP 0.9 s, LCP 0.9 s, CLS 0, TBT 20 ms)
<!-- EVIDENCE_EFFICIENCY:END -->

See [docs/lighthouse-summary.md](./docs/lighthouse-summary.md) and [docs/EVIDENCE.md](./docs/EVIDENCE.md) for raw measurements.
