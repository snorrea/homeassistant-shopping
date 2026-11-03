# Design

## Context

See proposal.md. Today `household-lists-card` is a full list + intake surface. The operator will use native Shopping / todo-list for list UX and wants this repo to own paste-import only. Rename avoids implying a full list replacement.

## Goals / Non-Goals

**Goals:**
- Slim Lit card: composer + preview + import + status banners only.
- Silent incomplete snapshot for dedupe; create via `todo.add_item`.
- Rename element, class, bundle, deploy defaults, docs, tests.
- Smaller card size for stacking under native list.

**Non-Goals:**
- Dual-registering old `household-lists-card` alias (docs-only migration).
- Native list embedding or iframe.
- Changing parse/dedupe algorithms beyond removing UI that depended on them.

## Decisions

| Decision | Choice | Alternatives rejected |
| --- | --- | --- |
| Element name | `household-list-intake-card` | Keep old name — confuses product; alias both — extra surface |
| Bundle file | `household-list-intake-card.js` | Keep old filename — mismatches element |
| Class file | `src/household-list-intake-card.ts` (+ delete old) | Keep filename — drift |
| List data | Keep subscribe/list for incomplete summaries only; drop row state machine | Poll only on Add — weaker live dedupe while preview open |
| Remove list code | Delete complete/undo/menu/hide paths rather than hide with CSS | CSS-only — dead code risk |
| Card size | Reduce `getCardSize` / grid rows (e.g. ~3) | Keep size 6 — wastes dashboard space |

## Risks / Trade-offs

- **[Risk]** Operators leave old resource/type → Mitigation: **BREAKING** notes + sample YAML + deploy script rename.
- **[Risk]** Dedupe stale if subscription fails → Mitigation: retain existing fallback refresh strategy without rendering items.
- **[Risk]** Users expect Undo in this card → Mitigation: docs point to native list.

## Migration Plan

1. Build new bundle; deploy as `/config/www/household-list-intake-card.js`.
2. Add/replace Lovelace resource `?v=` for new file; remove old resource when ready.
3. Replace card YAML type; add native todo-list card on same view.
4. Rollback: restore previous JS + old type (full list card) if needed.
