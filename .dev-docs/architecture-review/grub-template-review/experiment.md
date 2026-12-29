# Grub verifier templates on harder historical repairs

**The template reduced setup work. Delivery was unchanged.** In nine fresh
coding-agent attempts, each mode delivered all three repairs and passed all
36 external checks. Against handwritten verification, the template reduced
the combined size of the three specifications by 20.7% and combined setup
time by 9.7%. Total time fell by 2.5%, with two individual tasks taking
longer. Keep the template inside the opt-in `--bugfix` path.

See the [preselected schedule](protocol.md), [sanitized runs](runs.json)
and [historical fixtures](../../../scripts/benchmarks/grub-repairs.ts).
The [original trial](../grub-bugfix-review/experiment.md) used different
tasks and is excluded from these totals.

## What happened to the old DeepSeek repair?

In the [old compact record](../grub-bugfix-review/runs.json), Grub accepted
the baseline with 444 of 1,000 public inputs failing and two simulated
mistakes detected. Both HTTP calls returned 200. The patch passed the smoke
and all six external checks. The candidate **command** failed before Grub
could credit the result. That field in the driver measured the foreground
Bash exit. A controller-only rejection for stale evidence cannot explain it.
The execution round took 2.243 seconds, below the runner's 30-second timeout.
The two-request limit left no attempt to correct the patch or investigate.

The old driver removed the checkout and retained no failure text, generated
code or task seed. Two [offline controls](../../../test/grub-paired.test.ts)
produce the same observed counts, grade and rejection. They differ on the
reference check that the first experiment omitted.

| Constructed cause | Baseline failures | Smoke | Grade | Candidate | Historical fix with same spec |
| --- | ---: | --- | ---: | --- | --- |
| Patch fills at most two missing calls, spec checks three | 444/1,000 | Green | 6/6 | 444 public mismatches | All 1,250 pass |
| Correct patch, simulated mistake calls the live implementation | 444/1,000 | Green | 6/6 | Mistake becomes indistinguishable from the oracle | Same rejection |

The old grade only needed two missing results at once. This explains how
an incomplete patch can pass the grader. It also demonstrates why the old
record cannot establish which cause occurred. Both controls are constructed
diagnostics. Neither is a recovered model response.

The [driver](../../../scripts/benchmarks/grub-paired.ts) now separates smoke
failure, verifier process exit and accepted proof. After a trusted candidate
command fails, the driver grades it and then rechecks the same frozen spec
and task seed in a fresh read-only sandbox against the historical repair.
This comparison never changes the grade, feeds the agent or uses the model.
A shared rejection calls for inspecting the spec, environment and reference.
A passing reference indicates a behavioral difference worth investigating.
Future reports retain bounded reasons and counts without model text, secrets
or failing inputs.

## Three-way comparison

Each fixture uses the relevant files from the parent of a real Catui fix.
The public compatibility check passes on both revisions. Twelve external
checks per task distinguish the two. These fixtures exercise contracts that
interact across inputs, state transitions and ordering. They omit unrelated
application files. The grader's expected results remain outside the worker's
temporary directory.

| Task and historical fix | Conditions | Parent | Reference |
| --- | --- | ---: | ---: |
| loop-progress · `1d35d908` | Repeated suffixes, bounded history, canonical outputs and progress resets | 4/12 | 12/12 |
| scoped-overrides · `8c5eab6c` | Key changes, chains, stale targets, collisions and insertion order | 2/12 | 12/12 |
| skill-collisions · `7d76158a` | Name normalization, limit boundaries, artifact kind and override validation | 5/12 | 12/12 |

We used a fresh Codex worker with the same inherited model per cell, rotated
the modes across three parallel batches and allowed four rounds per attempt.
The driver dispatches real Grub commands and checks through a local event
queue. All nine attempts used two rounds. All verifier setups passed on
their first submitted round. Workers could run local tests before submission.
As in the first comparison, the driver allowed related checklist items to
finish together. Ordinary Grub required an expanded checklist. Both verifier
arms used one repair item and identical acceptance logic. Only their setup
instructions differed. All three modes had zero false completions.

| Elapsed seconds | Ordinary | Handwritten | Template |
| --- | ---: | ---: | ---: |
| loop-progress | 85.469 | 58.176 | 60.708 |
| scoped-overrides | 77.355 | 54.007 | 46.539 |
| skill-collisions | 85.352 | 59.123 | 59.718 |
| Sum | 248.176 | 171.306 | 166.965 |
| Mean | 82.725 | 57.102 | 55.655 |
| Median | 85.352 | 58.176 | 59.718 |

| Setup measurements | Handwritten | Template |
| --- | ---: | ---: |
| loop-progress | 1,777 bytes · 29.835 s | 1,753 bytes · 33.093 s |
| scoped-overrides | 1,786 bytes · 32.342 s | 1,257 bytes · 24.395 s |
| skill-collisions | 2,406 bytes · 33.374 s | 1,723 bytes · 28.795 s |
| Sum | 5,969 bytes · 95.551 s | 4,733 bytes · 86.283 s |

The template instructions are 918 characters versus 1,375 for the prior
authoring block. Spec size measures the submitted file. It excludes drafts,
tool use and reasoning. The interactive agents provide no token accounting.
Neither measure establishes a provider cost reduction.

Against ordinary Grub, total time decreased 32.7%. That combines checklist,
prompt and workflow changes. The incremental difference from replacing the
handwritten verifier is only 4.341 seconds across all three tasks. The
scoped-overrides gain accounts for the entire net decrease. Median time
increased by 2.7% against handwritten mode. Scheduling, local commands and
grading all contribute to elapsed time. One observation per cell cannot
establish a reliable speedup.

The handwritten specs detected 2,023 public mismatches before repair and
the template specs detected 1,873. Both passed all 3,000 public and 750
extra checks after repair. The distributions and authored oracles differ.
Repeating a table with different identifiers can exercise the same branch
many times. These counts cannot establish independent coverage or a
multiplier in repair quality.

## Separate DeepSeek diagnostics

We reused replay-tail and `deepseek-v4.1-flash-1214` with a two-request
ceiling per attempt, temperature zero and a 2,048-token output limit.
Only these three requests used the supplied API in this iteration.

| Attempt | Requests | Input | Output | Result |
| --- | ---: | ---: | ---: | --- |
| Prior compact instructions | 2 | 6,898 | 2,900 | Weak verifier at setup, then a driver error |
| Table instructions | 1 | 2,674 | 993 | Spec execution failed at setup, stopped before a second request |

All three HTTP calls returned 200. Total usage was 9,572 input plus 3,893
output tokens (13,465 combined). Neither fresh attempt reached a patch.
Both retained the original 2/6 grade. They did not reproduce the earlier
candidate-stage rejection.

The first diagnostic used the prior driver label `bugfix` before the
handwritten comparison arm was named. Its `running` status is the last
saved controller snapshot before the driver stopped. The adapter wrote
the spec with exclusive creation. A repeated setup could neither replace
that file nor leave a request for the repair. The new driver stops when
the remaining budget cannot accommodate both stages. The second trial
exercised that stop. The budget change prevents a direct cost comparison.

During the table trial the transport retained old guidance about a random
function, which the template does not need. The broad `spec-execution`
category cannot establish whether this caused the failure. Afterward we
removed the conflicting instruction and separated missing imports, syntax,
unbound variables and actual-call errors. These follow-up changes were
tested offline only. The trials provide no evidence of a DeepSeek delivery
improvement.

## Reproduction

Run from the repo root with installed dependencies and local Git history.
The paired driver and scripted controls use macOS sandbox-exec. Neither
command below sends requests to a provider.

```sh
node --import tsx scripts/benchmarks/grub-repairs.ts
node --test --import tsx test/grub-paired.test.ts
```

For a new coding-agent comparison, follow [the schedule](protocol.md).
Use a new output path and fresh agent per cell. Only give each agent its
printed project and round instructions. Feed its single-line loop-state
back into the retained driver process.

```sh
node --import tsx scripts/benchmarks/grub-paired.ts --interactive \
  --case loop-progress --arm handwritten --output /tmp/grub-loop-handwritten.json
```

The other arm names are `baseline` and `bugfix`. To test the strongest
remaining uncertainty, select tasks on which independent checks routinely
reject plausible patches. Include repeats and adjudicate discrepancies
before inferring a change in the false-completion rate.
