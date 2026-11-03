# Agent instructions — Household Lists

## Objective

Implement the complete and bounded MVP described by `openspec/changes/build-household-lists-mvp/`. Treat the spec deltas as the behavioral contract, `design.md` as the architectural baseline, and `tasks.md` as the authoritative progress ledger. Read `docs/HA_ARCHITECTURE.md` before writing integration code.

## Process

1. Inspect all change artifacts; run OpenSpec validation. Correct structural validation issues without silently changing product scope.
2. Create an incremental implementation plan tied to `tasks.md`. Implement a working vertical slice before polishing.
3. For each requirement, add automated tests where feasible. Run focused tests after each edit and full quality gates at meaningful milestones.
4. Mark a task `[x]` only when it is implemented and verified. If blocked, leave it unchecked and document why.
5. Perform a separate critical review (Cursor review agent/subagent or Codex CLI **if available and permitted**). Fix actionable findings. Reviews do not supersede tests.
6. Keep a short `docs/BUILD_STATUS.md` containing completed work, exact commands/results, limitations, remaining tasks, and latest artifact path. Update it after each meaningful iteration so loops are restartable.
7. Stop on success or a genuine external blocker, not simply when an AI reviewer says it looks good.

## Engineering constraints

- No custom HA Python integration, new database, external API, Firebase/Supabase, independent backend, or persistent secrets.
- No LLM at runtime; this is deterministic list handling. Avoid complex ingredient categorization or NLP.
- Never embed Home Assistant credentials, long-lived access tokens, cookies, Wi-Fi details, or household personal data in source, scripts, CI or logs.
- Do not access, modify, or deploy to a live Home Assistant instance without explicit user authorization. No port-forwarding, DNS modification, router changes, or dashboard mutations.
- Use a supported `hass` object interface from a custom card. Prefer the item subscription if confirmed on target HA version; implement the documented adapter/fallback strategy.
- Lit/custom elements plus TypeScript are preferred, with a single bundled JavaScript module and locally bundled dependencies. Do not fetch runtime assets from a CDN.
- Strict TypeScript, lint/format, Vitest tests, browser smoke tests, GitHub Actions. npm + lockfile is an acceptable default.
- Render item content as untrusted text. Never inject HTML (`innerHTML`, `unsafeHTML`) from item names.
- No destructive cleanup on check-off: use `status: completed`, hide locally, expose Undo. Backend deletion is an explicit optional HA automation, not an automatic frontend side-effect.
- Do not overengineer: no custom editor, metadata persistence, tags, quantity parsing, categories, accounts, mobile share extension or persistent offline queue in MVP.

## Completion gate

- All specified mandatory scenarios implemented.
- `openspec validate build-household-lists-mvp --strict` passes, or document an exact CLI version-compatible equivalent.
- `npm ci`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`, `npm run test:e2e` pass (tests may use mocks; list any unavailable infrastructure honestly).
- Build output `dist/household-list-intake-card.js` exists, is browser-loadable as an ES module and has no external runtime dependency.
- Deployment README, rollback instructions, release version, sample YAML and screenshot/demo are available.
- Agent has not falsely claimed an actual Raspberry Pi test or actual iPhone test.

## Resume behavior for Cursor /loop

Before doing any work in a repeated run, read `docs/BUILD_STATUS.md` and unchecked `tasks.md` entries. Work on the highest-impact remaining item, run tests, update the ledger, and stop the recurring loop when all automated quality gates pass. After three unsuccessful retries of the same root-cause without any change in evidence, report a specific blocker and stop rather than spinning.
