# Architectural Decision Records (ADRs)

## ADR-001: Stateless Gemini Interactions (`store: false`) Instead of Server-Side Conversation Storage

- **Context**: Follow-up air quality questions contain sensitive household health sensitivities (e.g. asthma, elderly members) alongside user location.
- **Decision**: Pass `store: false` on both structured plan and chat Interactions API calls, sending a sanitized, bounded 6-turn history context delimited with `<<<UNTRUSTED_DATA>>>`.
- **Trade-off**: Slightly larger per-chat request payloads vs. eliminating server-side PII/health retention and cross-session interaction ID tampering (`previousInteractionId` removed from client API).

## ADR-002: Subpath `@airwise/shared/schemas` to Isolate Zod from the Browser Bundle

- **Context**: The client initially imported from `@airwise/shared`, pulling `zod` (~14 KB gzipped) into the browser critical path even though form/request validation happens on the server and API boundaries.
- **Decision**: Expose `@airwise/shared/schemas` as a dedicated subpath export in `shared/package.json` imported exclusively by `/server` and tests.
- **Result**: Cut ~14 KB gzipped out of the initial client bundle with zero loss of server runtime validation strictness.

## ADR-003: Asynchronous Non-English Locale Loading & Below-the-Fold Code Splitting

- **Context**: Supporting 4 languages (`en`, `hi`, `es`, `ar` RTL) and 6 rich interactive tools inside one eager bundle exceeded a 100 KB gzipped initial load budget.
- **Decision**: Keep `EN_TRANSLATIONS` synchronous on initial paint while loading `hi`, `es`, and `ar` asynchronously via `loadTranslations(locale)`, and code-split interactive below-the-fold sections (`DemoScenarios`, `ProfileForm`, `PlanSection`, `HourlySchedule`, `IndoorAirCenter`, `CommuteComparison`, `CommunityHub`, `ImpactSection`, `ChatSection`) using `React.lazy` with fixed-height skeleton placeholders matching mobile geometry (`CLS = 0`).
- **Result**: Initial critical-path JS + CSS stays under 100 KB gzipped while achieving `0` Cumulative Layout Shift in Chrome Lighthouse.

## ADR-004: Dual-Layer Testing — In-Process Express App Invocation + Real Chrome Playwright E2E

- **Context**: Strict sandboxed evaluators often block loopback TCP port binding (`connect EACCES 127.0.0.1`), which causes naive `supertest` loopback servers to fail CI/automated evaluation.
- **Decision**: Dispatch Express API integration tests in-process (`invokeApp`) exercising real Helmet CSP, CORS, rate limiting, `express.json`, Zod validation, and routes without opening sockets, and run full real-TCP Chromium E2E + computed `color-contrast` accessibility audits via Playwright (`e2e/airwise.spec.ts`).

## ADR-005: Strict CSP (`script-src 'self'`, `style-src-attr 'none'`) Without Inline Scripts or Styles

- **Context**: Dynamic inline styles (`style={{ width: ... }}`) and inline dark-mode flash-prevention `<script>` tags weaken CSP against XSS.
- **Decision**: Move theme bootstrapping to static `/theme-init.js`, render progress/sparklines/bars via native SVG `<rect>`/`<circle>` attributes and CSS utility classes, and enforce `style-src-attr 'none'` and `script-src 'self'` in Helmet.
