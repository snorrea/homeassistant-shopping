# Design

## Context

See proposal.md for motivation. Today the card defaults `hide_completed: true`, filters with `filterActive(..., hideCompleted)`, and optimistically sets status to `completed` so rows vanish. Undo is a sticky bar that flips status to `needs_action`. Nightly cleanup is already documented as optional HA YAML calling `todo.remove_completed_items`. Main `openspec/specs/` is still empty; MVP behaviour lives in the completed `build-household-lists-mvp` change.

## Goals / Non-Goals

**Goals:**
- Default list shows incomplete and completed items together, native-like.
- Toggle complete ↔ needs_action from the row; keep short Undo as a safety net.
- Preserve generation/stale-op guards and non-deletion on check-off.
- Point operators at scheduled HA cleanup as the clutter solution.

**Non-Goals:**
- Card-triggered or in-card scheduled deletion.
- Changing import/dedupe semantics.
- New HA services or custom integration.
- Forcing cleanup on every install.

## Decisions

| Decision | Choice | Alternatives rejected |
| --- | --- | --- |
| Default visibility | `hide_completed` defaults to **false** (omit or explicit false shows completed) | Keep default true and only document YAML flip — rejected; fiancée expectation is native default |
| Completed presentation | Theme CSS: checked control + struck / muted text; no colour-only state | Separate “Completed” panel — deferred as more UX churn than needed |
| List order | Incomplete first, then completed (stable within each group by current HA order) | Interleaved HA order only — harder to scan while shopping |
| Uncheck vs Undo | Row toggle is primary restore; Undo bar remains ≥10s after a complete action | Remove Undo entirely — loses accidental-tap recovery when focus moved |
| Cleanup | Docs + sample automation remain the only write path for removal; mark as **recommended** for households that show completed | Card service call on a timer — violates architecture / AGENTS.md |

## Risks / Trade-offs

- **[Risk]** Longer visible lists on phone → Mitigation: incomplete-first ordering; recommend nightly cleanup in deploy docs.
- **[Risk]** Existing dashboards with no `hide_completed` key change behaviour after upgrade → Mitigation: call out **BREAKING** default in proposal/release notes; document `hide_completed: true` escape hatch.
- **[Risk]** Cleanup removes Undo targets → Mitigation: existing error path when item missing; docs warn before enabling automation.
- **[Risk]** Optimistic complete with visible rows needs clear pending/disabled state → Mitigation: reuse busy-uid and reconcile by generation; do not hide on pending complete unless `hide_completed: true`.

## Migration Plan

1. Implement + test; bump card version / resource `?v=`.
2. Update `examples/dashboard-card.yaml` to omit `hide_completed` or set `false`.
3. Refresh deployment § on cleanup as recommended companion to visible completed items.
4. Operators who liked hide-on-complete add `hide_completed: true`.
5. Rollback: previous JS bundle and/or force `hide_completed: true`; disable cleanup automation independently.
