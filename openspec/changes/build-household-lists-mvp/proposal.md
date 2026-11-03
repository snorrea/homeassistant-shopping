# Proposal: Household Lists MVP

## Why

The native Home Assistant shopping-list UI is cumbersome for two iPhone users who frequently copy entire lists from ChatGPT and recipes. Single-item entry, completed-item clutter, and weak undo make it harder for the household to adopt Home Assistant.

## What Changes

Create a lightweight, installable Home Assistant dashboard card with a frictionless paste-to-list workflow, reliable completion/undo and near-real-time shared updates. Preserve the existing Home Assistant list and its automations.

## Capabilities

### New Capabilities

- `bulk-import`: convert multiline text/Markdown into discrete, reviewable list items.
- `list-operations`: read/add/check/undo items safely using Home Assistant's native to-do entity.
- `live-sync`: reflect edits from other phones, tabs, built-in HA lists and automations.
- `mobile-ux`: accessible, fast, responsive, themed household card.
- `packaging-operations`: install, update, revert and optionally prune completed items using HA-native facilities.

### Modified Capabilities

None; this is a new application repository.

## In scope

One configurable HA `todo` entity per card; text/Markdown paste; preview and dedupe; one-at-a-time add; live list; one-tap check; short-window Undo; reliable loading/errors; mobile/light/dark; accessibility; CI, tests, standalone bundle and documentation; optional daily removal of completed items through HA automation.

## Out of scope

New HA integration/backend/database; recipe extraction from arbitrary URLs; grocery categories, barcode scanning, prices, quantity arithmetic, inventory, photos, AI processing; assigning tasks; recurring chores; multi-list board; offline queuing; native iOS share extension; HACS publishing; unattended production deployments; exact cross-provider feature parity.

## Consequences and risks

- HA must be reachable on each phone (home Wi-Fi or separately configured secure remote access).
- Bulk import is multiple native add actions, **not** an atomic transaction; partial success needs explicit reporting.
- To-do WebSocket endpoints are accessible in Home Assistant Core but are less stable than documented service actions; implement an adapter and compatibility tests.
- User-created lists and third-party `todo` providers may expose different capabilities; detect and surface constraints.
- No live-server verification is possible without the user testing the card on Home Assistant OS.

## Rollout and rollback

Start on a duplicate/staging to-do list if available, then point at existing `todo.shopping_list`; do not migrate or delete prior data. Install JS as a dashboard resource, add a custom card, and verify on both phones. Roll back by removing the custom card and resource; original shopping list remains intact. Nightly deletion is **off by default**.

## Success criteria

Two people can paste and shop without dealing with dozens of individual add dialogs; completed items disappear with working Undo, external changes reconcile, and all supported error states are explicit. Detailed criteria are in `docs/ACCEPTANCE_TESTS.md`.

## Impact

Only the custom dashboard JS resource and configured existing `todo` entity; optional user-created HA automation. No backend migration or infrastructure changes.
