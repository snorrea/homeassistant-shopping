# Acceptance tests and release gates

## Automated gate (agent is responsible)

Required commands after implementation:

```bash
openspec validate build-household-lists-mvp --strict
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
```

Also verify the bundle can load as an ES module inside a **mocked** Home Assistant dashboard, has no external network requests and registers `household-list-intake-card`. Build pipeline must fail on any failed mandatory gate, and should run on GitHub pull requests.

### Parser examples that must be automated

1. Newline text `Milk\nEggs\nBread` → three items.
2. Mixed Markdown bullets, ordered list, `- [ ]`, `- [x]`, headings, empty lines and CRLF → same ordered content without prefixes.
3. `1 tin tomatoes, chopped` → one item, preserves comma and quantity.
4. `Tomatoes`, ` tomatoes `, `TOMATOES` → one default candidate, two skipped.
5. Existing incomplete `Milk` → skip new `milk` by default; existing completed `Milk` does not prevent reorder.
6. Duplicate override → add all user-selected copies, using distinct backend UIDs after save.
7. 101 items, 20,001 characters, 201-character item → no silent truncation.
8. Paste Markdown with markup/script-looking text `<img onerror=...>` → rendered as text, never executed.

### Integration behavior that must be automated

1. subscription provides initial snapshot; update event changes UI; unmount unsubscribes.
2. all adds succeed; UI shows correct count and clears imported items.
3. third add succeeds, fourth fails; UI reports exactly three confirmed, preserves remaining and does not auto retry uncertain operations.
4. repeated tap doesn't double submit.
5. completion hides immediately; successful backend update `status: completed` occurs exactly once.
6. completion failure rolls back visual state and communicates error.
7. Undo uses original UID and `status: needs_action`; remote removal -> honest error.
8. two concurrent clients add/check, snapshots reconcile without duplicate or lost local draft.
9. invalid entity, unavailable, missing capability, permissions denial and offline -> safe explicit behavior.
10. changing configured entity mid-fetch does not show old list or leak subscription.
11. switch dark theme and 375px width; no overflow; 44px targets; keyboard and accessible announcements work.

## Manual release checklist (must be completed by the human)

- [ ] Real HA server shows the custom card using its actual `todo` entity.
- [ ] Native Shopping List shows imported items from the custom card.
- [ ] I can paste a list copied from ChatGPT on iPhone without formatting clean-up.
- [ ] My fiancée can see incoming items while connected to the same server.
- [ ] Checking an item hides it for both users, and Undo works.
- [ ] Duplicate default behavior makes sense in our actual household shopping workflow.
- [ ] Dark mode, software keyboard and long names are usable on both iPhones.
- [ ] The list works away from home over cellular (only if reliable secure remote access is configured).
- [ ] Disabling/removing custom card preserves the original shopping list.
- [ ] Optional nightly cleanup, if enabled, affects only completed items on intended list.

**Release terminology:** `Automated-ready` means automated gate passed. `Pilot-ready` means actual HA smoke tests passed. `Household accepted` means both users approved the phone UX. The agent MUST NOT label the build household accepted on its own.

## Non-functional targets

- Feedback on tap appears immediately (optimistic UI) without waiting for round-trip.
- On a typical local Wi-Fi connection, externally updated list snapshots appear within 3s **after backend event delivery**, not a claim about remote internet latency.
- No horizontal scrolling at 375px iPhone width.
- No external JavaScript asset or third-party network request required at runtime.
- No card-origin storage of account credentials.
