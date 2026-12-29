# Does a frozen reproduction improve Grub repairs?

**Keep `--bugfix` opt-in.** On the three historical repairs both modes delivered
3/3 correct patches. The observed difference was 0 percentage points. The
extra check rejected a deliberately incomplete patch in a separate control.
The small-budget DeepSeek trial delivered fewer fixes with the extra check.
These observations do not support a 1,000-fold improvement.

[Trial records](runs.json) include the interrupted CLI pilot, both interactive
arms, the limited Messages comparison and a separate diagnostic attempt.
The records omit model text, source, credentials and generated inputs.

## What counted

A delivery requires both a Grub terminal status of `complete` and all six
independent checks for that task. A false completion means Grub said
`complete` with at least one of those checks failing. A green external grade
with a failed Grub status is recorded separately. The unit of comparison is
one paired bug report. Generated examples share an oracle and cannot be
counted as independent repairs.

The [fixtures](../../../scripts/benchmarks/grub-repairs.ts) take the relevant
source files from the **parent** of each recorded fix. They omit history,
the reference patch and the grading code from the repair directory. One
compatibility smoke test already passes on both revisions. The parent
process checks returned values against six expectations after the attempt.
The historical fixes all passed 6/6. The fixtures isolate functions and do
not exercise a whole production checkout.

| Task and reference fix | What was broken | Parent grade |
| --- | --- | ---: |
| replay-tail · `9f1bc08` | Unanswered trailing tool calls | 2/6 |
| memory-paths · `afcbcaa` | Absolute and relative paths to the same file | 3/6 |
| mcp-names · `3012eca` | Server lookup by display name | 2/6 |

## Paired coding agents

A fresh Codex agent with the same inherited model handled each arm in an
isolated directory. The [driver](../../../scripts/benchmarks/grub-paired.ts)
used the real Grub command and event handlers with a local dispatch queue.
The host reran the checks through Bash. Both arms received the same task,
smoke test and four-round limit. To keep the work comparable the driver
allowed related checklist items to finish together. Ordinary Grub still
required its expanded checklist. Bugfix mode used one item plus the verifier.
Each arm finished in two rounds. Token telemetry was unavailable in this mode.

| Task | Ordinary grade | Bugfix grade | Ordinary seconds | Bugfix seconds | Bugfix public mismatches before → after | Extra passed | Wrong alternatives detected |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| replay-tail | 6/6 | 6/6 | 67.181 | 72.759 | 434 → 0 | 250 | 4 |
| memory-paths | 6/6 | 6/6 | 85.364 | 52.588 | 482 → 0 | 250 | 5 |
| mcp-names | 6/6 | 6/6 | 59.473 | 72.294 | 303 → 0 | 250 | 5 |

Both arms passed 18/18 independent checks and recorded zero false completions.
The verifier found 1,219 mismatches in 3,000 public inputs on the original
code. All 3,750 public and held-out checks passed after repair. The simulated
alternatives were written by the verifier author, so their detection is a
check on the specification's sensitivity.

Summed elapsed time fell from 212.018 to 197.641 seconds (6.8%). The median
rose from 67.181 to 72.294 seconds (7.6%). Two of three tasks took longer.
The timing includes agent scheduling, tool execution and grading. The trials
ran in batches with no repeated sampling. The sample is too small and too
easy to infer a speed or success-rate improvement.

An earlier six-run Codex CLI pilot timed out across an interruption. Three
ordinary runs completed setup and three bugfix runs recorded no completed
round. None reached a graded repair. All six are retained under
`interruptedCli` and excluded from the interactive timing comparison.

## Limited Messages API comparison

Only replay-tail was run with `deepseek-v4.1-flash-1214`. The
[adapter](../../../scripts/benchmarks/grub-messages.ts) supplied the fixture
source, smoke test and instructions. It allowed up to two requests per arm
with 2,048 output tokens each, temperature zero and thinking disabled. The
host wrote the setup artifacts and applied one exact source replacement.
This differs from an interactive agent with tools and a chance to rerun
checks. Compare arms within each transport.

| Attempt | Requests | Input | Output | Seconds | External grade | Grub outcome |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| Ordinary | 2 | 7,115 | 569 | 4.570 | 6/6 | Delivered |
| Bugfix | 1 | 2,702 | 2,048 | 6.446 | 2/6 | Invalid setup response at output limit, no patch |
| Bugfix with shorter instructions, diagnostic only | 2 | 6,614 | 1,644 | 8.110 | 6/6 | Candidate command failed, no delivery |

All five HTTP requests returned 200. The total was 16,431 input and 4,261
output tokens (20,692 combined). The first pair delivered 1/1 versus 0/1.
The retry kept the same budget and did not replace the failed observation.
It reproduced 444/1,000 mismatches and distinguished two simulated mistakes.
The patch passed the smoke and all six external checks. The failed candidate
command prevents acceptance. The retained report cannot distinguish a faulty
specification, an execution problem or an additional bug missed by the grader.
Future trials record a coarse failure category without logging the samples.

## Same-patch control without a model

The [offline test](../../../test/grub-paired.test.ts) scripts both arms on
replay-tail. Its partial patch appends only the first missing result. The
complete patch appends all of them. Both preserve the public smoke.
The author supplies a working verifier in this control, so the test measures
the completion rule separately from the model's ability to write that verifier.

| Identical patch in each arm | External grade | Ordinary Grub | Bugfix Grub |
| --- | ---: | --- | --- |
| First missing result only | 5/6 | Incorrectly complete | Rejected on public mismatches |
| All missing results | 6/6 | Complete | Complete |

This demonstrates one prevented false completion under a constructed
condition. It does not estimate the frequency of such failures in live use.

## Reproduction and version notes

Run the fixture check from the repository root with local Git history and
installed dependencies. The second command also needs macOS sandbox-exec.
Neither command uses a provider.

```sh
node --import tsx scripts/benchmarks/grub-repairs.ts
node --test --import tsx test/grub-paired.test.ts
```

For fresh paired trials, run once per case and arm with a unique output path
and a fresh coding agent. Keep the grading code outside the worker context.
The interactive driver prints the temporary project path and waits for a
one-line loop decision after each round.

```sh
node --import tsx scripts/benchmarks/grub-paired.ts --interactive \
  --case replay-tail --arm baseline --output /tmp/replay-tail-baseline.json
node --import tsx scripts/benchmarks/grub-paired.ts --interactive \
  --case replay-tail --arm bugfix --output /tmp/replay-tail-bugfix.json
```

The live worker requires explicit `--live` in place of `--interactive`. By
default it calls the Codex CLI. Passing both `--messages-url` and `--model`
selects the bounded Messages adapter, which reads a credential from stdin.
Live runs can incur provider charges. The product extension has no dependency
on these drivers.

The interactive trials used fresh random held-out samples. Before the
Messages trials the runner began freezing the additional inputs and expected
outputs per task, keeping retries reproducible. The current prompts include
the compact-spec guidance from the diagnostic attempt. Host checks now run
with read-only fixture access. The offline control exercises this final
version. A future live comparison should repeat harder cases with identical
versions, budgets and counterbalanced ordering, then independently adjudicate
each disagreement before changing the default.
