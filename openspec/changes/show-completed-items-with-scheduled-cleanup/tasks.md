# Tasks

## 1. Defaults and list filtering

- [x] 1.1 Change default `hide_completed` to `false` in types/config/stub; verify with unit assertion that omitted config shows completed items.
- [x] 1.2 Adjust reconcile/filter so incomplete items sort before completed when both are shown; verify with unit tests covering mixed lists and `hide_completed: true` still hiding completed.
- [x] 1.3 Update optimistic complete path so pending/completed rows stay visible unless hide is true; verify with focused unit/integration tests for success and failure rollback.

## 2. Uncheck and Undo

- [x] 2.1 Wire row toggle to set `needs_action` for completed items (reuse generation/busy guards); verify uncheck success and missing-item error with tests.
- [x] 2.2 Keep ≥10s Undo after complete while item exists; verify Undo restores `needs_action` and that cleanup-removed items surface a clear error.
- [x] 2.3 Add or update e2e smoke covering complete → still visible → uncheck → incomplete.

## 3. Completed presentation (mobile UX)

- [x] 3.1 Add theme-aware completed styles (checked/struck or equivalent, not colour-only); verify via component/style assertions or e2e class/state checks in light theme.
- [x] 3.2 Confirm toggle hit targets remain ~44px on a 375px layout fixture; verify with existing a11y/layout test or a focused assertion.

## 4. Docs and samples (packaging)

- [x] 4.1 Update `examples/dashboard-card.yaml` for the new default and document `hide_completed: true` escape hatch; verify by reading sample against proposal.
- [x] 4.2 Update deployment docs so scheduled `todo.remove_completed_items` automation is recommended when showing completed items, with warning about Undo; verify sample YAML still present and accurate.
- [x] 4.3 Refresh `docs/BUILD_STATUS.md` with this change’s scope and verification commands after implementation.

## 5. Integration quality gate

- [x] 5.1 Run `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, and `npm run test:e2e`; verify all pass and `dist/household-lists-card.js` exists.
- [x] 5.2 Run `openspec validate show-completed-items-with-scheduled-cleanup --strict` (or documented CLI equivalent); verify exit 0.

## Workflow follow-up

- Archive this change after apply when ready (`opsx archive` / `openspec archive`).
- Optional: archive or sync `build-household-lists-mvp` so main specs match shipped behaviour.
