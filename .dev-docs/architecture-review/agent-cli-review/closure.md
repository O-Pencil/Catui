# Implementation record

The [design review](README.md) covers the four findings. The user guides cover [tool policies and task controls](../../../docs/agent-cli.md), [file restoration](../../../docs/turn-changes.md) and [automation](../../../docs/cli-automation.md).

## Implementation and ownership

| Finding | Decision | Regression evidence |
| --- | --- | --- |
| AC01 | Team owns checkout-scoped identity and approved legacy rebuilds. Workspace owns frozen changes, file preflight, cross-process locks, publication and guarded rollback. SubAgent owns turn logs, checkpoints and local confirmation. | `team-checkout`, `worktree-manager`, `subagent-parser`, `change-history` |
| AC02 | Team validates plan dependencies, remaining work, handoffs and harness state. Grub accepts current check receipts or explicit manual review. Task providers own actions. Print owns cumulative failure and schema validation. | `team-runtime`, `grub-verification`, `goal-grub-lifecycle`, `cli-automation`, `cli-runtime` |
| AC03 | SDK and runtime set tool ceilings before loading extensions, recheck operations, project schemas after capacity refresh and report context usage. The context extension renders the breakdown. | `default-runtime-tools`, `workspace-write-guard`, `cli-runtime`, `local-model-context-budget` |
| AC04 | Configured MCP transports correlate progress, handle cancellation and recover server tasks. Modes present progress. The static help and offline benchmark exercise actual entry points. | `mcp-operations`, `mcp-connection`, `stream-render-task-panel`, `interactive-startup-rendering`, `cli-benchmark` |

## Compatibility and cost

The default extension set and package dependencies are unchanged. The subagent registry entry declares workspace writes and guard coverage. The new task controls remain outside delegated command discovery. Explicit permission profiles disable all executable extensions, MCP and delegation. Approved shells run outside any Catui OS isolation. User configuration and session storage remain available. The legacy base-tool selection is preserved.

The TypeScript compiler reported identical named exports for all nine package entries before and after this work, compared with 19f1f16. The historical 296-symbol file had already been removed from the repository. Its Git version before 0f0281b5 differs from 19f1f16 by 276 removals and three additions at the root, all preceding this work. The root remains at 23 exports. The intentional type changes include optional session permission and schema settings, context budget fields, optional MCP operation parameters and task metadata, local supervision methods, shell and tool configuration, workspace operations and tool result details. No new cross-package protocol.

In an empty SDK workspace with 33 default extensions, no MCP and the OpenAI Responses tool conversion, 46 runtime names produced 45 eager definitions. Removing the extra Task alias lowered schema bytes from 37,313 to 34,454. The base prompt fell from 31,171 to 28,767 bytes. An 8K auto projection sent five definitions totaling 3,296 bytes plus a 630-byte hint. These byte counts do not predict billed tokens. Large project instructions may still exceed a small deployment's capacity.

The default stays eager. The 30-case offline `eval:models` matrix passed file verification and selected the expected first non-search tool in every scripted case. With 100 additional schemas the first request used 30,645 bytes eager and 1,865 auto, before provider conversion. Retrieving an issue added one search round. The plain edit needed no extra round. An explicit `/review` sends a separate model request. Preflight compaction accounts for the new user input and may move a summary call earlier. No background model evaluation or telemetry was enabled.

## Startup measurements

Five cold and five warm samples per metric from `npm run benchmark -- --runs 5` on the local macOS dist build. All probes succeeded. Cold uses a fresh profile. Warm uses a second process with that profile. Operating-system caches are retained. Help measures wall time. Other probes stop at process readiness for the indicated event.

| Metric in ms | Cold P50 | Cold P95 | Warm P50 | Warm P95 |
| --- | ---: | ---: | ---: | ---: |
| Help | 56 | 58 | 55 | 58 |
| Editor accepts input | 492.9 | 508 | 492.8 | 500.9 |
| Offline first request | 482.78 | 582.96 | 473.96 | 568.4 |
| Local MCP ready | 1051.2 | 1063.6 | 1046 | 1050.4 |

## Acceptance and PR self-check

- The §3 review preceded changes. P1, P2 and P3 maps cover new modules and affected owners. The structural baseline is unchanged.
- `npm run verify:full` completed with 1,109 passing test executions, zero failures and zero skips. The 16 harness runs recorded zero replay divergences, policy violations or unpaired calls. These counts reflect the local suite, including repeat executions across stages.
- The five §5 gates passed, including the build and `tsc --noEmit`. Script typechecking and packaged boundary checks passed. The structure check reports 38 known files over 800 lines and no new violations.
- Command handlers remain extension-owned. Shared check recording lives under extensions. Session policies and checked file operations use narrow contracts. No new reverse import or service locator was required.
- The offline CLI smoke covered a piped review, validated JSON, invalid-output exit status and JSON events. Four read-only startup checks left workspace files unchanged, skipped executable extensions and MCP, and excluded symlinked project instructions. The default-extension probe loaded all 33 entries, registered the new commands and returned task, context, change and legacy status without a generation request.
- Real Git and filesystem cases covered checkout switching and restart, linked worktrees, concurrent workers, replaced directories, staged and binary content, edited targets, three-way preview and undo. Loopback and stdio fixtures verified progress, cancellation and recovery. Native macOS isolation tests ran outside the outer sandbox because nested sandbox activation failed.

## Remaining limits and reopening criteria

The configured loopback Ollama endpoint was unavailable. No cloud model was called. Live accuracy, costs, latency and Windows behavior remain unmeasured. Keep schema deferral opt-in pending live comparisons. File history can include sensitive full contents. External writers do not honor the Catui lock. Remote effects, shell writes and detached worker changes require separate review. Task recovery depends on server retention. Reopen on any project crossover, overwrite after a conflicting edit, unauthorized execution, spurious completion, missed progress or increased default request cost.
