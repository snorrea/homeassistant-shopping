## Why

The bulk-paste companion is currently installed by copying a local build to Home Assistant. Marketplace and HACS distribution give other households an installable and updatable dashboard card.

## What Changes

- Package the existing intake card as one versioned release asset with a checksum.
- Select a writable Home Assistant to-do list and optional title in the dashboard editor.
- Keep existing intake YAML valid and support the original card type using the native To-do list with intake.
- Check the latest list before import and preserve unfinished items after a service failure.
- Document installation, migration, and release verification.

## Impact

The configured Home Assistant to-do provider owns the items and its permissions. The dashboard card uses the authenticated frontend session. The repository must be public for Marketplace and HACS distribution. A stable release and public-repository validation precede default catalog submission.
