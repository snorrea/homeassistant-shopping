# Implementation assumptions — Household Lists MVP

Recorded while completing task 1.1 (2026-11-03). Re-verify against the target Home Assistant Core version before production install.

## Verified Home Assistant contracts

Source: [homeassistant/components/todo/const.py](https://raw.githubusercontent.com/home-assistant/core/dev/homeassistant/components/todo/const.py) on `dev` branch.

| Symbol | Value |
| --- | --- |
| `TodoListEntityFeature.CREATE_TODO_ITEM` | `1` |
| `TodoListEntityFeature.DELETE_TODO_ITEM` | `2` |
| `TodoListEntityFeature.UPDATE_TODO_ITEM` | `4` |
| `TodoListEntityFeature.MOVE_TODO_ITEM` | `8` |
| `TodoItemStatus.NEEDS_ACTION` | `needs_action` |
| `TodoItemStatus.COMPLETED` | `completed` |

WebSocket commands (internal, fallback required):

- `todo/item/list` → `{ items: TodoItem[] }`
- `todo/item/subscribe` → emits `{ items: TodoItem[] }` including an initial snapshot

Services used via `hass.callService`:

- `todo.add_item` `{ item: summary }` + `entity_id`
- `todo.update_item` `{ item: uid, status }` + `entity_id`
- `todo.get_items` (fallback read, `returnResponse: true`, always with `status: [needs_action, completed]` — HA defaults to incomplete-only)
- `todo.remove_completed_items` — **documentation only**; never invoked by the card

## Product assumptions

1. Entity state numeric value is incomplete-item **count**, never the item array.
2. Deduplication compares against **incomplete** items only (completed may be bought again).
3. Comparison uses NFKC + lowercase + collapsed whitespace; display text is never rewritten.
4. Undo window is at least 10 seconds; cleanup automation is optional and human-created.
5. No credentials, tokens, private IPs, or household item names are logged externally.
6. Target Node for builds: `>=20` (CI uses current LTS). OpenSpec tooling may require Node `>=22.12` separately.
7. Live Raspberry Pi / iPhone verification is out of scope for automated completion.

## Fallback strategy

1. Prefer `connection.subscribeMessage({ type: 'todo/item/subscribe', entity_id })`.
2. On subscribe failure: `todo/item/list` or `todo.get_items` with response, then refresh on entity state change, mutation success, reconnect, and document visibility regain.
3. Never poll on every global `hass` setter invocation.
