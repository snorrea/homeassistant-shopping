# Implementation tasks — Household Lists MVP

Each checkbox needs implementation **and verification evidence**. Human validation is tracked separately and never falsely checked by an autonomous agent.

## 1. Bootstrap and contract

- [x] 1.1 Read all specs and architecture docs; record assumptions and verify HA `todo` API current contracts against upstream.
- [x] 1.2 Run `openspec validate build-household-lists-mvp --strict`; resolve specification structure issues without product scope change.
- [x] 1.3 Initialize TypeScript strict project, package manager lockfile, formatter, linter, test runner and bundler; document Node requirements.
- [x] 1.4 Implement a minimal custom card, valid `setConfig`/`hass` lifecycle, and proof it registers as ES module.

## 2. HA data adapter

- [x] 2.1 Implement `todo` entity validation and capability detection with informative failures.
- [x] 2.2 Implement initial item read and subscribe/unsubscribe; test incoming update events and cleanup.
- [x] 2.3 Implement documented fallback/read refresh, and reconnect/reconfiguration race protection.
- [x] 2.4 Implement add and status-update using `hass.callService` and UID; test errors and no-permission cases.

## 3. Parsing and import

- [x] 3.1 Implement pure multiline parser for bullets, numbers, checkboxes, headings, CRLF, blanks and code fences; preserve quantities.
- [x] 3.2 Implement deduplication and deliberate allow-duplicates override; test Unicode/case/whitespace variants.
- [x] 3.3 Implement size/length limits with error reporting; cover empty, oversize, malformed and repeated list cases.
- [x] 3.4 Build mobile-friendly import preview and one-click confirmation flow, including single-item fast path.
- [x] 3.5 Implement sequential import progress and partial-failure reconciliation; keep drafts/failures for safe retry.

## 4. Shopping interactions and sync

- [x] 4.1 Render active items with count, distinct loading/empty/error/offline states.
- [x] 4.2 Implement optimistic completion that hides checked item and resyncs on success.
- [x] 4.3 Implement Undo within at least 10 seconds using status reset, and robust failure handling.
- [x] 4.4 Test simultaneous edits/two-client snapshots, stale events, reconnect and no duplicate insertion.
- [x] 4.5 Support optional nightly cleanup via documented HA automation only; do not create destructive automation unprompted.

## 5. User experience and accessibility

- [x] 5.1 Build touch-friendly iPhone layout and desktop responsive behavior; 44px touch targets.
- [x] 5.2 Respect Home Assistant themes and dark mode; no fixed colors or unbundled external assets.
- [x] 5.3 Provide meaningful keyboard navigation, screen-reader labels, live error notifications and reduced-motion treatment.
- [x] 5.4 Preserve input, cursor and focus on external list changes; prevent accidental duplicate submission.

## 6. Testing, CI and review

- [x] 6.1 Unit tests cover all parser acceptance cases in `fixtures/`.
- [x] 6.2 Integration tests cover HA fake subscribe/unsubscribe, fallback, CRUD, mutation errors and concurrent-client snapshots.
- [x] 6.3 Playwright tests exercise bulk import, completion, Undo, offline/error and mobile view with mocked `hass`.
- [x] 6.4 Add GitHub Actions workflow running install, lint, typecheck, unit tests, build and browser smoke tests.
- [x] 6.5 Perform independent critical review (Cursor review/subagent, Codex if configured); fix findings or record rationale.
- [x] 6.6 Verify no secrets, hard-coded private IPs, external runtime calls, XSS paths, or accidental destructive workflows.

## 7. Release handoff

- [x] 7.1 Produce standalone `dist/household-lists-card.js`, example YAML, version and SHA-256 checksum.
- [x] 7.2 Document manually copying to HA OS, resource registration, browser cache busting and rollback.
- [x] 7.3 Capture a browser mock screenshot/demo and update `docs/BUILD_STATUS.md` with accurate test commands/results.
- [x] 7.4 Run OpenSpec strict validation and all automated quality gates, record failures/limitations, and hand off release.

## Human acceptance after automated implementation (excluded from OpenSpec apply checkboxes)

- 8.1 User confirms existing `todo` entity works on actual HA OS Raspberry Pi 4.
- 8.2 User imports a ChatGPT grocery list and shops through iPhone Companion.
- 8.3 Fiancée tests synchronized updates, completion/Undo and dark mode on her iPhone.
- 8.4 User optionally enables overnight cleanup and verifies it only removes completed items.
- 8.5 User confirms uninstall/rollback leaves native shopping list intact.
