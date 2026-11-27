# Lighthouse Audit Summary

Captured from real headless Google Chrome running against the compiled production Express server (`node server/dist/index.js`).

| Category       |     Score     | Core Web Vital                 | Value |
| :------------- | :-----------: | :----------------------------- | :---: |
| Performance    | **100 / 100** | First Contentful Paint (FCP)   | 0.9 s |
| Accessibility  | **100 / 100** | Largest Contentful Paint (LCP) | 0.9 s |
| Best Practices | **100 / 100** | Cumulative Layout Shift (CLS)  |   0   |
| SEO            | **100 / 100** | Total Blocking Time (TBT)      | 20 ms |

Raw report: [docs/lighthouse-report.json](./lighthouse-report.json)
Generated: `2026-11-27T17:09:08.911Z`
