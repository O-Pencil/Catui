# Enduring Bot — Catui implementation ledger

> **Status** — R1 and R2 in progress, 2027-01-02
>
> **Audience** — Catui maintainers and SDK integrators
>
> **Goal document** — Catnip `plans/020-enduring-bot-object.md` (research only)

Read the [implementation plan](2027-01-02-plan-020.md) for evidence, interface sketches, phase gates and release order. The maintainer requested offline branch implementation of R1 and R2. See the [design review](../../architecture-review/enduring-bot-review/README.md). Release and host rollout remain pending.

## Ledger

| ID | Proposal | Owner | Depends on | Status |
|----|----------|-------|------------|--------|
| [R1](2027-01-02-plan-020.md#r1) | Append host context to the model request | Runtime SDK | Baseline | In progress · 2027-01-02 · `feat/enduring-bot-reserves` · [branch checks](../../architecture-review/enduring-bot-review/closure.md) |
| [R2](2027-01-02-plan-020.md#r2) | Preserve origin and enforce visibility | Session, protocol, memory | Baseline | In progress · 2027-01-02 · `feat/enduring-bot-reserves` · [branch checks](../../architecture-review/enduring-bot-review/closure.md) |
| [R3](2027-01-02-plan-020.md#r3) | Read the Bot's current work and pass on the last outcome | Runtime SDK and host | R1 + R2 | Proposed |
| [R4](2027-01-02-plan-020.md#r4) | Use scoped memory without loading extensions | `catui-mem` | R1 + R2 | Proposed |

[O1 and O2](2027-01-02-plan-020.md#optional-work) record when to revisit history search and concurrent writers. Neither is scheduled.

Use the [harness ledger status values](../harness/README.md#status-values). Update this ledger and the dated plan together, recording the date and linking the decision, measurement, review or PR. Recheck the cited revision before accepting a phase. Follow the [feature workflow](../../feature-workflow.md) before implementation.
