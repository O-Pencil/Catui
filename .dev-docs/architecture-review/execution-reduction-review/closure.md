# P3 acceptance

[Design review](README.md) against P2 at `7f118d70`. All configured gates and the targeted comparisons passed.

## Source change

Run `node scripts/benchmarks/source-size.mjs 7f118d70` and repeat for the P3 revision. The [P0 counting rules](../code-reduction-review/findings/R01-measurement.md) include new helpers and exclude unrelated work in the active checkout. Production went from 720 to 724 files, 130,562 to 129,064 code lines and 168,364 to 166,729 physical lines. The reduction in production code lines is 1.15% of P2.

| Area | Net code lines removed | Net physical lines removed |
| --- | ---: | ---: |
| Agent tool execution | 481 | 514 |
| Extension hook dispatch | 100 | 103 |
| Team, subagent, goal, loop and task controls | 359 | 368 |
| Provider streams and SDK adapters | 558 | 650 |
| Total production | 1,498 | 1,635 |

Tests grew by 240 physical lines. Across all JS/TS files, 2,916 deletions and 1,521 additions give a net reduction of 1,395 lines, from 339,186 to 337,791. Relative to `372ea99`, the cumulative reductions are 4,942 production code lines (3.69%), 5,789 production physical lines and 4,967 physical lines across all JS/TS.

## Behavior checks

- E01 matched tool events and side effects across 132 scenarios spanning both scheduling modes and the standard, compatibility and streaming paths. A separate steering trace showed why the serial caller must retain its own awaits. An extra microtask changed when a pending user message was observed. The final ordering matched P2.
- E02 matched 216 dispatches and 1,156 handler calls across 24 scenarios with 196 injected errors. Checks covered live handlers, command collisions, error propagation, tool input composition and telemetry. Stack presence was compared without line numbers or elapsed times.
- E03 matched 7,752 command aliases, 129 command traces, 54 goal lifecycles and 414 task records or operations. Four scheduler configurations covered restarts, busy and stopped states, locks and 18 active firings. Without an agent directory the scheduler remains inactive and no longer allocates an inert interval.
- E04 matched nine lazy registrations, 184 stream scenarios with 248 provider attempts, 50 intercepted SDK requests and 72 adapter error and cancellation cases. The SDK comparisons included bodies, headers, payload callbacks, pricing and event order. Exception handling remains scoped to creation and iterator reads. A custom provider that throws synchronously while creating an iterator, reading the final result or returning an iterator can still cause an unhandled rejection as in P2. These exceptions do not start a second request.
- All 30 offline model cases passed. A midnight rollover from Tuesday to Wednesday added two prompt bytes to each of 109 requests on both revisions. With the clock fixed and temporary directory names normalized, all 109 serialized prompts and tool schemas matched, with 204,667 prompt bytes and 734,753 schema bytes. Both print replays passed with the original fixtures. All 16 harness scenarios passed with zero replay divergence, policy violations or unpaired tool calls.

## Gates and PR self-check

- `npm run verify:full` passed 1,178 test invocations with zero failures or skips. DIP, quality, static and built package boundaries, build, type checks and the structure ratchet passed. All 37 existing size exceptions remain. Separate `npx tsc --noEmit` and diagnostics on all five changed test files passed.
- The same 229 focused root tests, 168 agent-core tests and 66 AI tests passed on P2 and P3. The tool registry suite also passed 26 cases on P3. Counts overlap with the full gate. A separate snapshot including active checkout changes passed the five workflow gates, structure, built package checks and the 229 focused tests.
- The nine published entry declarations and 220 entry/name pairs match P2. The historical 296-symbol delta is unchanged. Public runner, loop, registry and stream declarations matched, as did 31 exports from nine provider modules, including inherited options.
- Ownership, P1/P2 maps and P3 headers were checked. Helpers remain private to their existing owners. No dependency, reverse import, service locator, default activation, tool schema, prompt or model call was added. Hook and loop regression tests now run in `npm run test:runtime-owners`. The agent and AI suites include `test/tool-execution.test.ts` and `test/provider-execution.test.ts` in their respective workspaces.
- The larger comparisons were local offline checks. No live provider account, physical terminal or native Windows host was exercised. The three previously recorded [P2 first-frame failures](../config-reduction-review/closure.md) were outside this change. Reopen on a difference in execution, side effects, ordering or public contracts.
