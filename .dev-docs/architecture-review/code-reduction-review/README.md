# Behavior-preserving reduction, P0 and P1

Design reviewed against `372ea9997133c3ed554d0d3690a934165e8abef7`. P0 measures maintained source and records offline behavior. P1 removes unreachable private code and shares existing implementations. A 5% first-pass saving is a hypothesis. Stop at an unproven difference even if the target is missed.

The feature workflow §3 applies to default extensions, package code, provider output and interactive rendering. Use the historical target architecture, the [continuity review](../agent-continuity-review/README.md), current module maps and the type ladder in [development conventions](../evolution/dev-conventions.md). Keep contracts local to each owner. Preserve shipped entry points, lazy loading, prompt and tool payloads, ordering, error paths and offline operation. No new dependencies, public protocols, default features or changes to the structural baseline.

| Finding | Decision |
| --- | --- |
| [R01 Measurement](findings/R01-measurement.md) | Freeze the input tree and the rules before editing production files. |
| [R02 Extensions and modes](findings/R02-extensions-and-modes.md) | Share the exporter, remove verified private leftovers, preserve command and rendering semantics. |
| [R03 Internal libraries](findings/R03-internal-libraries.md) | Reuse matching SDK behavior inside the AI library. Keep provider differences explicit. |
| [R04 Resource discovery and private helpers](findings/R04-resources.md) | Share ignore-file handling and remove provably unused work. |

Accept each stage independently with DIP, quality, package boundary, build, type checking, focused fixtures, public surface comparison and offline smoke. Compare the same P0 inputs at P1. Record net executable-source changes separately from tests, tooling and docs in [closure](closure.md).
