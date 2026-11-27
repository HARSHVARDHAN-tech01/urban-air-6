# Contributing to AirWise

Thank you for contributing to AirWise! Please review our engineering guidelines before submitting a pull request.

## Local Setup

```bash
npm install
cp .env.example .env   # Optional: add GEMINI_API_KEY (app works in deterministic fallback mode without a key)
npm run dev
```

## Pre-PR Verification Checklist

Before committing, husky runs `lint-staged` (`eslint --max-warnings 0` and `prettier --write`). Run the full suite locally:

```bash
npm run verify
```

### Hard Rules

1. Never introduce `any`, `@ts-ignore`, `@ts-expect-error`, or `eslint-disable`.
2. Respect package layer boundaries:
   - `shared/src/` must remain pure TypeScript/domain code (no Node built-ins, Express, or React).
   - `server/src/routes/` calls only `services/` and `@airwise/shared/schemas` (never `clients/` directly).
   - `client/src/components/` delegates side effects via `hooks/` (never importing `lib/` directly).
3. Keep all 4 locales (`shared/src/i18n/{en,hi,es,ar}.ts`) and fallback payloads (`server/src/services/fallbackData/`) in complete key parity.
4. Ensure initial critical-path JS + CSS stays at or below `100 KB` gzipped and coverage remains >= `85%` across `shared`, `server`, and `client`.
