# Proposal

## Why

The native Home Assistant to-do list exposes **Remove completed items** from a three-dot overflow menu. Shoppers using this card expect the same control once completed rows stay visible. Check-off must remain non-destructive; clearing completed items should be an explicit, user-initiated action that mirrors the default UI (two taps: open menu, then remove—no extra confirm dialog).

## What Changes

- Add a header **overflow (⋮) menu** with a **Remove completed items** action, aligned with native to-do chrome.
- On activate, call Home Assistant `todo.remove_completed_items` for the configured entity (only when the list supports delete / remove-completed).
- No confirmation dialog (menu open + action = two intentional clicks).
- Disable or omit the action when there are no completed items, while offline/unauthorized, or when the entity lacks delete capability.
- Check-off / Undo behaviour unchanged: still never auto-delete on complete.
- Scheduled nightly cleanup automation remains optional and independent.
- Tests and brief docs/notes for the new affordance.

### Explicit exclusions

- No full parity with every native overflow item (reorder, settings, etc.).
- No card-owned cron or auto-remove on check-off.
- No thinning/redesign of the card into an import-only companion (product direction noted; out of scope here).

## Capabilities

### New Capabilities

Main `openspec/specs/` is still empty. This change publishes under familiar capability names:

- `list-operations`: Explicit user-triggered removal of completed items via `todo.remove_completed_items`.
- `mobile-ux`: Three-dot overflow menu placement and touch-friendly access to that action.

### Modified Capabilities

- _(none — no published main specs to delta yet)_

## Impact

- Code: `src/household-lists-card.ts`, `src/ha/todo-adapter.ts`, `src/ui/styles.ts`, possibly `src/types.ts`.
- Tests: unit/integration/e2e for menu + remove service call and guards.
- Docs: short note in deployment/BUILD_STATUS that manual remove is available in-card; nightly automation still optional.
- HA: uses existing `todo.remove_completed_items`; no new integrations.
