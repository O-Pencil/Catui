# P4 acceptance

The [design review](README.md) used P3 at `71843783`. All configured gates passed. Additional ACP and TUI suites reproduced four existing failures on both revisions.

## Source change

Run `node scripts/benchmarks/source-size.mjs 71843783` and repeat at the P4 revision. Under the [P0 counting rules](../code-reduction-review/findings/R01-measurement.md), production grew from 724 to 728 files and shrank from 129,064 to 126,651 code lines (1.87%) and from 166,729 to 163,849 physical lines. Counts include all new helpers and exclude unrelated edits in the active checkout.

| Area | Net code lines removed | Net physical lines removed |
| --- | ---: | ---: |
| Terminal key protocols | 467 | 552 |
| Package management and resource discovery | 664 | 769 |
| Interactive selectors, controller wiring and updates | 607 | 681 |
| Session persistence, projections and queues | 343 | 413 |
| ACP and RPC adapters | 332 | 465 |
| Total production | 2,413 | 2,880 |

Tests grew by 313 physical lines. Across JS/TS, 5,070 deletions and 2,503 additions removed 2,567 physical lines, from 337,791 to 335,224. Relative to the original `372ea99`, P1–P4 removed 7,355 production code lines (5.49%), 8,669 production physical lines and 7,534 physical lines across all JS/TS. The initial 40–50% challenge remains unmet.

## Behavior comparisons

- S01 matched 23,815,656 key checks over 8,374 inputs, 1,422 identifiers and both protocol modes. Parse, release, repeat and Key helper comparisons also matched. Matching retains the extra CSI aliases that parsing leaves unnamed.
- S02 matched 378 package discovery scenarios, 64 loader scenarios and 48 source operations with 215 simulated npm and Git invocations. Checked filtered order, first-wins attribution, project and user precedence, overrides, restricted loading, temporary updates and failures.
- S03 matched 12,600 selector frame pairs over two themes and four widths. The comparison caught an extra blank line before the model list, corrected before acceptance. Resource and callback checks matched 444 events. Update flow simulations matched 2,557 events and 1,419 frame pairs across 182 cases.
- S04 matched 10,140 journal operations, 56 serialized journals with reload, four migration inputs and 231 listing fixtures. Checks included failed writes, label changes, multiple compactions and 462 progress calls. Another 2,400 queue cases matched 5,658 effects and promise timing, including direct command rejection, templates, skills, input hooks and image order.
- S05 matched 1,516 ACP operations with 11,134 trace entries and 384 RPC scenarios covering command replies, errors, reconnect and null versus omitted fields. All 6,561 combinations of omitted, reset and assigned loop policy fields matched. The adapters retain separate command semantics.
- The larger comparisons ran locally. Reusable coverage is in `test:commands`, `test:runtime-owners`, `test:sessions` and `test:harness-critical`. Both print replays passed. All 16 harness scenarios passed with zero replay divergences, policy violations or unpaired calls. All 30 offline model cases matched after excluding timing. With a fixed clock and normalized temporary paths, the 109 serialized prompts and schemas matched P3 (204,667 prompt bytes and 734,753 schema bytes).

## Gates and PR self-check

- `npm run verify:full` passed 1,228 test invocations with zero failures or skips. DIP, quality, static and built package boundaries, build and type checks passed. Separate `npx tsc --noEmit` and diagnostics on the six changed test files passed. Oversized files fell from 37 to 32 without editing the baseline. The same 209 focused tests passed on P3 and P4. An integrated snapshot with the active checkout changes passed the five gates, structure, built package checks and all 209 focused tests. These test counts overlap.
- All nine published entry declarations and 220 entry/name pairs matched. The delta against the historical 296-symbol baseline is unchanged. The TypeScript checker matched public members and constructor argument types on the session module, its published subpath and three selectors. Public declarations for the key library, package and resource managers, session facade, interactive controller, updater, ACP and RPC matched after excluding comments and private members.
- The existing module boundaries, P1/P2 maps and P3 headers were checked. No dependency, reverse runtime import, service locator, activation rule, protocol, model call, tool schema or prompt was added. The settings forwarding mixin stays explicit. A mapped type dropped documentation on 51 public methods, and a second method list would duplicate the contract.
- Additional tests on the same expanded fixtures passed 426/429 in `npm run test --workspace @catui/tui` and 3/4 in `node --test --import tsx test/acp-mode.test.ts` on both revisions. The three first-frame cursor and image cell-size assertions remain open. ACP still advertises the extension command `/memory` while the test expects it filtered as a built-in. This pass preserves existing behavior, including the ACP title lookup failure for a named session without a user message.
- No real package install, restart, live model call, physical terminal or native Windows session was exercised. Reopen on a difference in persisted data, terminal output, timing, command behavior, public type or model request.

## Integration on main

The phase-by-phase counts above refer to the original local revisions. To measure the combined PR, run `node scripts/benchmarks/source-size.mjs 5a3b7fde` and repeat with the PR revision. Production went from 135,146 to 127,786 code lines and from 173,879 to 165,205 physical lines. The net reduction is 7,360 production code lines and 7,535 physical lines across all JS/TS, including 1,080 additional test lines and 59 additional tooling lines.

The integration retains the upstream GitHub Releases updater and the benchmark map for memory. The prompt test now checks the GitHub API URL and uses a release tag. A local differential run against `5a3b7fde` matched 552 simulated Linux and Windows cases, 260 npm calls, 508 release lookups and 918 render requests. Failure to resolve an install target leaves the installed version in place. The 12 selector, release-channel and packaging tests passed.
