# Build status — Household Lists MVP

Last updated: 2026-11-03 (Bugbot review–fix loop, 4 rounds)

## Verdict

**Automated-ready.** OpenSpec tasks 1–7 verified. Bugbot review loop (4 rounds) ended with **no actionable P0–P2 defects**. Human Pi / iPhone acceptance (§8) remains open and is **not** claimed here.

## Artifact

| Item | Value |
| --- | --- |
| Version | `0.1.0` |
| Bundle | `dist/household-lists-card.js` (~60.6 kB) |
| SHA-256 | `cb53a2a95ce94e8642483ab5fb56abc4292fe763f1e2a7ecba2c772cf9003156` |
| Checksum file | `dist/household-lists-card.js.sha256` |
| Screenshots | `artifacts/screenshots/shopping-chromium-desktop.png`, `shopping-chromium-iphone.png` |
| Sample YAML | `examples/dashboard-card.yaml` |
| Optional cleanup | `examples/nightly-cleanup-automation.yaml` |
| Deploy guide | `docs/DEPLOYMENT_HOME_ASSISTANT_OS.md` |
| Assumptions | `docs/ASSUMPTIONS.md` |

## Quality gates (this machine)

```text
openspec validate build-household-lists-mvp --strict   # pass
npm ci                                                  # pass
npm run lint                                            # pass
npm run typecheck                                       # pass
npm test                                                # 39 passed
npm run build                                           # pass
PLAYWRIGHT_BROWSERS_PATH=$PWD/.playwright-browsers \
  npx playwright test                                   # 9 passed, 1 skipped
shasum -a 256 dist/household-lists-card.js
npm audit --omit=dev                                    # 0 vulnerabilities
```

## Critical review (task 6.5)

Independent review: [Critical MVP code review](b8b1b06b-a664-492a-9f5f-bf814535a522) — initial verdict **NEEDS_FIX**.

### Fixed (critical)

1. `get_items` fallback now uses HA `callService(..., notifyOnError=false, returnResponse=true)` and errors if the response is missing.
2. HA plain `{code,message}` rejects are classified (unauthorized / not-found).
3. Import/mutation error messages are no longer cleared by `_receiveItems` refresh.
4. Indented/tab-prefixed bullets stripped; bare markers ignored.
5. Allow-duplicates preview is shown whenever duplicates were skipped (including all-duplicate pastes).

### Fixed (selected medium)

- Per-request read sequence; entity change clears undo/preview/busy state.
- Optimistic rollback before/without relying solely on refresh.
- Per-uid busy set; keyed `repeat()` list rendering; removed leaked `itemKey` sr-only text.
- Deduping always uses incomplete items only; Undo offline/import guards + retry affordance.
- Card-level tests for uid completion, failure restore, Undo, XSS text, draft preserve, allow-duplicates.

### Accepted / deferred medium (rationale)

- Fallback refresh still keys off entity numeric state (HA limitation; post-write refresh + visibility help).
- Not every mandatory scenario has a dedicated e2e case; coverage is split across unit/integration/e2e.
- `hide_completed: false` still shows completed rows as completable controls (MVP default is hide).
- Full “unconfirmed add” UI chrome deferred; message warns refresh may show already-saved items.

## Limitations

- E2E uses mocked `hass`, not live Home Assistant.
- No agent access to the household Raspberry Pi or iPhones — §8 is human-only.
- Optional nightly cleanup is documentation-only; the card never enables it.

## Loop

Stopped after verified automated-ready completion. Do not re-arm unless new defects are found.
