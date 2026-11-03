# Build status — intake-only companion card

Last updated: 2026-11-03 (`intake-only-companion-card`)

## Verdict

**Automated-ready.** Card is bulk paste/add only (`household-list-intake-card`). Native HA to-do list owns viewing / check-off / remove completed. Human Pi/iPhone acceptance not claimed.

## Artifact

| Item | Value |
| --- | --- |
| Version | `0.3.0` |
| Element | `household-list-intake-card` |
| Bundle | `dist/household-list-intake-card.js` |
| SHA-256 | `386771eaa7ff4964bb438f697b72b355eeba0eb00e9e45e8a5502b4737511ffb` |

## Bugbot review–fix

- Round 1: P1 CI old artifact name; P1 Add enabled without dedupe snapshot → fixed.
- Round 2: no actionable P0–P2.
| Sample | `examples/dashboard-card.yaml` |

## Quality gates

```text
openspec validate intake-only-companion-card --strict
npm run lint && npm run typecheck && npm test && npm run build && npm run test:e2e
```

## Redeploy

1. `npm run deploy:samba`
2. Resource `/local/household-list-intake-card.js?v=0.3.0`
3. Dashboard: native `todo-list` + `custom:household-list-intake-card`
4. Remove old `household-lists-card` resource when ready
