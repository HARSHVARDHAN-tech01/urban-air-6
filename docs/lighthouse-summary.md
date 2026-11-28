# Lighthouse Audit Summary

Captured from real headless Google Chrome running against the compiled production Express server (`node server/dist/index.js`).

| Category       |     Score     | Core Web Vital                 | Value  |
| :------------- | :-----------: | :----------------------------- | :----: |
| Performance    | **97 / 100**  | First Contentful Paint (FCP)   | 1.0 s  |
| Accessibility  | **100 / 100** | Largest Contentful Paint (LCP) | 1.0 s  |
| Best Practices | **100 / 100** | Cumulative Layout Shift (CLS)  |   0    |
| SEO            | **100 / 100** | Total Blocking Time (TBT)      | 200 ms |

Raw report: gitignored local artifact `docs/lighthouse-report.json` (generated on demand via `npm run evidence`).
Generated: `2026-11-28T08:22:49.111Z`
