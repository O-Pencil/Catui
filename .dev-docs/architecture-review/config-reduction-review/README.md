# Configuration consolidation, P2

Design review complete before implementation against 11fef705. Keep every observable default, option, stored value and interaction while consolidating repeated configuration rules. This touches startup, a public class and interactive controls, so the [feature workflow](../../feature-workflow.md) §3 applies. Follow the historical architecture's storage, presentation and platform boundaries, the [CLI review](../agent-cli-review/README.md), the [continuity review](../agent-continuity-review/README.md) and the [type placement ladder](../evolution/dev-conventions.md).

| Decision | Owner |
| --- | --- |
| [C01 Model defaults and migrations](findings/C01-models.md) | Root bootstrap catalogue and existing models.json upgrade path |
| [C02 Persistence](findings/C02-settings.md) | Core platform settings, explicit public methods and private state |
| [C03 Presentation and keys](findings/C03-interactive.md) | Interactive mode rows, app bindings in platform and editor bindings in the internal TUI library |
| [C04 Arguments](findings/C04-arguments.md) | CLI parser and session option projection |

Keep rule tables and their types local to each owner. Preserve import direction and lazy loading. Do not add a global configuration framework, protocol, package dependency, command, extension or extra model request. Retain the existing provider endpoints and credentials flow. Scheduling, execution policy and new UI behavior are out of scope.

Accept only after each edited path has a focused P1 comparison, the five gates, a public API check, offline UX and model replays, and the §6 self-check. Use the [same counting method](../code-reduction-review/findings/R01-measurement.md). Record production and test deltas separately in [closure](closure.md).
