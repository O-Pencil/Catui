# Enduring Bot — Catui implementation ledger

> **Status** — R1 and R2 merged, R3 evaluated and R4 on branch, 2027-01-02
>
> **Audience** — Catui maintainers and SDK integrators
>
> **Goal document** — Catnip `plans/020-enduring-bot-object.md` (research only)

Read the [implementation plan](2027-01-02-plan-020.md) for evidence, interface sketches, phase gates and release order. See the [design review](../../architecture-review/enduring-bot-review/README.md). Release and host rollout remain pending.

## Ledger

| ID | Proposal | Owner | Depends on | Status |
|----|----------|-------|------------|--------|
| [R1](2027-01-02-plan-020.md#r1) | Append host context to the model request | Runtime SDK | Baseline | Done · 2027-01-02 · `0a29d332` (#45) · [branch checks](../../architecture-review/enduring-bot-review/closure.md) |
| [R2](2027-01-02-plan-020.md#r2) | Preserve origin and enforce visibility | Session, protocol, memory | Baseline | Done · 2027-01-02 · `0a29d332` (#45) · [branch checks](../../architecture-review/enduring-bot-review/closure.md) |
| [R3](2027-01-02-plan-020.md#r3) | Read the Bot's current work and pass on the last outcome | Host | R1 + R2 | Done · 2027-01-02 · [offline comparison](../../architecture-review/enduring-bot-review/closure.md#phase-2) closes SDK decision. Host example only |
| [R4](2027-01-02-plan-020.md#r4) | Use scoped memory without loading extensions | `catui-mem` | R1 + R2 | In progress · 2027-01-02 · `feat/enduring-bot-r3r4` · [offline checks](../../architecture-review/enduring-bot-review/closure.md#phase-2). Host comparison and rollout deferred |

[O1 and O2](2027-01-02-plan-020.md#optional-work) record when to revisit history search and concurrent writers. Neither is scheduled.

Use the [harness ledger status values](../harness/README.md#status-values). Update this ledger and the dated plan together, recording the date and linking the decision, measurement, review or PR. Recheck the cited revision before accepting a phase. Follow the [feature workflow](../../feature-workflow.md) before implementation.
