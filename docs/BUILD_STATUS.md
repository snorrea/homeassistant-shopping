# Build status

## Public distribution checks · 2026-12-22

On a disposable Home Assistant Core 2026.11.0 instance with a writable Local To-do list, Edge loaded both supported card types from public GitHub releases.

- Installed v0.5.0 through the Marketplace API. The first install created `www`. Restarting Core enabled the new `/local` path. Imported two items and upgraded through Marketplace to [v0.6.0](https://github.com/snorrea/homeassistant-shopping/releases/tag/v0.6.0). The resource ID stayed the same, the URL changed to v0.6.0, and the saved dashboard and item IDs, names and states matched exactly.
- Removed the package and custom repository, then used **Marketplace → Add from link** and **Install** for v0.6.0. The served module matched the published SHA-256 file. Saved a title through the visual editor. At 390 × 844, confirmed a multiline import with Enter and completed an item with Space on the native list.
- Tested both manual filenames with the public v0.5.0 bundle. Removed each manual resource before installing v0.6.0. After reload, one Marketplace module served both YAML types. Active and completed items persisted and the legacy card imported two more items.
- [Public Marketplace validation](https://github.com/snorrea/homeassistant-shopping/actions/runs/51076175861) passed. Older standalone HACS and physical Companion devices were outside this test.

## Paste & Shop (v0.6.0)

The Marketplace name and card picker now use Paste & Shop. The SVG icon ships inside `dist/household-list-intake-card.js`. Both YAML types and the release filename are unchanged.

- `npm run build`, `npm run verify:distribution -- v0.6.0`, `eslint . --max-warnings 0` and `vitest run` passed (72 tests).
- `playwright test --config playwright.local.ts --workers=2 --output artifacts/paste-shop-qa` passed 17 checks on desktop and phone-width Edge. One mobile-only test was skipped on desktop. The local config selected Edge and port 4197.
- `openspec validate --changes --strict` passed all five changes. Browser checks used a mock dashboard. No live HA migration is required.

## Development dependencies

The combined Dependabot changes use Vitest 5 and Vite 6.4.6. The local build produced the same JavaScript SHA-256 as the published v0.5.0 asset. Runtime dependencies are unchanged. The privacy check recognizes Dependabot's exact public sign-off in commit messages only.

## Repository privacy

`npm run privacy` checks the committed history and runs the privacy tests. Follow [the release guide](RELEASING.md) to enable the local hook on each clone. No dashboard resource update is required.

## Configurable control language (v0.5.0)

The editor and YAML support six languages. English remains the default. The local artifact is `dist/household-list-intake-card.js`.

- `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` (72 tests), `npm run build` and `npm run verify:distribution` passed with LF line endings for the license.
- `openspec validate --changes --strict` passed all five changes.
- `playwright test --config playwright.local.ts --workers=2 --output artifacts/edge-run` passed 17 tests with one mobile-only test skipped on desktop. The temporary config used headless Edge on port 4197 with the repository's desktop and phone-width projects.
- No live Home Assistant deployment or physical device test. Native-speaker review is still welcome.

## Previous release checks

Updated 2026-11-13 for [Marketplace distribution](https://github.com/snorrea/homeassistant-shopping/issues/1).

The v0.4.0 candidate build emitted `dist/household-list-intake-card.js` with SHA-256 `8c20efe4c1f375878bb703706dbb46f75ed05231680ece94638bbd13a409e0f2`.

| Check                                                     | Result                                                                                                                                                   |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm ci`, `npm run lint`, `npm run typecheck`, `npm test` | Passed. 63 unit and integration tests.                                                                                                                   |
| `npm run build`, `npm run verify:distribution -- v0.4.0`  | Passed. Two builds were byte-identical. Verification rejected a mismatched tag.                                                                          |
| `npm run test:e2e`                                        | 15 passed using desktop and phone-width Chromium, with the mobile-only check skipped on desktop. Local runs used the available Chromium headless binary. |
| OpenSpec 2.0.0 strict validation                          | Passed for `build-household-lists-mvp`, `intake-only-companion-card`, and `distribute-household-list-intake`.                                            |
| `actionlint`                                              | Passed.                                                                                                                                                  |
| Home Assistant Core 2026.11.0                             | Verified the manual upgrade from 0.3.8, both YAML types, native Local To-do data, the editor, and concurrent list changes on a disposable instance.      |
| Marketplace Core 2026.11.0                                | With local release fixtures, verified first install and upgrade of the bundle and checksum, and confirmed the same dashboard resource was updated.       |
