![Paste & Shop. One paste. One checkbox per line.](docs/images/paste-shop.png)

# Paste & Shop

**Twelve ingredients shouldn’t take twelve taps on Add.**

Copy the ingredients from a recipe, paste them into Home Assistant and confirm. Each line becomes a separate shopping list item you can check off. Already have milk on the list? Paste & Shop skips the duplicate.

- **Type or paste one item per line.** Bullets, numbers and checkboxes are welcome. Quantities stay with the item.
- **Review a batch before adding.** See what’s new and how many duplicates were skipped. Want the extras? Turn on **Allow duplicates**.
- **Shop together.** Use your existing Home Assistant shopping list. Everyone with edit access can check off items in the native To-do list card.

| One paste                                                               | Review the new items                                                                |
| ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| ![Paste three shopping items into Paste & Shop](docs/images/intake.png) | ![Preview two new items with one duplicate skipped](docs/images/import-preview.png) |

Already using **Household List Intake**? Update in place. Your dashboard configuration and shopping list stay the same.

## Requirements

- Home Assistant 2024.11 or later and a current browser or Companion app.
- A writable `todo.*` entity, such as a Local To-do or Shopping list. The card needs permission to read the list and add items.
- Dashboard editing access. For automatic resource setup, use a dashboard with resources managed in the UI.

Choose the control language in the card editor. Pasted items support Unicode and keep their original text.

## Install

### Home Assistant Marketplace

1. In Home Assistant 2026.11 or later, open **Settings → Marketplace** and select **Add from link**. Connect your GitHub account if prompted.
2. Enter `https://github.com/snorrea/homeassistant-shopping`, open **Paste & Shop**, and select **Install**.
3. Reload Home Assistant in your browser or reopen the Companion app. If Marketplace created the `www` folder for the first time and the module returns HTTP 404, restart Home Assistant once to enable `/local`, then reload.
4. In dashboard edit mode, choose **Add card → Paste & Shop** and select your to-do entity. Add a native **To-do list** card with the same entity to view and check off items.

### HACS

On older Home Assistant versions with HACS installed, open **HACS → ⋮ → Custom repositories**. Add the same repository URL and choose **Dashboard**. Download **Paste & Shop**, reload the frontend, and add the card to your dashboard.

### Manual

1. Download `household-list-intake-card.js` from [GitHub Releases](https://github.com/snorrea/homeassistant-shopping/releases), or build it from source.
2. Copy it to `/config/www/household-list-intake-card.js`. If you created `www` for the first time, restart Home Assistant so it serves the directory at `/local/`.
3. Under **Settings → Dashboards → ⋮ → Resources**, add `/local/household-list-intake-card.js?v=0.6.0` as a **JavaScript module**. Use the downloaded version in `?v=` and update it whenever you replace the file. For YAML-managed resources, add the same URL with `type: module` under `lovelace.resources`.
4. Reload the frontend, then add **Paste & Shop** from the card picker.

See the [migration and rollback guide](docs/DEPLOYMENT_HOME_ASSISTANT_OS.md) if you already load either card from `/local/`.

## Configure

The card editor offers a to-do entity selector, a language selector and an optional title. The same settings are available in YAML.

```yaml
type: custom:household-list-intake-card
entity: todo.pantry
language: nb
```

| Option     | Required | Description                                                                                                        |
| ---------- | -------- | ------------------------------------------------------------------------------------------------------------------ |
| `entity`   | Yes      | The `todo.*` entity that receives the items                                                                        |
| `title`    | No       | The card heading. Defaults to **Add to list** in the selected language                                             |
| `language` | No       | English (`en`, default), French (`fr`), German (`de`), Norwegian Bokmål (`nb`), Icelandic (`is`) or Faroese (`fo`) |

The example displays **Legg til i listen**. The language applies to this card’s editor, controls and feedback, including when using the legacy `custom:household-lists-card` type. Unsupported values fall back to English. Custom titles, list names and messages sent by Home Assistant are preserved. The native To-do list card follows Home Assistant’s language.

Use the native To-do list card's **Hide completed items** setting to control which items it shows. Completed items can be added again. The [example dashboard](examples/dashboard-card.yaml) includes both cards.

## Build from source

```sh
npm ci
npm run build
npm run verify:distribution
```

Use Node.js 22.12+ on the 22.x line (used in CI), 24.x or 26+ for development. The build produces `dist/household-list-intake-card.js`. The module includes its dependencies and can be copied directly to Home Assistant.

[Release and catalog instructions](docs/RELEASING.md) · [MIT license](LICENSE)
