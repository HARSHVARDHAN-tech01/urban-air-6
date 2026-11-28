# Accessibility & Inclusive Design (`WCAG 2.1 AA`)

AirWise is engineered so households across vision needs, assistive technologies, keyboard-only navigation, and right-to-left (RTL) locales can read pollution telemetry and act safely without barriers.

## Key Accessibility Engineering Practices

- **Never Rely on Color Alone**: Every US AQI tier pairs color with its explicit EPA tier number (`Level 1–6`), geometric symbol (`●`, `◐`, `▲`, `◆`, `⬢`, `✖`), text label, and range badge (`shared/src/aqi.ts`, `client/src/components/AqiHero.tsx`).
- **Accessible Data Twins for Every Chart & SVG**:
  - 24h PM2.5 sparkline (`AqiHero.tsx`), 24h exposure bars (`HourlySchedule.tsx`), 6-mode commute chart (`CommuteComparison.tsx`), and before/after impact bar charts (`ImpactSection.tsx`) each provide both semantic `<svg role="img" aria-label=...>` descriptions and full structured HTML `<table>` / `<details>` semantic alternatives.
- **Urgent Live Announcements & Focus Management**:
  - High-AQI emergency advisories and API error banners render inside `role="alert"` (`EmergencyAdvisory.tsx`, `App.tsx`) with programmatic focus (`errorBannerRef.current?.focus()`).
  - Non-blocking loading/location updates announce via `role="status" aria-live="polite"`.
- **WCAG 2.5.3 Label-in-Name & High Contrast**:
  - Header theme & language controls align visible short labels (`EN`, `हिं`, `ES`, `عر`, `Dark`/`Light`) cleanly inside their `aria-label` values (`Header.tsx`), audited in headless Chromium Lighthouse (`100/100`).
  - Solid high-contrast accent pills (`bg-[var(--accent)] text-[var(--accent-contrast)]`), explicit `light-dark()` tokens, and verified `>= 4.5:1` AA contrast in **both** Light and Dark color schemes.
- **Full 4-Language RTL Switching & Keyboard Support**:
  - `useLocale.ts` synchronizes `<html lang dir>` (`dir="rtl"` for Arabic), paired with CSS logical properties (`ps-`, `pe-`, `text-start`) across components.
  - Skip-to-content link, visible focus outlines (`3px solid var(--focus-ring)`), `min-h-[44px]` touch targets, IME-safe chat submit (`!e.nativeEvent.isComposing`), and `prefers-reduced-motion` + `forced-colors` media queries (`client/src/styles/index.css`).

## Live Captured Accessibility Audits

<!-- EVIDENCE_ACCESSIBILITY:START -->

**Real Chrome Audit Metrics** (Captured `2026-11-28T08:22:49.111Z`):

- **Lighthouse Accessibility Score**: **100 / 100**
- **Chromium `axe-core` WCAG 2.1 AA + `color-contrast`**: **0 violations** in Light mode and **0 violations** in Dark mode (`e2e/accessibilityAndRecovery.spec.ts`)
- **Vitest `axe-core` Components & App Suites**: **0 violations** across **35** client tests

<!-- EVIDENCE_ACCESSIBILITY:END -->

See [docs/axe-summary.md](./axe-summary.md) and [docs/lighthouse-summary.md](./lighthouse-summary.md).
