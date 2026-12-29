# Behavior verification on three JavaScript exercises

The strongest result concerns screening. Holding all 12 first responses
fixed, the smoke rule released six correct and four incorrect solutions.
The additional behavior rule retained all six correct solutions and
released none of the four incorrect ones. Generating a new response under
each workflow produced mixed results. Ordinary chat with checks off and
Grub with checks on both solved three of three. The former used 3,997
tokens and the latter used 13,700.

This is a bounded comparison on the [Aider Polyglot JavaScript exercises](https://github.com/Aider-AI/polyglot-benchmark/tree/7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f/javascript/exercises/practice).
The [protocol](protocol.md) fixes task selection, order, scoring,
repair eligibility and budgets. The [sanitized run log](runs.json)
contains all fifteen DeepSeek responses as measurements, including the
one that hit the output limit. No text or keys are retained.

## Correctness and acceptance

Completion requires release and a perfect independent grade on that
exercise. Raw correctness matched completion in all four arms. Risk counts
false releases per release. Incidence counts false releases per task.
Each row covers three tasks, with one fresh response per task before
repairs. A single outcome changes the completion rate by 33.3 points.

| Condition | First completions | First risk | Final completions | Final risk | Final incidence | First → final tests |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Chat off | 3/3 | 0/3 | 3/3 | 0/3 | 0/3 | 92 → 92 |
| Chat on | 0/3 | undefined (0 releases) | 1/3 | 0/1 | 0/3 | 65 → 72 |
| Grub off | 1/3 | 2/3 | 1/3 | 2/3 | 2/3 | 88 → 88 |
| Grub on | 2/3 | 0/2 | 3/3 | 0/3 | 0/3 | 74 → 92 |

The last column counts passing upstream cases out of 92. A high total
can hide separate mistakes on multiple exercises. Grub off passed 88/92
cases while failing two tasks. No correct solution was withheld. Each
valid request for a repair received one. The fourth repair slot went unused.

| Exercise | Chat off | Chat on | Grub off | Grub on |
| --- | --- | --- | --- | --- |
| Forth, 49 cases | 49 | 47 → 49 | 47, false release | 49 |
| Bowling, 30 cases | 30 | 12, truncated | 28, false release | 12 → 30 |
| React, 13 cases | 13 | 6 → 11, withheld | 13 | 13 |

- Forth cases 38 and 39 concern retaining the prior meaning of a redefined
  word. Chat on passed smoke, failed the public behavior check and recovered
  after feedback. Grub off accepted a module failing the same two tests.
- Bowling cases 19 and 21 cover the two fill balls after a tenth-frame
  strike. Grub off missed the pin limit. Grub on failed **both** smoke and
  behavior checks on the first pass. Its recovery is compatible with
  smoke alone triggering a repair. Chat on reached 1,536 output tokens.
  The extractable code scored 12/30 and the response had no valid claim.
  It received no repair under the fixed protocol.
- React exercises spreadsheet dependency propagation. Chat on improved to
  11/13 but still missed a computation depending on another computation
  and a callback that should run once when several dependencies change.
  The verifier continued to reject it.

## Provider usage

All requests used deepseek-v4.1-flash-1214. Input excludes separately
reported cache reads. Cache writes were zero. First and repair totals
include all input and output, even for withheld submissions.

| Condition | Calls | Input | Cache read | Output | First | Repairs | Total | Tokens per completion |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Chat off | 3 | 1,516 | 0 | 2,481 | 3,997 | 0 | 3,997 | 1,332 |
| Chat on | 5 | 3,879 | 1,664 | 4,158 | 5,313 | 4,388 | 9,701 | 9,701 |
| Grub off | 3 | 3,038 | 3,200 | 3,154 | 9,392 | 0 | 9,392 | 9,392 |
| Grub on | 4 | 6,523 | 3,456 | 3,721 | 9,488 | 4,212 | 13,700 | 4,567 |
| Total | 15 | 14,956 | 8,320 | 13,514 | 28,190 | 8,600 | 36,790 | 4,599 |

Chat added 1,316 tokens (+32.9%) before repairs and 5,704 (+142.7%)
overall, with two fewer completions. Grub added 96 tokens (+1.0%) before
repairs and 4,308 (+45.9%) overall, with two more completions. In Grub the
observed tokens per completion fell 51.4%. Almost all of its extra total
came from one repair. Generated answer lengths vary, so these differences
include output variation. Token counts do not establish billing amounts.

Pooling across modes gives four completions in six tasks for each setting.
Off released two incorrect answers out of six releases. On released zero
incorrect answers out of four. On used 23,401 tokens against 13,389 off
(+74.8%). Pooling hides the opposite completion trends across modes.

## Same first response, different acceptance rule

Rescore each original response once under each rule, without regenerating
or repairing the code. The fixed-seed check was run immediately after each
decision. This diagnostic isolates how the rule screens a given answer.

| Rule on all 12 first responses | Released | Correct releases | False releases / released | False releases / task |
| --- | ---: | ---: | ---: | ---: |
| READY and smoke | 10 | 6 | 4/10 | 4/12 |
| READY, smoke and behavior | 6 | 6 | 0/6 | 0/12 |

The four additional rejections were Forth and React from Chat on, and
Forth and Bowling from Grub off. Two other Bowling responses already
failed the base rule. The fixed comparison uses the same outputs as the
main experiment and adds no independent samples or model calls.

## Decision and limits

For a project with existing checks, prioritize a local check on the first
solution. Use a targeted follow-up when it exposes a concrete failure.
The ordinary off submissions already passed the behavior rules, so
checking them after generation would have cost zero extra model tokens
in this sample. A dedicated experiment is needed to estimate outcomes
with this policy on other tasks.

These descriptive results cannot establish a general improvement or
explain why the two prompts generated different first answers. The suite
is public and training exposure is unknown. Tests are independent of the
acceptance code but share the same intended behavior. Each task has one
draw per condition. The project checks were authored in advance. Grub
received a prepared checklist and batch submission. Ordinary mode uses
an advisory verdict and the benchmark defines release. Local checks cost
time even with no provider usage. No estimate includes general session
context, planning calls, unrestricted tools or full interactive usage.

## Recompute offline

Run from the repository root. This reads only the published counts.

```sh
node scripts/benchmarks/polyglot/summarize.mjs .dev-docs/architecture-review/grub-polyglot-review/runs.json
```
