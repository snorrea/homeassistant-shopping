# Deploy Household List Intake to Home Assistant OS on Raspberry Pi 4

This is written for a Raspberry Pi 4 Model B running Home Assistant OS (`http://homeassistant.local:8123` / `smb://homeassistant.local`). Your IP may change. **These steps are performed by the human, not by the agent automatically.**

**Product layout:** place Home Assistant’s **native** shopping / to-do list card on the dashboard for viewing, check-off, and remove completed. Place **this intake card** on the same view for bulk paste/add only.

### Fast path (Mac) — build + Samba copy

```bash
npm run deploy:samba
```

Defaults to `smb://homeassistant.local/config/www/household-list-intake-card.js`. Override with `HA_SMB_HOST=…`. Bump Lovelace resource `?v=` yourself (see §C).

## A. Before installing

1. Confirm a `todo.*` entity (often `todo.shopping_list`) in **Developer tools → States**.
2. Confirm the native Shopping / to-do list UI works.
3. Take a Home Assistant backup.
4. Build locally:

```bash
npm ci
npm run lint
npm run typecheck
npm test
npm run build
npm run test:e2e
shasum -a 256 dist/household-list-intake-card.js
```

## B. Copy the built file

Copy `dist/household-list-intake-card.js` to `/config/www/household-list-intake-card.js` (Samba `config` share → `www/`, or File Editor / SSH).

## C. Register the JavaScript resource

**Settings → Dashboards → ⋮ → Resources:**

- URL: `/local/household-list-intake-card.js?v=0.3.0`
- Type: **JavaScript module**

**Migration from `household-lists-card`:** add the new resource, switch dashboard YAML to the new type, then remove the old resource/file when ready.

## D. Dashboard cards

Add a **native** list card (example; exact type may vary by HA version):

```yaml
type: todo-list
entity: todo.shopping_list
```

Add the intake companion:

```yaml
type: custom:household-list-intake-card
entity: todo.shopping_list
title: Add to list
```

Same `entity` on both. Save. You should not see `Custom element doesn't exist`.

## E. Smoke test

1. Paste a multiline grocery list into the intake card; confirm preview / add.
2. Confirm items appear on the **native** list (and the other phone) without relying on this card to show rows.
3. Complete / remove completed using the **native** list controls only.
4. Dark mode + iPhone keyboard: no horizontal scroll on the intake card.

## F. Remote access

Intake and native list both need Home Assistant reachable (home Wi‑Fi or Companion remote access: Nabu Casa or VPN). Do not expose port 8123 publicly.

## G. Optional: scheduled clear of completed items

Use native **Remove completed items**, or an optional automation (`examples/nightly-cleanup-automation.yaml`). The intake card never calls `todo.remove_completed_items`.

## H. Updating

1. Build + quality gates locally.
2. Back up previous JS in `/config/www/`.
3. Copy new `household-list-intake-card.js`.
4. Bump resource `?v=`; quit/reopen Companion if cached.

## I. Rollback / uninstall

1. Remove the intake card from the dashboard (keep native list).
2. Remove the resource / restore previous JS.
3. Optionally disable nightly cleanup automation.
4. Optionally delete the JS from `/config/www/`.

## J. Troubleshooting

| Symptom | Likely cause | Action |
| --- | --- | --- |
| `Custom element doesn't exist` | Wrong URL / old type name | Use `/local/household-list-intake-card.js?v=…` and `custom:household-list-intake-card` |
| Paste works but items unseen | Looking at intake card only | Check the native to-do list card / Shopping list UI |
| Offline / unauthorized | Connectivity or permissions | Confirm user can access the `todo.*` entity |
| Stale UI after deploy | Cache | Increment `?v=` and fully quit Companion |
