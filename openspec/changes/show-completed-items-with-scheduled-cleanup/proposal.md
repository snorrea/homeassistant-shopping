# Proposal

## Why

Household shoppers expect ticking an item to leave it visible (checked / struck through), matching Home Assistant’s native to-do list. The MVP hides completed rows by default, which feels wrong during a shared shop. Completed clutter should still go away on a regular schedule via Home Assistant automation—not by deleting on check-off.

## What Changes

- **BREAKING (default UX):** Completed items remain visible after check-off by default (native-like checked/struck presentation). Default `hide_completed` becomes `false`; setting `hide_completed: true` retains the MVP hide-on-complete behaviour for anyone who prefers it.
- Incomplete items stay actionable; completed items are visually distinct and can be unchecked (status → `needs_action`) without inventing a new backend API.
- Short-window Undo remains available for accidental completion while the item still exists in HA storage.
- Check-off still never calls `todo.remove_completed_items` or any delete service.
- Scheduled cleanup stays **opt-in HA automation** using `todo.remove_completed_items`; deployment docs and sample YAML are clarified as the recommended way to clear completed items regularly. The card still does not create or enable that automation.
- Tests, sample dashboard YAML, and BUILD_STATUS/deployment notes updated for the new default.

### Explicit exclusions

- No custom HA integration, no card-owned cron, no auto-install of automations.
- No change to paste/import/dedupe rules (still compare against incomplete only).
- No live Raspberry Pi / iPhone acceptance claimed by the agent.

### Rollout / rollback

- Rollout: rebuild bundle, bump resource `?v=`, update card YAML if needed (`hide_completed` optional).
- Rollback: redeploy previous bundle and/or set `hide_completed: true`; disable the cleanup automation if desired. Native `todo` data is unchanged by the card.

## Capabilities

### New Capabilities

Main `openspec/specs/` is empty (MVP deltas not yet archived). This change publishes the evolved behaviour under the same capability names the MVP used:

- `list-operations`: Completed items stay visible by default after status update; uncheck restores `needs_action`; hide-on-complete is opt-in via config.
- `mobile-ux`: Clear visual/accessible treatment for completed vs incomplete rows on phone and desktop.
- `packaging-operations`: Document scheduled cleanup as the supported way to clear completed items regularly; reinforce that the card never enables it automatically.

### Modified Capabilities

- _(none — no published main specs to delta yet)_

## Impact

- Code: `src/household-lists-card.ts`, `src/domain/reconcile.ts`, `src/ui/styles.ts`, `src/types.ts`, stub/config defaults, examples YAML.
- Docs: `docs/DEPLOYMENT_HOME_ASSISTANT_OS.md`, `examples/dashboard-card.yaml`, optionally `docs/BUILD_STATUS.md` / acceptance notes.
- Tests: unit/integration/e2e expectations that currently assume hide-on-complete.
- HA: optional user-created automation unchanged in mechanism; docs push “enable for regular clear.”
