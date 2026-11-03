# Tasks

## 1. Rename packaging surface

- [x] 1.1 Rename element/constants to `household-list-intake-card`, vite/output/deploy script artifact names, package display name as needed; verify build emits `dist/household-list-intake-card.js`.
- [x] 1.2 Rename source module to `household-list-intake-card.ts` (remove old card file) and update `index.ts` registration; verify customElements name.

## 2. Intake-only card behaviour

- [x] 2.1 Remove list rendering, complete/uncomplete, Undo, overflow menu, and `hide_completed` from types/config; verify stub config has entity/title only.
- [x] 2.2 Keep silent item subscription/list for incomplete summaries + create path; shrink card size; verify unit/integration: import/dedupe still work and no item rows render.
- [x] 2.3 Slim styles to intake chrome only; verify e2e host loads renamed element.

## 3. Tests and docs

- [x] 3.1 Rewrite/remove obsolete list/complete/undo/menu/hide tests; keep parse, adapter, import, lifecycle, XSS/draft tests as applicable.
- [x] 3.2 Update e2e for intake-only flows (import preview; no complete/remove assertions).
- [x] 3.3 Update examples YAML (companion native + intake), deployment docs, README, BUILD_STATUS, AGENTS completion artifact name.

## 4. Quality gate

- [x] 4.1 Run lint, typecheck, test, build, e2e; verify pass.
- [x] 4.2 Run `openspec validate intake-only-companion-card --strict`; verify exit 0.

## Workflow follow-up

- Archive when ready; optional archive of prior list-UI changes.
