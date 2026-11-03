# Proposal

## Why

The household only needs **multi-item paste/add** from this project. Viewing, checking off, undoing, and clearing completed items already work in Home Assistant’s native shopping / to-do list card. Keeping a full list UI in our custom card duplicates native behaviour and drifts from it. Pair native list + a thin intake companion instead.

## What Changes

- **BREAKING:** Custom card becomes **intake-only** (composer, preview, import progress). Remove item list, check-off/uncheck, Undo, overflow “Remove completed items”, completed styling, and `hide_completed`.
- **BREAKING rename:** Element and type become `household-list-intake-card` / `custom:household-list-intake-card`. Bundle file becomes `dist/household-list-intake-card.js` (deploy path `/local/household-list-intake-card.js`).
- Keep required `entity` and optional `title`.
- Keep silent list reads (subscribe/list/get_items with both statuses as needed) **only** to support dedupe against incomplete items and capability checks for create — not for rendering rows.
- Document supported dashboard: native to-do / shopping list card + this intake card on the same view.
- Slim tests, styles, and deploy script/docs to the new name and scope.
- Nightly `todo.remove_completed_items` automation remains optional documentation for native storage cleanup; not an in-card control.

### Explicit exclusions

- No reimplementation of native list chrome.
- No HACS rename migration helper beyond docs.
- No live Pi/iPhone acceptance claimed by the agent.

## Capabilities

### New Capabilities

Main `openspec/specs/` remains empty; publish evolved scope under:

- `bulk-import`: Multi-item paste, preview, dedupe, import — the sole user-facing purpose of this card.
- `packaging-operations`: Renamed artifact/element, companion dashboard with native list, install/rollback notes.

### Modified Capabilities

- _(none — no published main specs)_

## Impact

- Code: rename card module/element; delete list/complete/undo/menu paths; shrink styles; update vite output name; deploy script artifact name.
- Config: remove `hide_completed`; YAML `type: custom:household-list-intake-card`.
- Docs/examples/tests/e2e host: companion layout; drop list interaction scenarios.
- Operators: replace old resource/card type; place native list beside intake.
