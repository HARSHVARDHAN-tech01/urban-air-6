# Accessibility (axe-core & WCAG 2.1 AA) Audit Summary

Every UI component and the full rendered `<App />` tree are tested with `axe-core` inside Vitest (`jsdom`) AND inside live headless Chromium (`Playwright + axe-core/axe.min.js`) with **real computed `color-contrast`** verification across both **Light** and **Dark** themes.

- **Vitest `axe-core` structural/ARIA/heading/landmark suites**: Passed (**0 violations**) in `client/tests/componentsCore.test.tsx`, `client/tests/componentsFeatures.test.tsx`, `client/tests/uiEdgeStatesAndBoundary.test.tsx`, and `client/tests/libAndApp.test.tsx`.
- **Chromium Playwright `axe-core` WCAG 2.1 AA + `color-contrast` (Light & Dark)**: Passed (**0 violations**) in `e2e/accessibilityAndRecovery.spec.ts`.
- **Lighthouse Accessibility**: **100 / 100**.
- **Last verified**: `2026-11-28T08:22:49.111Z`
