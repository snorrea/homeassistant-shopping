# Household List Intake

[![CI](https://github.com/snorrea/homeassistant-shopping/actions/workflows/ci.yml/badge.svg)](https://github.com/snorrea/homeassistant-shopping/actions/workflows/ci.yml)

A Lovelace **companion card** for bulk-pasting groceries into a Home Assistant `todo` entity.

Use it next to the **native Shopping / To-do list** card. This card adds items; the native card shows them, checks them off, and clears completed entries.

![Home Assistant](https://img.shields.io/badge/Home%20Assistant-2024.11+-41BDF5?logo=home-assistant&logoColor=white)
![License](https://img.shields.io/badge/license-see%20repo-lightgrey)

## Features

- Paste a multi-line list (ChatGPT, recipes, notes) in one go
- Preview before import, with duplicate detection against **incomplete** items
- Optional “Allow duplicates” when you really want another `Milk`
- Progress feedback while items are added
- Single self-contained JS module — no CDN, no cloud, no custom integration
- Works with the authenticated `hass` object only (local / Companion remote access)

## Installation

### Manual

1. Build from source (`npm ci && npm run build`) and take `dist/household-list-intake-card.js` (or grab a release asset when one is published).
2. Copy the file to Home Assistant:

   ```text
   /config/www/household-list-intake-card.js
   ```

3. **Settings → Dashboards → ⋮ → Resources** → Add resource:

   | Field | Value |
   | --- | --- |
   | URL | `/local/household-list-intake-card.js?v=0.3.8` |
   | Type | JavaScript module |

4. Bump `?v=` whenever you replace the file so browsers pick up the new build.

> **Tip (Mac + Samba):** with the Samba share add-on mounted, from this repo you can run `npm run deploy:samba` to build and copy the file to the Pi. You still add/update the Lovelace resource yourself.

### HACS

Not published to HACS yet. Manual install only for now.

## Configuration

Place a **native** to-do list and this intake card on the same view (same `entity`):

```yaml
# Native list — view, complete, remove completed
type: todo-list
entity: todo.shopping_list

# Intake companion — bulk paste only
type: custom:household-list-intake-card
entity: todo.shopping_list
title: Add to list
```

### Options

| Name | Type | Required | Default | Description |
| --- | --- | --- | --- | --- |
| `entity` | string | yes | — | A `todo.*` entity (e.g. `todo.shopping_list`) |
| `title` | string | no | `Add to list` | Card heading |

## How it works

1. Paste lines into the card (bullets, numbers, and checkboxes are stripped).
2. Confirm the preview if more than one new item (or if duplicates were skipped).
3. Items appear on the **native** shopping / to-do list — not inside this card.

Completed items on the native list do **not** block “buy again”: only incomplete names are treated as duplicates.

## Building from source

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
# optional: npm run test:e2e
```

Artifact: `dist/household-list-intake-card.js`

Pi-oriented install notes: [`docs/DEPLOYMENT_HOME_ASSISTANT_OS.md`](docs/DEPLOYMENT_HOME_ASSISTANT_OS.md)

## Optional: clear completed overnight

The intake card never deletes items. Use the native list’s **Remove completed items**, or add an automation such as [`examples/nightly-cleanup-automation.yaml`](examples/nightly-cleanup-automation.yaml).

## Development notes

This repo is OpenSpec-driven. Agent instructions live in [`AGENTS.md`](AGENTS.md). Product and architecture notes are under [`docs/`](docs/) and [`openspec/changes/`](openspec/changes/).

## License

See the repository for license terms.
