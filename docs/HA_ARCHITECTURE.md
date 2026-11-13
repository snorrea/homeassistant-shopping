# Home Assistant architecture reference for the implementing agent

Last reviewed: 2026-11-03. Re-check current HA code/docs before implementation.

## 1. Two separate systems: frontend and Home Assistant Core

- **Home Assistant Core** runs on the Raspberry Pi 4 under Home Assistant OS. It owns integrations, permissions, entity state, to-do items, service actions and WebSocket endpoints.
- **Frontend** runs inside Safari, a desktop browser or the Home Assistant Companion app's embedded WebView. It is an authenticated SPA and passes each custom Lovelace card a `hass` object.
- **Custom dashboard card** is a browser-side ES module, not Python code running on the Pi. Installing it means copying a static file to the HA config's `www` directory and adding a dashboard resource.
- **Authentication** is already handled by the Home Assistant frontend; use `hass.callService`, `hass.callWS` and `hass.connection.subscribeMessage`. Do not prompt for a token.
- **Native to-do entity** is identified by `todo.<id>` and represents a list of item records. Its state is the number of incomplete items, not the item array.

## 2. The custom card integration surface

See official current docs:

- <https://contributors.home-assistant.io/frontend/custom-ui/card/>
- <https://contributors.home-assistant.io/frontend/custom-ui/>
- <https://contributors.home-assistant.io/frontend/reference/hass-object/>

Your web component must implement:

- `setConfig(config)` to validate `entity` starts with `todo.` and accept optional `title`.
- `set hass(hass)` for state and authenticated connection. It may be invoked _often_, including for unrelated entities; avoid needless refetch and rendering.
- `getCardSize()` and optionally `getGridOptions()` for dashboard placement.
- lifecycle cleanup in `disconnectedCallback` and reconfiguration cleanup in `setConfig`.

The intake card is a normal JS module registered with `customElements.define('household-list-intake-card', ...)`. Reference it as `type: custom:household-list-intake-card` and provide the configured `entity`. Pair it with a native to-do list card for viewing and check-off.

The original `custom:household-lists-card` type uses `window.loadCardHelpers()` to create a native vertical stack with the To-do list and the intake companion. It passes the original entity, title, and completed-item visibility to the native list.

Do not import Home Assistant internal Lit modules from hard-coded `/frontend_latest` URLs; bundle a compatible version of Lit locally. Use CSS variables for themes.

## 3. Native to-do actions and data contracts

Official docs:

- <https://www.home-assistant.io/integrations/todo/>
- <https://www.home-assistant.io/actions/todo.add_item/>
- <https://www.home-assistant.io/actions/todo.get_items/>
- <https://www.home-assistant.io/actions/todo.update_item/>
- <https://www.home-assistant.io/actions/todo.remove_item/>
- <https://www.home-assistant.io/actions/todo.remove_completed_items/>

Examples for the **frontend** (not YAML automation syntax):

```ts
await hass.callService('todo', 'add_item', { item: 'Milk' }, { entity_id: entityId });
await hass.callService(
  'todo',
  'update_item',
  { item: itemUid, status: 'completed' },
  { entity_id: entityId },
);
await hass.callService(
  'todo',
  'update_item',
  { item: itemUid, status: 'needs_action' },
  { entity_id: entityId },
);
```

Use the selected item's UID if present. Duplicate names can exist. With `returnResponse` set, the Home Assistant frontend returns a service result with the entity-keyed payload under `response`. Each entity contains an `items` array of `{summary, uid, status, due?, description?}`. The adapter also accepts an already unwrapped payload. Request both statuses explicitly to include completed items.

## 4. Item WebSocket subscription

At the time of writing, Core defines:

- `todo/item/list` — request `{type:'todo/item/list', entity_id}`; response `{items:[...]}`.
- `todo/item/subscribe` — subscribe with `{type:'todo/item/subscribe', entity_id}`; subscription emits item snapshots `{items:[...]}`, including an initial one.

Source: <https://github.com/home-assistant/core/blob/dev/homeassistant/components/todo/__init__.py>.

These are source-verified **internal** commands, not necessarily a public compatibility promise. Build an adapter with feature/failure handling and fallback read via the documented to-do service. Use `hass.connection.subscribeMessage` when supported; its registration returns an unsubscribe function asynchronously. Protect against stale responses when `entity` changes.

Fallback when subscription unavailable:

1. Initial `todo/item/list` read or `todo.get_items` (response-enabled frontend service action).
2. Refresh following any mutation, relevant `hass.states[entityId]` changes, reconnection and browser visibility regain.
3. Use conservative polling only if demonstrably necessary; never fetch every time the global `hass` object changes.

The card reads the list again before importing and checks subscription updates between writes. The to-do API uses separate read and add operations, so simultaneous writes can still add the same item before either client receives the other's update.

## 5. Supported features

Different `todo` providers can be read-only or omit specific mutations. Check `hass.states[entityId].attributes.supported_features` using _current upstream_ `TodoEntityFeature` definitions (or verified provider behavior) and show clear unsupported-state messages. Never guess the bitmask values.

## 6. Native list types

- Built-in **Shopping list** integration commonly exposes `todo.shopping_list`; verify the actual entity ID in Developer Tools → States.
- **Local to-do** is another native provider and useful for creating a test list without risking the household's live grocery data.
- Third-party lists may implement the to-do building block differently; support common capabilities and expose unsupported features rather than pretending perfect portability.

## 7. Reliability and security

- **Use Home Assistant as source of truth.** An optimistic check-off is a UI illusion until Core accepts the update; rollback on failure.
- **Do not rely on offline persistence.** If the Companion app is offline, retain the typed text but do not queue later duplicate writes.
- **Do not render user text as HTML.** Text can include Markdown, angle brackets, scripts or copied source content; Lit text interpolations are fine, `unsafeHTML` is not.
- **Never cache auth tokens** in localStorage and never pass credentials to the module.
- **Minimize logs:** item names are household data and should not be emitted to analytics or external services.
- **Do not infer remote access from local access:** users need secure Home Assistant Cloud / VPN remote access for shopping at a supermarket away from home.

## 8. Avoid common architectural mistakes

- The existence of `todo.shopping_list` does **not** mean the full list items live in entity state attributes.
- The old `shopping_list.clear_completed_items` action is not the general API. Use `todo.remove_completed_items` for scheduled cleanup.
- The native HA WebSocket subscriber is preferable to tight polling, but confirm version compatibility.
- `todo.add_item` adds **one** item. A paste of 30 groceries is 30 calls, requiring progress, failure management and no blind idempotent retries.
- A dashboard resource is read by the **browser**, not dynamically executed on the Raspberry Pi's CPU as a Node service.
- Do not run an HTTP dev server on Raspberry Pi or add Docker just to serve the card.
