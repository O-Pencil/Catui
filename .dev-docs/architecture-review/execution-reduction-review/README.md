# Execution consolidation, P3

Design review complete before implementation against 7f118d70. Preserve externally visible execution and remove repeated decisions in the owners that already run them. This touches the agent loop, extension host, built-in commands and model streams. The [workflow](../../feature-workflow.md) §3 applies. Follow the historical target architecture, [agent CLI](../agent-cli-review/README.md), [continuity](../agent-continuity-review/README.md), the [type ladder](../evolution/dev-conventions.md) and [P2 baseline](../config-reduction-review/closure.md).

| Finding | Decision |
| --- | --- |
| [E01 Tool execution](findings/E01-tools.md) | Centralize matching per-call steps inside the private agent library. Scheduling stays with each caller. |
| [E02 Hook dispatch](findings/E02-hooks.md) | Share traversal and reporting in the extension host. Preserve event-specific results and errors. |
| [E03 Command and task lifecycle](findings/E03-tasks.md) | Keep state, effects, message dispatch and timers with their existing extensions. |
| [E04 Provider execution](findings/E04-streams.md) | Share retry and response plumbing in the private AI library, preserving lazy loading. |

Use narrow private helpers. No new host protocol, dependency, activation rule, background model call or generic executor. Keep the existing public entry points, tool schemas, prompts and persisted state. Leave unrelated Grub and memory work alone. Defer an extraction if preserving timing or ownership requires an elaborate new interface.

Check equivalent P2/P3 stimuli and effects at each boundary, including errors and cancellation. Run workflow §5 and §6, public declaration comparisons, model and print replays, and the structural ratchet. Use [P0 counting](../code-reduction-review/findings/R01-measurement.md). Record results and deferrals in [closure](closure.md).
