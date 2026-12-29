# Adaptive memory review

The goal is to reuse verified experience across changes in wording and
execution while measuring incremental value over the [event-driven
adapter](../event-memory-review/README.md). This review precedes development.
Package behavior, default hooks, storage, privacy, scope and measurable
performance changes trigger §3.

## Decision

The concept belongs to cognition. The independently shipped NanoMem package
already owns storage, extension hooks and feedback, so §2b step 1 keeps this
in `packages/mem-core/src`, with a narrow `adaptive/` module. Reuse the
published lifecycle, memory modes, budgets and commands. Do not add a host
dependency, protocol vocabulary, startup service, background provider,
telemetry or default extension. Evaluation belongs in
`scripts/benchmarks/memory`. Local contracts stay with their producers.

The design is approved subject to [evidence](findings/AM01-evidence.md),
[policy](findings/AM02-policy.md) and [measurement](findings/AM03-evaluation.md).
Acceptance requires tests for all eight capabilities, frozen paired replay,
executable tasks, package and host checks, compatibility review and the
[acceptance record](closure.md). No release or personal memory access.

Local acceptance is complete. See the [paired measurements](ab-results.md)
and [operating controls](../../../docs/session-controls.md). The observed
gains fall well short of a hundredfold improvement.
