# P2 acceptance

[Design review](README.md) against 11fef705. The configured gates and behavior comparisons passed. Three failures in the additional TUI library suite also occur on P1 and remain open.

## Source change

Run `node scripts/benchmarks/source-size.mjs 11fef705` and repeat with the P2 revision. The same 720 production files went from 132,101 to 130,562 code lines and 169,985 to 168,364 physical lines. This removes 1.17% of the P1 code lines.

| Area | Net code lines removed | Net physical lines removed |
| --- | ---: | ---: |
| First-run catalogue and installed profile updates | 916 | 948 |
| Global and project settings | 260 | 274 |
| Settings selector | 185 | 200 |
| App and editor keybindings | 79 | 89 |
| CLI flags, package commands and session options | 99 | 110 |
| Total | 1,539 | 1,621 |

Tests grew by 252 physical lines. Across all JS/TS categories the net reduction is 1,369 lines, from 340,555 to 339,186. Relative to the initial 372ea99 tree the cumulative reductions are 3,444 production code lines (2.57%), 4,154 production physical lines and 3,572 physical lines across all JS/TS. Counts exclude unrelated work in the active checkout.

## Behavior checks

- Model defaults for 9 providers and 83 models matched, including serialized order and literal TypeScript types. A local comparison ran 549 cases through three startup passes each, including all 512 provider subsets and injected write failures. All 4,118 attempted file writes matched, including intermediate contents. The ordered update policies preserve the missing-primary early return and provider-specific overrides.
- The settings comparison covered 47 setters and 52 getters with synchronous and asynchronous loading, project masking, batched writes, migration, errors and external edits. Across 36 scenarios the 8,460 setter calls produced matching snapshots, 4,716 writes and 192 errors. A further 14 reload and write timing cases matched.
- The selector matched 5,832 rendered frames and 1,164 callbacks across 18 scenarios. The app and editor retained all 58 action entries and matched 305 keybinding configurations. The Cat style submenu still delivers both notifications on selection.
- CLI comparisons matched 29,916 argument vectors, 4,860 session projections and 1,129 package command cases, including output and errors. Package mutations were simulated. The original CLI help fast path remains separate.
- The same 83 focused tests passed on P1 and P2. Both print replays passed against the unchanged P0 fixtures. The model evaluation matched P1 after excluding elapsed and first-tool timings, with 30 successful cases, 109 requests, 734,753 schema bytes and 204,667 prompt bytes in the isolated checkout. The harness passed 16 scenarios without replay divergence, policy violations or unpaired calls.

Run the durable configuration cases through `npm run test:commands`, `node --test --import tsx test/cli-automation.test.ts` and `npx vitest run test/settings-agent-loop.test.ts`. For offline replays use `npm run eval:models`, `npm run eval:harness` and `npx vitest run --config tests/characterization/vitest.config.ts`. The larger differential sweeps were local comparisons.

## Gates and PR self-check

- `npm run verify:full` passed with 1,170 passing test invocations and zero failures or skips. This covers build, DIP, quality, static and built package boundaries, type checks and the structural ratchet. The 37 existing size exceptions remain. Separate `npx tsc --noEmit` passed. Additional diagnostics on the four touched test files are clean, including a narrowed compatibility assertion outside the root build.
- All nine public entry declarations and 220 entry/name pairs match P1. The delta against the historical 296-symbol list is unchanged. Public SettingsManager methods and CLI types are unchanged. P1/P2/P3 documentation was checked. The two new settings test files and existing Ali catalogue test run in the regular command suite.
- Existing owners, startup imports and provider credentials flow remain intact. No new dependency, reverse import, public contract, runtime policy, default extension, model call or prompt change was introduced.
- `npm run test --workspace @catui/tui` passed 422 of 425 tests on **both** revisions. The same three cases in `core/lib/tui/test/tui-nonregression.test.ts` concern cursor writes and image cell-size queries during the synchronous initial frame. First-frame code and assertions are unchanged. The comparison did not exercise live provider accounts, real package mutations, native Windows or a physical terminal.

Reopen if a profile migration, CLI diagnostic, keyboard event, public type or emitted request differs. Further execution and scheduling changes remain outside P2.
