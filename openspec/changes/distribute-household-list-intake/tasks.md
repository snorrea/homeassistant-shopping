## 1. Prepare the release

- [x] 1.1 Audit the current card and original YAML. Post the implementation plan on issue #1.
- [x] 1.2 Add the HACS manifest, license, standalone artifact verification, and tag-driven release workflow.

## 2. Verify dashboard behavior

- [x] 2.1 Add visual configuration and legacy YAML support with the native list.
- [x] 2.2 Test unavailable and read-only entities, concurrent list changes, and failed or interrupted imports.
- [x] 2.3 Verify the bundle in desktop and phone-width Chromium, including dark mode, keyboard focus, and Unicode item names.

## 3. Prepare and verify distribution

- [x] 3.1 Document installation, manual migration, rollback, and public rollout.
- [x] 3.2 Verify manual-resource migration on Home Assistant 2026.11 and exercise Marketplace's install and upgrade code with local release fixtures.
- [x] 3.3 Set public repository metadata and publish the release assets. See [public verification results](../../../docs/BUILD_STATUS.md).
- [ ] 3.3a Complete the owner review of historical public content before catalog submission.
- [x] 3.4 Verify a clean install and an update against public release assets.
- [ ] 3.5 Submit the repository to the default catalog after public validation and owner clearance.
