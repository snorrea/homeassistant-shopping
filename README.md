# Household Lists — OpenSpec-driven MVP

Custom Home Assistant Lovelace card for shared shopping lists backed by a native `todo` entity. Paste multiline groceries, complete items with Undo, and sync live through Home Assistant.

Build artifact: `dist/household-lists-card.js` (see `docs/BUILD_STATUS.md` and `docs/DEPLOYMENT_HOME_ASSISTANT_OS.md`).

## Product in one sentence

Paste a multi-line grocery list from ChatGPT or a website into a beautiful, reliable, shared Home Assistant list; tap to complete items, with Undo and optional nightly cleanup.

## Ground rules

- **Backend:** existing Home Assistant `todo` entity, initially `todo.shopping_list` if it exists on the target server. No independent database or server.
- **Frontend:** standalone, bundled TypeScript custom dashboard card, preferably Lit, registered as `custom:household-lists-card`.
- **Local-first:** all data goes through the authenticated Home Assistant frontend (`hass`) API. No third-party service, AI inference, or browser-to-cloud traffic.
- **Devices:** Home Assistant Companion app on two iPhones, Safari and desktop browser.
- **Delivery:** versioned single-file production JavaScript artifact and manual installation into `/config/www/`.
- **No unattended deployment:** agent builds and tests locally; the human explicitly installs and accepts the release.

## Repository contents

| File | Why it exists |
| --- | --- |
| `AGENTS.md` | Binding engineering instructions for coding agents |
| `openspec/config.yaml` | Spec-driven workflow context |
| `openspec/changes/build-household-lists-mvp/proposal.md` | Goal, scope and exclusions |
| `openspec/changes/build-household-lists-mvp/specs/*/spec.md` | Verifiable behavioral requirements |
| `openspec/changes/build-household-lists-mvp/design.md` | Architecture, HA API contracts, decisions |
| `openspec/changes/build-household-lists-mvp/tasks.md` | Ordered implementation and verification backlog |
| `docs/HA_ARCHITECTURE.md` | Home Assistant concepts and API reference for the agent |
| `docs/DEPLOYMENT_HOME_ASSISTANT_OS.md` | Raspberry Pi deployment and rollback guide |
| `docs/ACCEPTANCE_TESTS.md` | Human and automated acceptance matrix |
| `docs/CURSOR_LOOP.md` | Cursor `/loop` prompt and safe exit criteria |
| `fixtures/` | Representative bulk-paste content and expected parsing |

## Set up on your Mac

Install OpenSpec following <https://github.com/Fission-AI/OpenSpec> (standalone or `npm install -g @fission-ai/openspec@latest` on Node >= 22.12).

1. Unzip this package, open its folder in Cursor, and initialize Git (`git init`).
2. Run `openspec init --tools cursor` from the repository root to install Cursor's OpenSpec commands and skills. **Preserve the pre-written `openspec/config.yaml`, `openspec/changes/`, and all specifications.** If OpenSpec detects existing files, do not overwrite them; inspect `git diff` afterward. If your version already recognizes the existing OpenSpec project, use `openspec update` to generate/refresh the Cursor integration.
3. Run `openspec status --change build-household-lists-mvp` and `openspec validate build-household-lists-mvp --strict` (see `openspec --help` if syntax has changed).
4. Read `AGENTS.md`, then paste the `/loop` prompt from `docs/CURSOR_LOOP.md` into Cursor Agent mode. Because all artifacts are already authored, **do not invoke `/opsx:propose` to regenerate them**.
5. The implementation agent will create `src/`, `tests/`, `package.json`, a CI workflow and build artifacts.
6. Install the built JavaScript file on Home Assistant following `docs/DEPLOYMENT_HOME_ASSISTANT_OS.md`.

## Definition of done

All task checkboxes checked **with real evidence**, OpenSpec validation passing, lint/typecheck/unit tests and production build passing, browser-based simulated E2E smoke tests passing, security/accessibility review performed, deployable artifact present, installation and rollback instructions tested for consistency. **Actual iPhone/HA verification remains a separate human acceptance gate.** Do not fabricate it.

## Canonical documentation checked for this specification

- <https://github.com/Fission-AI/OpenSpec>
- <https://contributors.home-assistant.io/frontend/custom-ui/card/>
- <https://contributors.home-assistant.io/frontend/reference/hass-object/>
- <https://github.com/home-assistant/core/blob/dev/homeassistant/components/todo/__init__.py>
- <https://www.home-assistant.io/integrations/todo/>
- <https://www.home-assistant.io/actions/todo.get_items/>
- <https://www.home-assistant.io/actions/todo.update_item/>
- <https://cursor.com/changelog/shared-canvases>

Documentation may evolve; implementation must verify against the actual target version, not assume all internal APIs are stable.
