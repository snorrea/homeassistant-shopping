# Design: Household Lists MVP

## Context

Home Assistant OS already runs on Raspberry Pi 4 and its native Shopping List is available. The unsolved problem is the browser/mobile UX. See `proposal.md` for motivation.

## Goals / Non-Goals

Use supported frontend services where possible, handle HA item-sync safely and ship an installable single JS artifact. Exclude backend storage, external runtime dependencies and automated deployment.

## Technical Approach

### 1. Core architecture

```
iPhone Companion / Safari / desktop Home Assistant dashboard
  └─ custom:household-lists-card (TypeScript + Lit, bundled JS)
      ├─ parse/preview/duplicate filter (pure functions)
      ├─ list state controller (load, subscribe, reconcile)
      ├─ mutation queue (add, complete, undo)
      ├─ accessible shopping UI / error handling
      └─ hass (authenticated by Home Assistant frontend)
          ├─ WebSocket: todo/item/subscribe | todo/item/list
          └─ Service: todo.add_item, todo.update_item,
                      todo.remove_completed_items (external automation only)
              └─ Home Assistant existing todo entity
                  └─ built-in Shopping List or Local To-do storage
```

No Pi-side process, Docker deployment, custom integration or new credentials. Store only ephemeral UI state (draft, selection, pending operations) in card memory; Home Assistant is the sole source of truth.

### 2. Home Assistant extension contract

A Lovelace custom card is a Web Component registered via `customElements.define('household-lists-card', ...)`, configured with `type: custom:household-lists-card` and `entity: todo.shopping_list` (example). Implement `setConfig(config)`, `set hass(hass)` and sizing methods (`getCardSize`, optionally `getGridOptions`). Guard reconnect/config change and unsubscribe on disconnect. Use HA theme CSS variables, not global page styles.

Card `hass` comes from HA and provides current entity states, authenticated `callService`, `callWS`, and `connection.subscribeMessage`. Do not use Home Assistant REST APIs, API tokens, direct unauthenticated WebSockets, local Python scripts or private globals for the core path.

### Reads & subscriptions

Preferred:

```ts
const unsubscribe = await hass.connection.subscribeMessage(
  (event: { items: TodoItem[] }) => receiveSnapshot(event.items),
  { type: 'todo/item/subscribe', entity_id: entityId },
);
// Initial snapshot is emitted; unsubscribe on disconnectedCallback or entity change.
```

Core currently exposes `todo/item/subscribe` and `todo/item/list`, but they are **internal WebSocket commands**, not promised forever-stable extension APIs. Verify the exact implementation and signatures at build time (official Home Assistant Core source). Alternative initial read:

```ts
const response = await hass.callWS<{ items: TodoItem[] }>({
  type: 'todo/item/list', entity_id: entityId,
});
```

Fallback when subscription isn't available: `todo.get_items` with `returnResponse` using the documented frontend action API, or a verified `todo/item/list`, plus refresh on relevant entity state changes, after writes, on window focus and reconnect. Do **not** infer the item list from the entity's numeric state (it is merely the incomplete-item count). Handle methods that reject/no permissions/unavailable as visible errors. The adapter owns one authoritative snapshot per card and reconciles pending optimistic edits.

### Writes

```ts
await hass.callService('todo', 'add_item', { item: summary }, { entity_id: entityId });
await hass.callService('todo', 'update_item', { item: uid, status: 'completed' }, { entity_id: entityId });
await hass.callService('todo', 'update_item', { item: uid, status: 'needs_action' }, { entity_id: entityId });
```

`uid` should be used where supplied to avoid ambiguity when two items share a summary; do not invent UIDs. Detect list support before enabling create or update; consult HA feature flags **by name from current upstream types**, not guessed numeric constants. The default shopping list should work, but report unsupported operations rather than silently trying.

### Data model

`TodoItem` at minimum: `summary: string`, `uid?: string`, `status: 'needs_action' | 'completed'`; optional `description`, `due`. Treat `uid` as authoritative identity when provided, otherwise maintain short-lived stable identity using backed item data + index only for display, avoiding unsafe update-by-summary when duplicates exist. Render as plain text, never HTML.

### 3. Bulk paste parsing

- Input: one text area, supports direct typing, multiline clipboard paste, and ChatGPT Markdown list bullets.
- Normalize CRLF/CR -> LF, Unicode normalize (`NFKC`) for comparison **only**, trim whitespace, ignore blanks and optional Markdown section headings `# Heading`/`## Heading` etc, skip standalone code fence markers.
- Strip ONE leading list marker per line: `- `, `* `, `• `, `1. `, `1) `, `- [ ] `, `- [x] `; preserve the remainder verbatim including amounts/units/parentheses.
- Do NOT split on commas, semicolons or `and`; they appear inside ingredients. Do NOT interpret product quantities or URL recipes.
- Deduplicate against current incomplete **and completed** items? For convenience, skip against **incomplete** only; a completed product may legitimately be bought again. Normalize case/whitespace/NFKC to compare; do not alter displayed text.
- Show preview count, duplicates skipped count, candidate item names, optional `Allow duplicates` control (default off). Duplicates *inside paste* are skipped by default. Always permit a user to intentionally include them.
- Limits for MVP: 100 candidate items per import, 20,000 characters per paste, 200 characters per item. Show validation messages; never silently truncate or drop items. Input remains editable on validation failure.
- Import sequentially or with carefully bounded concurrency (sequential simplest). No true bulk service exists. Disable submit while active, show `N / total`, await server acknowledgements. Clear only successfully added items; preserve failed/unprocessed items and offer retry **after reconciliation**. Never auto-retry requests after an uncertain network failure because add is not idempotent. Show partial-success summary.

### 4. Completion and undo

- Tap checkbox or row control -> optimistically hide item and call `todo.update_item` with `status: 'completed'`.
- After success, show a clear Undo affordance (at least 10 seconds or until a subsequent relevant action). Undo calls `todo.update_item` with `status: 'needs_action'` and restores visibility. If another client already removed it or cleanup ran, show a non-destructive error; do not silently create a duplicate.
- On write failure, restore previous state, refresh from HA and display a retryable message. Disable rapidly repeated operations on the same item. Never delete on check-off.
- On a remote completion, hide item when subscription updates. Avoid optimistic stale-state overriding remote authoritative changes: reconcile by UID and generation number; prefer server-confirmed snapshots once mutations settle.
- Completed-item cleanup is explicitly **optional** and configured in HA automations using `todo.remove_completed_items` (not the old shopping_list-specific action). Default off. Document that deletion removes Undo/history for completed items.

### 5. Sync / lifecycle

- Subscribe once per card entity, release on disconnect or reconfig; prevent duplicate subscriptions and updates after unmount.
- On incoming snapshots: reconcile by UID, preserve text-area draft and scroll/focus, avoid unnecessary full rerender; show consistent list ordering.
- Reconnect: show non-blocking offline status, disable mutations, refresh authoritative items after connection returns. No persistent offline queue.
- If another user adds, completes or removes an item, apply the authoritative snapshot within 3 seconds under normal connectivity (subject to HA event delivery).
- Guard against out-of-order async responses and stale subscriptions using a monotonically increasing load generation and entity ID.
- Initial/loading, empty, unavailable, unauthorized, failed-read, partial-import and failed-write states each have distinct messages.

### 6. UI design / accessibility

- Mobile-first single-column layout; one-click paste/add; items at least ~44px high; compact but readable.
- Floating/inline undo message after completion; no accidental destructive clearing; display item count.
- Theme from HA CSS variables; respect dark mode and reduced motion preferences.
- Semantic buttons, accessible labels, screen-reader live region for actions/errors, visible focus outline, keyboard operation (Tab / Enter / Space), no color-only status.
- Textarea retains newlines when pasted, supports Shift+Enter naturally, no hijacking of input focus while synchronization happens.
- If user pasted 0 or 1 item, avoid unnecessary modal complexity; preserve explicit preview for bulk pastes (>=2 items).
- Simple configurability: `entity` required, `title` optional, `hide_completed` default true; do not add multiple setup knobs that require user education.

### 7. Implementation modules (indicative, not mandatory exact filenames)

```
src/
  household-lists-card.ts     # custom element, lifecycle, rendering
  ha/todo-adapter.ts          # read/subscribe/write + feature checks
  domain/parse-list.ts       # deterministic pure parsing & validation
  domain/reconcile.ts        # optimistic state and sync resolution
  ui/styles.ts               # responsive HA-themed CSS
  types.ts                   # narrow HA and todo type definitions
  index.ts                   # custom element registration
 tests/
  unit/*.test.ts
  integration/*.test.ts
  e2e/*.spec.ts
 .github/workflows/ci.yml
 dist/household-lists-card.js
```

Prefer `npm` plus checked-in lockfile, TypeScript strict mode, Lit, Vite or Rollup library mode, Vitest, Playwright with a mocked HA host. Build as a **single, self-contained ES module** without lazy chunks, external fonts, CDN imports or runtime sourcemaps. Produce a release checksum, release notes and an explicit artifact version.

### 8. Verification strategy

- Pure parser unit tests with test fixture.
- Mock HA adapter tests covering successful subscribe, unsubscribe, fallback, permission error, mutation responses, partial add, race conditions and reconnect.
- Browser tests (iPhone-size viewport and desktop; light/dark) using a simulated Lovelace host with `hass` object and a mock `todo` backend; enforce keyboard controls and visible UI states.
- Build test checks that `dist/household-lists-card.js` registers `household-lists-card` and imports without network access.
- Manual real-HA / two-iPhone acceptance test documented separately; agent must not assert it passed without evidence.

## Decisions

| Decision | Reason | Alternative rejected |
| --- | --- | --- |
| Native HA to-do backend | Existing durable shared data and authentication | Custom backend or localStorage |
| Custom card, not custom integration | Requested problem is UX | Python HA integration |
| Subscribe to item snapshots | Near real-time sync without poll load | 1s polling |
| Non-destructive check-off + optional HA cleanup | Undo and reliability | Immediate deletion on click |
| No external runtime calls | Security, cost, resilience | AI parsing SaaS |
| Human production install | Explicit permission/safety boundary | Agent SSH push to household Pi |

## Risks / Trade-offs

- Internal HA item WebSocket commands may change → source-verify and provide a documented fallback.
- Multi-add is not transactional → report confirmed vs unresolved items and never blindly retry.
- Mobile app may be offline outside home → clearly show offline state and require separately configured secure remote access.
- Third-party todo providers may restrict write features → detect/report capability failures.

## Migration Plan

No data migration. Install the bundle as a dashboard resource and point it at an existing native todo entity. To roll back, remove the dashboard card/resource and retain the underlying list. Refer to `docs/DEPLOYMENT_HOME_ASSISTANT_OS.md`.
