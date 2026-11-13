# Dashboard resource migration and rollback

Home Assistant stores your list items in the existing `todo.*` entity. Switching the dashboard resource or card configuration uses the same list.

## Migrate an existing manual resource

1. Save a copy of your dashboard YAML and the old JavaScript file so you can roll back.
2. Remove the existing manual resource from **Settings → Dashboards → ⋮ → Resources** or from `lovelace.resources`. Check for both `/local/household-list-intake-card.js` and the original `/local/household-lists-card.js`, including URLs with a version query string. If the old resource was configured under `frontend.extra_module_url`, remove it there and restart Home Assistant.
3. Install Household List Intake from Marketplace or HACS. With UI-managed resources, the installer adds its own JavaScript module URL. With YAML-managed resources, add the URL for your installer as a `module` resource and update its version query string on upgrade.
   - Marketplace uses `/local/community/homeassistant-shopping/household-list-intake-card.js`.
   - HACS uses `/hacsfiles/homeassistant-shopping/household-list-intake-card.js`.
4. Fully reload the dashboard or quit and reopen the Companion app. Check that there is one resource for the card and test a paste against the same `todo.*` entity.

Both existing card types can use the new module:

| Existing type                       | Dashboard behavior after migration                                                                                                                                                                                                                                        |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `custom:household-list-intake-card` | Keep its `entity` and optional `title`. Pair it with a native To-do list card.                                                                                                                                                                                            |
| `custom:household-lists-card`       | Keep its `entity`, optional `title`, and optional `hide_completed`. It displays a native To-do list and the intake card together. The native card handles completion. To uncheck a completed item, make the completed section visible by setting `hide_completed: false`. |

The original card type defaults to hiding completed items, as it did before. You can also replace it with [two separate dashboard cards](../examples/dashboard-card.yaml) for more control over layout and native list settings.

## Continue using a manual resource

Use the [manual install instructions](../README.md#manual). To replace a deployed bundle from a Mac, mount the Home Assistant Samba `config` share first and run `npm run deploy:samba`. To mount it through the script, set `HA_SMB_HOST` to your Home Assistant hostname or IP address. Change the version query string on the resource and reload the frontend.

## Roll back

1. For a Marketplace or HACS install, reinstall the previous version if it is available. If you previously installed manually, uninstall the Marketplace or HACS copy, restore your old file and resource, and restore the saved dashboard YAML if you changed it.
2. For a manual-only install, restore the previous JavaScript file and use a fresh query string on its resource URL.
3. Reload the frontend and check the native To-do list.

## Troubleshooting

| Symptom                            | Check                                                                                                         |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Custom element doesn't exist       | Check the resource is a JavaScript module, its URL loads, and the frontend has been reloaded.                 |
| An old card still appears          | Remove the old resource URL and reload. A tab can keep the first registration until it reloads.               |
| The Add to list button is disabled | Check that the configured entity is available and supports adding items, and that your account can access it. |
| Items import but aren't visible    | Open the native To-do list card or to-do panel for the same entity.                                           |
