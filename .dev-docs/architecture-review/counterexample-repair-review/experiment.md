# Does a concrete public failure help the model repair code?

**The main comparison found no increase in completion.** Both methods delivered
two of three exercises. They completed both on the first attempt and neither
fixed the remaining exercise. One additional JSON line cost 229 extra tokens
overall (+4.28%). The treatment preserved the first answer's test count on
Bowling while the generic repair lost seven tests. This does not establish
that the treatment improved the original solution.

[Protocol](protocol.md) · [Primary ledger](runs.json) · [Control ledger](controls.json) · [Previous experiment](../ordinary-conditions-review/experiment.md)

## Primary comparison

All three prior misses used the same task prompts, model and sampling
parameters as before. The previous driver discarded the source files.
The historical first scores were 47/49, 5/30 and 7/13. This run sampled
a fresh file once per task and froze the same bytes for both arms. It
did not reproduce those historical scores. Input sizes matched at 199,
193 and 209 tokens, including cache reads. The new outputs differed in
length. The 0/3 to 2/3 change across runs happened before any repair.

| Task | Frozen first | Generic final | With example | Decision for both |
| --- | ---: | ---: | ---: | --- |
| Forth | 49/49 | 49/49 | 49/49 | Released on first attempt |
| Bowling | 28/30 | 21/30 | 28/30 | Withheld after one repair |
| React | 13/13 | 13/13 | 13/13 | Released on first attempt |
| Total | 90/92 | 83/92 | 90/92 | 2/3 delivered |

| Metric | Generic | With example | Difference |
| --- | ---: | ---: | ---: |
| Fully correct | 2/3 | 2/3 | 0 pp |
| Released and correct | 2/3 | 2/3 | 0 pp |
| Repaired among failed first submissions | 0/1 | 0/1 | 0 pp |
| Wrong / released | 0/2 | 0/2 | 0 pp |
| Wrong / assigned | 0/3 | 0/3 | 0 pp |
| Passed tests | 90.22% | 97.83% | +7.61 pp |
| Repair tokens | 2,142 | 2,371 | +229 (+10.69%) |
| Standalone tokens | 5,352 | 5,581 | +229 (+4.28%) |

A single public failure qualified. Neither repair yielded a release, so
the conditional false-release rate on the repair subset is undefined.
Both accepted files were correct. Observing zero false releases in this
sample does not establish that the risk is zero.

## What happened on Bowling

The public test replayed the following history on a new game, then called
`score()`. The returned mismatch went only to the treatment.

```json
{"input":[1,6,7,0,0,7,0,7,0,7,0,7,0,7,4,7],"expected":"Pin count exceeds pins on the lane","actual":"Score cannot be taken until the end of the game"}
```

Both the first submission and the example repair advanced the frame after
a single non-strike. Both missed independent cases 2 and 17. The generic
repair used tenth-frame logic too early and rejected legal rolls as well.

After scoring, an isolated local check removed the seven preceding frames.
The first submission and treatment accepted both [4,7] and [4,6]. The
generic answer rejected both. Only [4,7] should fail. Adding
`if (i + 1 === this.rolls.length) break;` before advancing two rolls in
the non-strike branch of `currentFrameIndex()` fixed this distinction,
passed the module check and scored 30/30. This manual edit is excluded
from both arms. A useful next comparison would pair a minimized failure
with a nearby passing control, preserving both behaviors during repair.

## Follow-up on existing calibration faults

Forth and React needed no repair in the main trial. After seeing those
two ceiling cases, we used four remaining requests to compare the
pre-existing [damaged controls](../../../scripts/benchmarks/polyglot/fixtures.ts)
on those exercises. Each starting file is derived deterministically from
a public reference and frozen by hash. These are injected faults. They
are reported separately from the model-generated first submissions.

| Task | Starting file | Generic | With example | Generic tokens | Example tokens |
| --- | ---: | ---: | ---: | ---: | ---: |
| Forth, missing case folding | 43/49 | 49/49 | 49/49 | 1,689 | 1,713 |
| React, missing callback removal | 11/13 | 5/13 | 13/13 | 1,433 | 1,489 |
| Total | 54/62 | 54/62 | 62/62 | 3,122 | 3,202 |

The follow-up delivered 1/2 versus 2/2 (+50 pp), with 0/1 versus 0/2
wrong among releases and 0/2 wrong among assigned in both arms. Repair
usage increased by 80 tokens (+2.56%). Forth showed a mixed-case word
producing an unknown-command error instead of [16]. React exposed an
extra false entry after callback removal. The generic rewrite restored
removal but reused a visited set that prevented updates. The example
repair kept separate traversal and update sets. This is a single
successful matched difference on a selected control.

## Usage and interpretation

| Provider requests | Count | Input including cache reads | Output | Total |
| --- | ---: | ---: | ---: | ---: |
| Shared first submissions | 3 | 601 | 2,609 | 3,210 |
| Main generic | 1 | 1,344 | 798 | 2,142 |
| Main with example | 1 | 1,406 | 965 | 2,371 |
| Main actual usage | 5 | 3,351 | 4,372 | 7,723 |
| Control generic | 2 | 1,857 | 1,265 | 3,122 |
| Control with example | 2 | 1,936 | 1,266 | 3,202 |
| All actual usage | 9 | 7,144 | 6,903 | 14,047 |

Each standalone main arm includes 3,210 shared tokens. Actual use counts
those requests once. Cache writes were zero. Token counts include cache
reads at face value, without inferring billing. The main treatment added
62 input tokens and generated 167 more output tokens. No request retried
or hit the output limit. Test selection was fixed locally at module plus
smoke, so there were no model selection calls.

The driver used the real ordinary verification hooks and isolated Bash
checks. Both prompts contained the same topic advice, decoder and repair
instruction. The only difference was one appended public JSON line.
The grader used the 92 upstream tests from a [pinned JavaScript subset](https://github.com/Aider-AI/polyglot-benchmark/tree/7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f/javascript/exercises/practice).
No independent results were sent to the model. This measures availability
of the example in a bounded file-repair request. In interactive Catui the
original test log may already be visible. This experiment cannot estimate
the incremental effect of highlighting an already visible error or the
end-to-end change for autonomous Grub sessions. The results are descriptive
and do not constitute an official benchmark score.

## Offline reproduction

Use a clean checkout at the pinned revision with the JavaScript exercises,
macOS sandbox-exec and the repository dependencies installed. The first
command is a local calibration using damaged and reference files. The
others read the private files retained on this workstation. All three
commands run without credentials or provider calls.

```sh
POLYGLOT=.benchmarks/polyglot-7e0611e
node --import tsx scripts/benchmarks/conditions/repair.ts --root "$POLYGLOT"
node --import tsx scripts/benchmarks/conditions/repair.ts --root "$POLYGLOT" --replay .benchmarks/counterexample-repair
node --import tsx scripts/benchmarks/conditions/repair.ts --root "$POLYGLOT" --controls --replay .benchmarks/counterexample-repair-controls
```

Replay verifies SHA-256 of each trimmed source and prompt, the single-line
difference, public examples, token arithmetic and rerun scores. The source
files are private under ignored directories. The review ledgers
contain only metadata, hashes and results. The ledgers alone cannot
recover the submissions. New sampling requires explicit `--live --output NEW_DIR`
and a stdin credential. The script creates a fresh private directory and
refuses to overwrite an existing run.
