# Build with Cursor /loop

Cursor introduced built-in `/loop` in May 2026. It can repeat a prompt on a local schedule or at an agent-selected cadence. It is distinct from `/opsx-apply` (OpenSpec's apply command for Cursor). This repo already has all OpenSpec artifacts, so the agent should **implement**, not regenerate, them.

## Preconditions

1. Open repository root in Cursor.
2. Install OpenSpec CLI and run `openspec init --tools cursor` (or `openspec update`) without overwriting this specification.
3. Verify `openspec status --change build-household-lists-mvp` and strict validation. Initialize Git before starting.
4. Use Cursor **Agent** mode with terminal access. Keep the folder open. Configure approvals so routine builds/tests are permitted but secrets, deployments, file deletion outside this repo, GitHub publication and destructive commands require permission.

## Copy-paste this command into Cursor Agent chat

```text
/loop Implement the existing OpenSpec change build-household-lists-mvp to automated-ready completion. Read AGENTS.md, README.md, docs/HA_ARCHITECTURE.md, docs/ACCEPTANCE_TESTS.md and all files under openspec/changes/build-household-lists-mvp before changing code. Do NOT regenerate the spec. On each iteration: read tasks.md and docs/BUILD_STATUS.md (create if absent); complete the highest-priority unchecked engineering tasks; add or fix tests; run relevant checks; obtain independent critical review when feasible; fix defects; check off only verified work; update BUILD_STATUS.md with exact evidence and next action. Continue until strict OpenSpec validation, npm ci, lint, typecheck, unit tests, build and browser E2E tests all pass, all engineering tasks in sections 1-7 are verified, and dist/household-lists-card.js plus deployment/rollback docs exist. Do NOT mark section 8 human-only tasks complete. Do NOT connect to or modify my real Home Assistant, publish packages, create cloud services, or use secrets without explicit authorization. If the same root cause remains blocked after three evidence-based attempts, record blocker and stop. When complete, stop the loop and report artifact path, gate results, reviewer findings, remaining human acceptance checks.
```

Omitting a fixed interval tells Cursor to choose a cadence. If you prefer a fixed check-in interval, prepend `5m` after `/loop` (for example `/loop 5m Implement ...`). Fixed-interval loops should not be left running after completion. Verify the selected `/loop` skill displays and accepts the command in your installed Cursor version.

### Alternative when available

Cursor also supports `/goal` for **continuous build-to-outcome work** rather than scheduled wakeups. If you find `/loop` needlessly pauses the agent, paste the same objective after `/goal`, removing the `/loop` prefix. OpenSpec's `/opsx-apply` or `/opsx:apply` is also a valid one-shot way to begin implementing the existing change. Cursor's OpenSpec command naming varies with CLI/tool integration (`/opsx-apply` is often used in Cursor).

## Review strategy

- After each substantial stage, ask a **separate** Cursor review agent/subagent (or Codex CLI if installed) to inspect changes against OpenSpec scenarios; do not let review feedback change specifications silently.
- Use bug review for logic and regression analysis, security review for the final pass focusing on XSS, frontend permissions and remote API usage. These are complementary, neither is a substitute for real tests.
- Do not run two writers on one working tree simultaneously; make reviewer read-only, or use isolated Git worktrees/PR reviews.
- Record review findings as actionable tasks and re-run all gates after fixes.

## Stopping criteria

Stop successfully only when the automated gate in `docs/ACCEPTANCE_TESTS.md` passes and the release bundle/docs exist. Stop with a **blocker report** if a required credential, Home Assistant access, network availability or incompatible upstream API prevents verification that cannot be simulated. Do not equate `all checkbox x` with successful code without real test output. If no test runner is available, disclose that and stop rather than faking a pass.

## Cost control

Use narrow test runs for quick iterations; run the full gate near milestone completion. Avoid repeated speculative broad web searches once contracts are verified, and avoid infinite retry loops. Review actual logs and changed files each iteration. `/loop` is local; do not expect it to keep working after the Cursor environment or associated session is stopped.
