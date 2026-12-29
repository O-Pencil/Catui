# Event-driven memory review

Reviewed against 372ea99 before code changes. Package, default behavior, latency and prompt impact trigger §3. The objective is to surface applicable experience when the current request or a tool supplies evidence and to learn from outcomes. Compare the previous version and the candidate on the same tasks. A 100-fold gain is a hypothesis.

## Decision

Keep the capability in the existing independently shipped NanoMem extension in `packages/mem-core`. No added default extension, host import, protocol change, runtime switch or model call. SAL already publishes structural hints before NanoMem. Its optional absence must be harmless. Use local types at the producer and only additive optional fields for stored evidence. Older data must continue to load. See [recall](findings/EM01-recall.md), [learning](findings/EM02-learning.md) and [evaluation](findings/EM03-evaluation.md).

Local acceptance is complete. See the [checklist](closure.md), [A/B measurements](ab-results.md) and [user controls](../../../docs/session-controls.md). A future distribution needs a compatible published memory package. No release was performed.
