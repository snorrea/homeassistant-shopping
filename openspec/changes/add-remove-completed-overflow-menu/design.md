# Design

## Context

See proposal.md for motivation. The card already detects `canDelete` via `TodoEntityFeature.DELETE_TODO_ITEM`, never calls `todo.remove_completed_items` today (tests assert that), and keeps completed rows visible by default. Native HA uses a header ⋮ menu with Remove completed items and no confirm step beyond opening the menu.

## Goals / Non-Goals

**Goals:**
- Header overflow menu with Remove completed items; call HA only on explicit activation.
- Guard on capability, connectivity, and presence of completed items.
- Keep check-off non-destructive; preserve Undo semantics for items still stored.

**Non-Goals:**
- Confirm dialog, bulk select, per-item delete, native menu parity beyond this one action.
- Card-scheduled cleanup or changing the optional nightly automation docs’ mechanism.
- Redesigning the card into import-only.

## Decisions

| Decision | Choice | Alternatives rejected |
| --- | --- | --- |
| UI | Header ⋮ button → popover/menu with one action for MVP | Always-visible button — less native; confirm dialog — rejected by product (two clicks already) |
| Service | `todo.remove_completed_items` on configured entity | Per-item `todo.remove_item` loop — slower, not native |
| Adapter | Thin `removeCompletedItems(hass, entityId)` helper | Inline `callService` in card only — harder to test |
| Enablement | Require `canDelete`, not offline, and ≥1 completed in current `_items` snapshot | Always enabled with server error — worse UX |
| After success | Clear local undo if it targeted a removed uid; refresh list | Optimistic wipe of all completed before ACK — riskier on failure |

## Risks / Trade-offs

- **[Risk]** Undo bar still visible after remove → Mitigation: clear `_undo` when its uid is gone or when remove succeeds.
- **[Risk]** Feature bit naming vs remove-completed support → Mitigation: use existing `DELETE_TODO_ITEM` / `canDelete` (HA gates remove-completed on delete feature).
- **[Risk]** Menu focus/outside-click on shadow DOM → Mitigation: simple open state + document click / Escape close in tests.

## Migration Plan

1. Ship in next card version; bump resource `?v=`.
2. No YAML change required.
3. Rollback: previous JS bundle; native list still has the same action.
