# Tasks

## 1. Adapter and guards

- [x] 1.1 Add `removeCompletedItems(hass, entityId)` calling `todo.remove_completed_items` with proper error mapping; verify with unit/integration test that the service is invoked and failures surface as `TodoAdapterError`.
- [x] 1.2 Ensure fake-hass allows this service in tests (remove the hard throw used to guard accidental calls) while still asserting check-off never invokes it; verify existing “never remove on complete” tests still pass.

## 2. Overflow menu UI

- [x] 2.1 Add header ⋮ control with accessible name (e.g. More options), open/close on click, dismiss on outside click or Escape; verify with component tests.
- [x] 2.2 Add menu item Remove completed items enabled only when `canDelete`, not offline, and ≥1 completed item; verify disabled/omitted states with tests.
- [x] 2.3 Style for ~44px targets and theme-aware menu; verify no layout breakage on a 375px fixture (unit or e2e).

## 3. Wire remove action

- [x] 3.1 On menu action, call adapter, show busy/disabled while in flight, refresh list on success, clear Undo if stale; verify success path removes completed rows in integration test.
- [x] 3.2 On failure, show error and keep menu closed; verify with failing backend test.
- [x] 3.3 Add or extend e2e: open overflow → remove completed → completed rows gone; check-off still does not call remove.

## 4. Docs and quality

- [x] 4.1 Note in-card Remove completed items in deployment or BUILD_STATUS; nightly automation remains optional.
- [x] 4.2 Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e`; verify pass and dist artifact exists.
- [x] 4.3 Run `openspec validate add-remove-completed-overflow-menu --strict`; verify exit 0.

## Workflow follow-up

- Archive after apply when ready (`/opsx-archive`).
