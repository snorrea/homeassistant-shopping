# Build status — intake-only companion card

Last updated: 2026-11-03 (import preview overlay → `0.3.7`)

## Verdict

**Automated-ready.** Card is bulk paste/add only (`household-list-intake-card`). Native HA to-do list owns viewing / check-off / remove completed. Human Pi/iPhone acceptance not claimed.

## Artifact

| Item | Value |
| --- | --- |
| Version | `0.3.7` |
| Element | `household-list-intake-card` |
| Bundle | `dist/household-list-intake-card.js` |
| SHA-256 | `10b113620bf9f9381796d46c62d17639cd16ada8318f43f06d5f5d3d032bbc02` |

## Quality loop (4/4 complete — stopped)

| Pass | Version | Highlights |
| --- | --- | --- |
| 1 | `0.3.3` | Slim types; incomplete summaries only; privatize adapter helpers |
| 2 | `0.3.4` | `canCreateItems()`; Lit update deferral |
| 3 | `0.3.5` | `todo-id` module; drop idle/unused preview field/dead CSS |
| 4 | `0.3.6` | Drop unread `ImportProgress.remaining`, unused dedupe array, `friendly_name` |

Further extraction of the Lit card into controllers would be overengineering for this MVP.

## Quality gates

```text
npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
# → 52 unit/integration + 9 e2e passed
```

## Redeploy

1. `npm run deploy:samba`
2. Resource `/local/household-list-intake-card.js?v=0.3.7`
