## Release build

The HACS manifest names the existing bundle so the GitHub repository can keep its current name. Vite embeds the package version and license notices. Release CI produces the same single module tested by Playwright. The release workflow checks the tag and SHA-256 before publishing the assets and generated notes.

## Card compatibility

The current card remains intake-only. The legacy YAML type creates a Home Assistant vertical stack with the native To-do list and intake card. Both use the configured entity, and the native list receives the legacy title and completed-item preference. The editor returns complete YAML and shows the completed-item control for the legacy type.

## To-do data

The card uses the authenticated Home Assistant connection for reads and writes. It falls back to the `todo.get_items` service if necessary. Import checks the latest list, uses newer subscription updates between writes, and keeps unfinished lines if the provider fails. Home Assistant offers separate read and add operations, so simultaneous clients can still race.
