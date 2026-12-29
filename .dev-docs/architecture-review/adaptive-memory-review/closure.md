# Acceptance record

The [design review](README.md) is complete. Reopen for scope leakage,
premature credit, hidden provider cost or ambiguous attribution.
The [evaluation](ab-results.md) found 153/292 hits after a file read with
feedback versus 146/292 on the preceding event-memory version. Freezing
feedback gave 154 hits. No 100× claim is justified.

## Implementation and checks

| Capability | Implementation | Evidence |
| --- | --- | --- |
| Semantic event matching | Local English and Chinese concepts, diagnostic families and identifier terms | Conflicting intent and paraphrase tests, historical ranking |
| Causal memory | Failure, tentative diagnosis, relevant edit and identical check rerun | Real Node and historical regression checks, negative controls for attribution |
| Pre-action warning | Nonblocking tool hook for reversals, repeated changes and unchanged check reruns | Three observed reversals and three benign controls, real SDK pre-write notification |
| Cross-project transfer | Opt-in shared projection of allowlisted classes with timestamps | Two successful repairs required, project isolation, removal and read-only tests |
| Ordered reuse | Bounded read, edit or write sequence with a terminal check | Restart, progression and deduplication tests, historical replay |
| Adaptive ranking | Smoothed local weights per task context and signal | Positive and negative updates, concurrent writes, bounded history and frozen ablation |
| Per-record comparison | Ranked alternative for explicit matches and opt-in random assignment | Shown, withheld, ungraded and late intervention tests, no causal claim from a small sample |
| Longitudinal measurement | Three paired arms over the same chronology with delayed labels | 804 historical records, 292 held-out tasks and four consecutive windows |

## PR self-check

- [x] The [package map](../../../packages/mem-core/AGENT.md), [adaptive
  map](../../../packages/mem-core/src/adaptive/AGENT.md), [benchmark
  map](../../../scripts/benchmarks/memory/AGENT.md), P3 contracts and
  [controls](../../../docs/session-controls.md) cover the implementation.
  No new extension directory, shared contract, runtime dependency,
  cross-layer import or global service was needed.
- [x] Ran `npm run verify:dip`, `npm run verify:quality`,
  `npm run verify:package-boundary`, `npm run build` and
  `npx tsc --noEmit`. All five passed. Concurrent edits under Grub
  temporarily broke the shared checkout type check. It passed on rerun
  without a change to Grub by this task.
- [x] Repeated the five gates in an isolated archive of `372ea999` plus
  the cumulative memory changes and installed dependencies. The distribution
  boundary check, structure check, script type check, verification contract
  (35 tests), CLI version smoke and all 89 package tests also passed.
  The size baseline still contains 37 existing oversized files.
- [x] Built `catui-mem` separately. Its explicit npm test list passed
  81 tests. The complete package test glob passed 89, including tests
  outside that list. No structural baseline was changed.
- [x] Compared TypeScript export names of nine host entries and two
  package entries against the base. None changed. The historical root
  symbol snapshot predates the SDK split as described in the
  [previous review](../event-memory-review/closure.md). Storage additions
  are local. The ambient hook name already exists in the published host.
- [x] Ranking, learning, warnings, transfer and experiments add no
  provider calls. Three hints at most share the existing 5% reserve
  capped at 1,200 characters. The measured local time cost and provider
  budget are in the [results](ab-results.md).
- [x] Ran the built SDK with real local tools through failure, repair,
  verification, restart and reversal. Verified that advice does not
  block execution. Covered stale records, permission denials, pause,
  read-only, off, forgetting and isolation in automated tests.
- [x] The pre-implementation review and its three finding cards are
  linked in the [decision](README.md). No publication or remote changes.

## Limits

Closed-vocabulary matching can miss new wording. File size and modification
time cannot detect every replacement. Warnings require supporting evidence.
Only recognized foreground checks can close a repair chain. Other records
may carry overlapping information during a withholding trial. Historical
labels differ from live verification outcomes. Reassess the weighting
policy on new data before attributing improvements to continual learning.
