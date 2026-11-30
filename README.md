# VaultPatch

Local-first vault patcher: review comments turned into one-click markdown edits.

## Status
Scaffold (step 1). See SENTRY-PLAN.md for the roadmap.

## Develop
- `npm install`
- `npm run dev` — local web UI (Vite)
- `npm test` — Vitest
- `npm run build` — typecheck + production build

## Layout
- `core/` — framework-agnostic core library (`@vaultpatch/core`, zero UI deps)
- `src/ui/` — vanilla TS web UI
