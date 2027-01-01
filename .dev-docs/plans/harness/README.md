# Harness Innovation Plan

> **Status**: active (created 2027-01-02)
> **Audience**: Catui maintainers
> **Companion**: `.dev-docs/feature-workflow.md` — every accepted proposal walks that workflow before code.

## What this is

A rolling queue of harness-level improvements for Catui. It follows recent agent-harness engineering — context management, tools and sandbox, permissions, sub-agents, evaluation, memory, cost — and records per round which ideas are worth trying in this repository, where they would land, and what state they are in.

Each round is one dated file in this directory. A round with nothing substantive adds no rows and says so in its file.

This directory is **not** a roadmap commitment and does not replace `.dev-docs/architecture-review/<topic>-review/`. A proposal is a lead with evidence; the review and `feature-workflow.md` still decide how code lands.

## Files

```
.dev-docs/plans/harness/
├── README.md              ← this file: status values, ledger, how to append a round
├── 2027-01-02-round-01.md ← round 1
└── ...
```

## Status values

| Status | Meaning |
|--------|---------|
| `Proposed` | Written down, not yet judged worth doing. Default for a new proposal. |
| `Accepted` | Decided to do; queued for an iteration. |
| `In progress` | Implementation or an experiment is running; link the branch/PR. |
| `Done` | Landed (link commit/PR) or closed by measurement. |
| `Shelved` | Parked: poor fit, weak evidence, or missing information. Reopen only with new evidence. |

## Ledger

| ID | Proposal | Target modules | Effort | Status | Round |
|----|----------|----------------|--------|--------|-------|
| H-01 | Add turn and token/cost metrics to harness-eval, with live list-price cost per call | `core/harness-eval/`, `core/lib/agent-core/src/run-trace.ts`, `scripts/harness-eval.ts`, `core/lib/ai/src/models.ts`, new `core/pricing/`, `cli/prices-command.ts` | 3–5 d | Accepted — do first (2027-01-02) | [R1](2027-01-02-round-01.md) |
| H-02 | Model-tiered `lean` system-prompt profile | `core/prompt/`, `core/runtime/prompt-assembly.ts`, settings | 2–4 d | Proposed — priority raised (frontier models) | [R1](2027-01-02-round-01.md) |
| H-03 | Reversible fold/unfold and statused working notes | `extensions/builtin/context-management/`, `core/session/compaction/` | 3–5 d | Proposed | [R1](2027-01-02-round-01.md) |

Rejected ideas and non-goals get no ID and are not tracked here; they are listed under **Considered, not proposed** in the round that raised them.

**Premise (2027-01-02, user-confirmed):** Catui consumes frontier models through Alibaba Token Plan, not local small models. H-02's priority rests on this; revisit if the model mix changes.

## Adding a round

1. Create `YYYY-MM-DD-round-NN.md` (Asia/Shanghai date, NN zero-padded, next number). Never renumber or reuse a file.
2. **Innovations reviewed**: one entry per innovation — what it is, what problem it solves, maturity (`usable` / `needs adaptation` / `idea only`), evidence link, and whether the evidence is primary or secondary. Secondary claims are labelled unverified.
3. **Proposals**: only items that deserve Catui work, each with a new ID `H-NN` (next free number, never reused). Include: target modules checked against the commit in the round header, current behaviour, proposed change, expected benefit, risks, effort in person-days, evidence.
4. Add one ledger row per new proposal with status `Proposed`.
5. If a round only strengthens an existing proposal, do not open an ID: add the evidence under **Updates to existing proposals** in the new round file and note the round in the proposal's `Updates` line.
6. A round with nothing new writes `No new items` and leaves the ledger unchanged.
7. **Open questions**: what would change priority (model mix, missing baselines).

## Updating a status

- Change the status in the ledger and in the proposal header that opened it; add the date and a link (branch, PR, commit, or measurement note).
- `Accepted` or `In progress` means `.dev-docs/feature-workflow.md` applies: placement, layer ownership, gates, review when triggered. Link the `<topic>-review/` if one is created.
- `Done` by measurement (an A/B that found no gain) is a valid close; link the numbers.
- `Shelved` needs a one-line reason.

## Conventions

- Docs in English (AGENTS.md language policy).
- Statements about Catui code are tied to the commit in the round header; re-check paths if `HEAD` moved before starting work.
- Effort is a rough person-day estimate from the round author, not a commitment.
