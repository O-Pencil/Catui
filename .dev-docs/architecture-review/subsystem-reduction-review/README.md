# P4 subsystem reduction

Pre-implementation review against `71843783` completed for the boundaries below. The [workflow](../../feature-workflow.md) §3 applies to the session facade, keyboard handling, interactive flows and discovery. Follow the historical target architecture and beta smoke routes, AS01/AS06 and UI07/UI08 in the historical runtime and UI reviews, the [type ladder](../evolution/dev-conventions.md) and the [P3 baseline](../execution-reduction-review/closure.md).

| Finding | Existing owner and decision |
| --- | --- |
| [S01 Terminal keys](findings/S01-keys.md) | Derive related decoders within the private TUI library. Preserve its public inputs and outputs. |
| [S02 Package resolution](findings/S02-packages.md) | Separate discovery from package management. Preserve provenance, filters, resource precedence and install effects. |
| [S03 Interactive flows](findings/S03-interactive.md) | Factor the common mechanics of existing TUI flows within interactive mode. Keep controller responsibilities and visual output. |
| [S04 Session state](findings/S04-session.md) | Give journal mutation and runtime forwarding one implementation per rule. Retain the public session facade. |
| [S05 Session adapters](findings/S05-adapters.md) | Simplify repetitive request and response handling within the existing mode boundaries where equivalence is testable. |

Scope is internal structure only. Do not introduce an external dependency, public protocol, new command or activation rule. Keep helpers with their current callers, using narrow named capabilities. Do not import a mode from core or couple the private TUI library to interactive mode. No change to model work, prompt content, data formats or defaults. Avoid unrelated changes in the active checkout.

Compare P3 and P4 with the same stimuli and failure paths. Stop an extraction if it needs a new framework, loses type information or changes ordering. Keep tested differences explicit. Require all §5 gates, §6 self-check, API and offline replay comparisons. Count all added helpers under the [P0 rules](../code-reduction-review/findings/R01-measurement.md). See [closure](closure.md) for acceptance and deferrals.
