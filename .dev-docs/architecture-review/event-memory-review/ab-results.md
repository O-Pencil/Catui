# Event-driven memory A/B results

| Outcome | A · previous NanoMem | B · event-driven NanoMem |
| --- | ---: | ---: |
| Top-five historical hit before the read | 93/292 (31.8%) | 123/292 (42.1%) |
| Top-five historical hit including the read | 93/292 (31.8%) | 146/292 (50.0%) |
| Live repair with a normal finish and every check passing | 1/3 | 2/3 |
| Live behavioral checks passed | 11/16 | 13/16 |

The most repeatable change was a gain of **18.2 percentage points** in
historical retrieval, or **1.57×** the baseline hit rate. File overlap is a
proxy for useful experience. It cannot measure how often an agent completes
a real assignment. The small live trial below addresses that separate question.

## Live historical repairs

The selected lesson reached the first model request on **0/3** baseline tasks
and **3/3** candidate tasks. The baseline completed **1/3** repairs and the
candidate completed **2/3**. One candidate trial encountered a provider error.
These three tasks do not establish a general effect size or a 100-fold gain.

## Design

Three paired Catui SDK runs used the configured `custom-anthropic/MiniMax-M4` model.
Each task started from the parent of a real fix. We ran A first with NanoMem
from `372ea9997133c3ed554d0d3690a934165e8abef7` via a local Git archive.
B used the working-tree package. The SDK, tasks, settings and seeds stayed fixed.
The live runs preceded final changes to scope and freshness checks, scoring
reuse and feedback. Final offline SDK probes reproduced every first-request
lesson set and memory byte count in the table. We did not repeat live
generation after those changes.
One preliminary Qwen request was rejected with HTTP 401 before any tool or usage
was recorded. It is excluded from the six MiniMax runs.

Each run used a fresh temporary workspace, an in-memory session, a read-only store
and only the NanoMem extension. The only tools were `read` and `edit` on the
specified file. The model had up to five turns, six tool calls and 120 seconds.
The harness requested temperature 0, thinking off and 1,536 output tokens per call.
Memory had a configured budget of 2,000 tokens. No personal memory was used.

The same 15 seeded project lessons included 12 distractors and three prior decisions.
The three decisions had file anchors and relevant identifiers. All records had
the same importance and timestamps. Relevant lessons came last, making this a
test against stable ordering of tied records. The prompt identified the affected
file and function without specifying the hidden policy. The lessons deliberately
supplied the missing policy. This tests using previously stored knowledge and
does not measure automatic learning, SAL or uncued recall.

## Checks

The [cases and assertions](../../../scripts/benchmarks/memory/memory-cases.ts)
are outside the model workspace. Before each trial the harness verifies that the
original fails at least one assertion and that the historical fix passes them all.
The isolated checks evaluate the relevant functions with stubbed dependencies in
a permission-limited Node process. They cover a subset of the full integration
contract. In particular, the changelog check supplies an unfiltered list of tags
and can reject an alternative implementation that delegates filtering to Git.
Each successful repair must read, edit, complete normally and pass every check.

| Fix | Required behavior | Original | Historical fix |
| --- | --- | ---: | ---: |
| `9645ef6` | Provider names at 64/65 characters, namespace limits and validation | 4/6 | 6/6 |
| `65be745` | Silent or actionable budget hints at boundary values and on unsupported hosts | 3/6 | 6/6 |
| `2394e25` | Correct release line despite higher or similarly prefixed tags, plus fallback | 1/4 | 4/4 |

## Primary results

The tool column lists successful reads (R) and edits (E) in order. Checks follow
the order of the assertions in the case file, where 1 means passed. Lessons are
the IDs of complete seed summaries present in the serialized SDK request.
The three correct IDs are 13, 14 and 15 respectively. Each trial retained the
same set across requests. The order shown is seed order.

| Variant | Task | Lessons | Tools | Checks | Stop | Calls | Usage | Memory bytes | Prompt bytes |
| --- | --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| A | `9645ef6` | 1–6 | R E E R | 101011 | error | 5 | 20,413 | 1,815 | 67,438 |
| B | `9645ef6` | 4,5,6,13,15 | R E E R | 111111 | stop | 5 | 15,148 | 1,810 | 53,603 |
| A | `65be745` | 1–6 | R E | 111111 | stop | 4 | 13,052 | 1,815 | 45,126 |
| B | `65be745` | 2,3,4,5,14 | R | 000111 | HTTP 500 | 2 | 1,301 | 1,761 | 12,432 |
| A | `2394e25` | 1–6 | R E | 0001 | stop | 4 | 12,170 | 1,815 | 37,713 |
| B | `2394e25` | 5,10,13,15 | R E R | 1111 | stop | 4 | 11,258 | 1,689 | 34,774 |

The first baseline trial ended in error after five requests, the configured turn
count. No HTTP code or network error was recorded. We did not retain its subtype,
so the exact cause is unknown. Two assertions failed independently. The second
candidate trial returned `model_error` with HTTP 500 after one read and no edit.
Both failures count. Across all tasks A passed 11/16 checks and B passed 13/16.

Usage sums the SDK's reported total tokens. Memory bytes measure the system
prompt increase on the first request, using an equivalent offline replay for
the first two A measurements. The totals were 5,445 bytes for A and 5,260 for B.
Prompt bytes sum serialized system prompts and messages across calls, before
provider encoding and excluding tool schemas. A used 13 requests, 45,635 tokens
and 150,277 prompt bytes. B used 11 requests, 27,707 tokens and 100,809 prompt
bytes. Early termination reduces these totals, so they cannot establish savings.

## One paired sensitivity check

Variant B encountered HTTP 500 on the second request of `65be745`. Before any
repeat, we specified exactly one additional pair for that task in reverse order
(B then A), with the same model, settings, inputs, tests and failure rule.
Both original trials remain in the primary results. The extra pair cannot
increase the number of independent tasks. No other task received a repeat.

| Variant | Lessons | Tools | Checks | Stop | Calls | Usage | Memory bytes | Prompt bytes |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| B | 2,3,4,5,14 | R E E R R | 111111 | max_turns_reached | 5 | 21,147 | 1,761 | 86,874 |
| A | 1–6 | R E R | 111111 | stop | 5 | 20,766 | 1,815 | 78,661 |

Both edits passed all six checks. B exhausted the five-turn limit, so it
still failed the normal-finish requirement. The reverse pair would leave
the completion count unchanged. The three tasks share one repository, one
model and a deliberately seeded ordering. The sixteen checks are correlated.

## Historical retrieval replay

[The replay](../../../scripts/benchmarks/memory/history.ts) uses the same two
NanoMem adapters as the live trials, in read-only mode with a 6,000-token
memory setting. It reads 804 non-merge commits from the frozen revision above
that changed one to ten TypeScript files. The second half contributed all 292
multi-file cases. For each case only earlier rows with strictly earlier
committer timestamps entered the store. The episode includes the earlier
subject, touched paths and their tags. The clock used by ranking is set to
the case timestamp. A and B alternate which runs first.

The prompt is the commit subject without its conventional prefix. Both arms
share a SAL terrain built from an archive of the pinned revision. This
keeps changes in a developer's checkout from affecting the sample. Reusing
this single later snapshot introduces some knowledge of the future layout.
The natural subject may itself mention files. One changed path chosen by the
first six hex digits of the commit ID is provided through a simulated read.
The other changed paths are held back from the tool event and used to grade.

A **hit** means one of the first five recalled episode IDs refers to an
earlier change touching at least one held-back file. For the post-read
measure a delivered hint takes the first slot, followed by the original
order with duplicate IDs removed. This fixed-size evaluation order models
attention to the latest tool result. It does not assert that the model
reordered its system prompt or actually used the advice.

| Paired comparison | Added hits | Lost hits | Net hits |
| --- | ---: | ---: | ---: |
| B after read vs A after read | 58 | 5 | +53 |
| B after read vs B before read | 24 | 1 | +23 |

B delivered 126 read hints. Of the 292 cases, 221 had some eligible earlier
match. Keeping the 71 impossible cases in the denominator avoids inflating
the reported rate. The answerable-only rates were 93/221 and 146/221.
Two final runs reproduced every count with zero empty injections. An earlier
exploratory replay used a changing checkout and gave 91–92 baseline hits.
Only the frozen terrain is used in the results table.

The two final runs measured **p95 prompt recall time** of 62.0 → 100.0 ms and
17.7 → 32.0 ms on the same shared machine. Both show overhead. The timing
covers the before-agent hook and excludes the simulated read, terrain scan,
store preparation and model generation. Filesystem cache and machine load
were uncontrolled. This is a cost estimate for a fresh adapter per case.

## Isolating the tool trigger

An additional offline probe used the real SDK and an identical generic
prompt for all three repairs. The scripted provider requested the file
without naming it in the prompt. Neither arm had the target lesson in the
first request. After the read, **A had 0/3 and B had 3/3**. The probe
asserted that the original session messages contained no injected lesson.
This confirms delivery through the real context hook. It does not grade
an edit. All offline probes used disposable stores with no provider calls.

## Reproduction

From the repository root with full Git history, installed dependencies and
Node 24.21.0, run the local comparisons below. Offline probes have
`pass: null` and never contribute to repair totals.

```sh
node --import tsx scripts/benchmarks/memory/history.ts
for variant in A B; do
  node --import tsx scripts/benchmarks/memory/memory-ab.ts --variant "$variant"
  node --import tsx scripts/benchmarks/memory/memory-ab.ts --variant "$variant" --tool-only
done
```

The following commands send the benchmark inputs to the named provider and
may incur charges. Run one task at a time using `--task` to preserve paired
order or continue after a provider error.

```sh
node --import tsx scripts/benchmarks/memory/memory-ab.ts --task 9645ef6 --variant A --live --model custom-anthropic/MiniMax-M4
node --import tsx scripts/benchmarks/memory/memory-ab.ts --task 9645ef6 --variant B --live --model custom-anthropic/MiniMax-M4
```

Repeat for `65be745` and `2394e25`. Exit status 1 means a repair failed its checks.
An interrupted run exits 2. The harness removes temporary sources and transcripts.
