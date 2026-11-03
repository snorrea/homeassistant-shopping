# Deploy Household Lists to Home Assistant OS on Raspberry Pi 4

This is written for a Raspberry Pi 4 Model B running Home Assistant OS, already accessible at a LAN address (previously `http://homeassistant.local:8123`). Your IP may change; check the router's DHCP list if needed. **These steps are performed by the human, not by the agent automatically.**

## A. Before installing

1. Verify that Home Assistant is healthy. Open it in a browser, then **Settings → Developer tools → States**, and search for `todo.`. Write down the target entity ID, likely `todo.shopping_list`. If not present, enable **Shopping list** or create a **Local to-do** list in Settings → Devices & services.
2. Test adding an item in Home Assistant's existing to-do UI. Use a test list if possible; never erase existing groceries.
3. Take a Home Assistant backup (Settings → System → Backups), ideally stored off the Pi.
4. Build locally on MacBook, not on the Pi:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
shasum -a 256 dist/household-lists-card.js
```

5. Ensure `dist/household-lists-card.js` is a **single JS module** that needs no source maps, CDN, or extra chunk files at runtime.

## B. Copy the built file to Home Assistant OS

You are copying **a browser resource into the HA configuration folder**, not installing a Linux package or Docker image.

### Option 1 — Samba share (recommended for Mac)

1. In Home Assistant, go to **Settings → Apps → Install app**, find **Samba share** in the app store and install/configure it. Set a strong dedicated SMB username/password; follow the app's options (do not expose SMB to the internet).
2. In macOS Finder, choose **Go → Connect to Server** (`Cmd+K`). Enter `smb://homeassistant.local` (replace with current Pi IP) and connect using the Samba credentials, **not necessarily the HA account password**.
3. Open the `config` share. Create a directory `www` inside it if missing. This is `/config/www/` on the HA OS host.
4. Copy `dist/household-lists-card.js` to `config/www/household-lists-card.js`.
5. Check the file size and name. Do **not** rename it to `.txt` or place it inside `/config/custom_components/`.

### Option 2 — Studio Code Server / File Editor app

Install a trusted editor app on Home Assistant OS, find `/config/` and create `/config/www/`. Use the app's upload/file-copy method to place the **built JS file** there. Editing source TypeScript in HA is not required and is discouraged.

### Option 3 — trusted remote shell (advanced)

If you deliberately enable the Terminal & SSH app or an authenticated SSH/SFTP file transfer, copy only the JS file into `/config/www/`. Avoid enabling insecure root access or exposing SSH publicly. The Mac's `scp` works only if the appropriate HA SSH access has explicitly been configured.

## C. Register the JavaScript resource

In Home Assistant, find **Settings → Dashboards → (three dots) → Resources** (exact menu placement may vary by frontend version; advanced mode in your user profile may be required). Add a resource:

- URL: `/local/household-lists-card.js?v=0.1.0`
- Type: **JavaScript module**

`/local/` maps to `/config/www/`. Resource query parameter `v=0.1.0` is for client-side cache busting; increment it on every deployment.

**Do not** use the `/config/www/` filesystem path as the dashboard resource URL.

## D. Add the card to your dashboard

Choose **Edit dashboard → Add card → Manual/YAML** and insert:

```yaml
type: custom:household-lists-card
entity: todo.shopping_list
title: Shopping
hide_completed: true
```

Replace the entity ID with the one you verified. Save the dashboard. You should see the card, not `Custom element doesn't exist`.

If no entity is configured or it isn't `todo.*`, the card should explain what to fix.

## E. First real-world smoke test

1. Copy this text from ChatGPT or another app:

```
- Milk
- Eggs
- [ ] Tomatoes
1. Olive oil
2. Bread
```

2. Paste into the card on your iPhone. Confirm five candidate items and add them.
3. Open the list on your fiancée's phone: items should appear without manual reload while both clients are connected.
4. Complete `Milk` on one iPhone; it disappears from the active view on the other. Use Undo and confirm it returns.
5. Verify the same items in the built-in Home Assistant Shopping List interface (the card must not create a shadow list).
6. Toggle HA dark mode, try the iOS software keyboard, and check that there is no horizontal scrolling.

## F. IMPORTANT: shopping away from home

The card will work on home Wi-Fi immediately if HA is reachable. **It will not work in a supermarket on cellular data until the Home Assistant Companion app has secure remote access.** Choose one:

- **Home Assistant Cloud (Nabu Casa):** simpler managed remote access, subscription.
- **Tailscale/VPN:** private remote access; configure the iPhone's VPN to connect when needed. More setup and ensure it is reliable without manual intervention.

Avoid forwarding port 8123 directly from the public internet. Verify remote access by disabling Wi-Fi on both iPhones and loading the list on cellular before relying on it for shopping.

## G. Optional: automatically delete completed items every night

You asked for completed items to disappear. The custom card already hides them as soon as they are checked, while keeping Undo. If you also want **permanent deletion**, configure this HA automation yourself. It is off by default:

```yaml
alias: Household Lists - clear completed shopping items nightly
triggers:
  - trigger: time
    at: "03:00:00"
actions:
  - action: todo.remove_completed_items
    target:
      entity_id: todo.shopping_list
mode: single
```

Create it under Settings → Automations & scenes → Create automation → Edit in YAML, replacing the entity ID. Confirm the automation is enabled and check it does not touch other lists. **Permanent cleanup removes your ability to undo older completed items; the list might also be modified by other clients before 03:00.** Do not enable it while testing Undo if you expect to restore yesterday's completions.

## H. Updating the card

1. Build new version locally and run quality gates.
2. Back up the currently installed JS file by renaming to `household-lists-card.previous.js` in `/config/www/`.
3. Copy the new bundle over the active file.
4. Increment the dashboard resource URL query parameter, e.g. `?v=0.1.1`; save.
5. Reload the dashboard in Safari/Companion app; if still stale, fully quit/reopen the app or clear browser site cache.
6. Validate paste, completion, Undo and 2-client sync. No HA OS reboot is normally required for a JS-only resource change.

## I. Rollback / uninstall

1. Remove the custom card from the dashboard or revert it to the standard `todo-list` card.
2. Remove the resource entry, or copy the previous JS bundle back and revert resource version.
3. If added solely for this feature, disable the nightly cleanup automation.
4. Optionally delete the JS file from `/config/www/`.
5. Check the original `todo` entity and Shopping List still exist with all non-deleted items.

## J. Troubleshooting

| Symptom | Likely cause | Action |
| --- | --- | --- |
| `Custom element doesn't exist` | Incorrect URL/path, JS not loaded, bundle runtime error | Check `/local/household-lists-card.js?v=...`, network tab, JS console and registered element name |
| Card shows unauthorized/unavailable | No access to selected entity or invalid entity | Confirm logged-in user, entity id and native list visibility |
| Items count but no items | Tried to read entity numeric state instead of list items | Check `todo/item/list` and read/subscribe adapter |
| New items fail to appear on other phone | Broken subscription, no connectivity | Check both devices on same HA server, reconnect logic and logs |
| iPhone works at home but fails at supermarket | No secure remote access | Configure Nabu Casa or VPN; test on cellular |
| New code not visible | Browser/App cache | Increment resource URL version and reload app |
| Completed item cannot be undone | Cleanup ran, or item externally removed | Confirm deletion policy; do not silently recreate |
