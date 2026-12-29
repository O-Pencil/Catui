# Adaptive memory results

**No measured outcome supports a 100× improvement.** Compared with the
previous event-driven adapter, the adaptive arm found a related record in
seven additional tasks out of 292. The improvement after a file read was
2.40 percentage points, or 1.048×. Online feedback cost one hit relative
to freezing the new weights. These results do not establish a gain in
autonomous repair success.

## Historical retrieval

| Measure | A · event-driven | B · frozen | B · learning |
| --- | ---: | ---: | ---: |
| Hit in the first five records before the read | 123/292 | 135/292 | 135/292 |
| Hit in the first five records including the read | 146/292 | 154/292 | 153/292 |
| Hit rate including the read | 50.00% | 52.74% | 52.40% |
| Mean reciprocal rank through position five | 0.4102 | 0.4283 | 0.4276 |
| Hit where a related record existed | 146/221 | 154/221 | 153/221 |
| Prompt hook p95, milliseconds | 28.71 | 39.36 | 39.09 |
| Mean prompt bytes added by memory | 3,812 | 3,810 | 3,810 |
| Mean tool hint bytes per task | 53.1 | 48.5 | 48.9 |
| Timeouts | 0 | 0 | 0 |

The learning arm gained ten hits and lost three versus A. With only 13
discordant pairs, an exploratory two-sided exact sign test gives p = 0.092.
Adjacent tasks can be related, so the independence assumption is weak.
The extra local prompt latency was about 10 ms at p95. Timing varies with
the machine and concurrent builds. There was no extra inference for ranking.

| Consecutive tasks | Answerable | A | B frozen | B learning |
| --- | ---: | ---: | ---: | ---: |
| 1–73 | 56 | 46 | 46 | 46 |
| 74–146 | 53 | 30 | 36 | 36 |
| 147–219 | 56 | 31 | 32 | 31 |
| 220–292 | 56 | 39 | 40 | 40 |

Learning changed 28 top-five lists versus frozen. It gained zero hits and
lost one. There is no consistent upward trend. As an independent reference,
the [original adapter](../event-memory-review/ab-results.md) from Git
without the first event-memory patch scored 93/292 in a fresh replay.
The cumulative change to 153/292 is 1.65×. The incremental comparison
above avoids counting the first round twice.

### What counts as a hit

[History replay](../../../scripts/benchmarks/memory/history-replay.ts)
uses 804 non-merge commits changing one to ten TypeScript files at
`372ea9997133c3ed554d0d3690a934165e8abef7`. Take multi-file tasks in
the latter half of the topological history. The prompt is the commit
subject without its conventional prefix. Reveal one file selected by
the revision ID and hide the others. A hit requires an earlier episode
that changed a hidden file. Before the read, take up to five injected
episodes. After the read, prepend any new tool hint and keep the first
five distinct episodes. A miss has reciprocal rank zero.

The same pinned repository terrain and SAL settings are used for all arms.
This is a fixed structural index, so the experiment does not reconstruct
each historical checkout. Only episodes earlier in both topological order
and time are eligible. All 71 tasks with no matching history count as misses.
Even perfect retrieval would reach only 221/292, at most 1.51× A on this
definition. File overlap is a proxy for useful recall.

Each task uses fresh, isolated adapters with read-only recall, a budget of
6,000 estimated tokens and rotated arm order. The evaluator writes 1,105
delayed positive or negative overlap labels on 221 answerable tasks only
to the learning arm. It holds timestamp ties and out-of-order labels until
later tasks. This tests the policy using retrieval feedback. Production
receives sparser checked outcomes. The 292 replays are not 292 model fixes
or an observation of personal usage over months.

## Executable historical repairs

[Repair replay](../../../scripts/benchmarks/memory/repairs.ts) starts at each
parent revision, runs the checks, reads the file, applies the historical
edit and reruns the same check. A new session then sees either the exact
inverse edit or a verified harmless edit in the same file.

| Revision | Failing checks before | Failing checks after | Next step A / B | Reversal warned A / B | False alarm A / B |
| --- | ---: | ---: | --- | --- | --- |
| `9645ef6` MCP name policy | 2/6 | 0/6 | no / yes | no / yes | no / no |
| `65be745` handoff hints | 3/6 | 0/6 | no / yes | no / yes | no / no |
| `2394e25` release lines | 3/4 | 0/4 | no / yes | no / yes | no / no |

Both arms received the original fixes. Both passed 16/16 checks after
the edits. B supplied the correct next action after a read and warned
before the inverse change on all three tasks. A scored zero on both
measures, so no finite gain ratio exists. The warnings did not block the
edit. These are three positive controls and three negative controls.
They do not measure the number of regressions prevented in daily use.

Offline SDK probes with a hidden path found the target in neither arm
before the read and in both arms on all three second requests. Hints
did not enter the journal. A separate built-package SDK smoke used real
read, edit and shell tools with a scripted offline model. A failing Node
test, successful repair and successful rerun produced one saved case.
After a restart a reversal raised a warning before the file changed.

## Paired model work

[The one-function benchmark](../../../scripts/benchmarks/memory/paired-repair.ts)
uses the same 15 seeded project lessons, parent functions, hidden behavioral
checks and 2,000-token memory setting for both variants. It hides file paths
and function names during recall. The model sees the resulting injection
and the same source snippet. The MCP lesson rose from fourth to first.
The release-line lesson was already first in both arms and both complete
input packets were identical. We skipped that generation to save quota.

The remote budget was four HTTP requests including failures. A local
Token Plan credential for `deepseek-v4.1-flash-1214` returned HTTP 401.
A non-streaming MiniMax request returned HTTP 400. Neither returned usage
or a repair. We then used the Catui-compatible streaming SDK for one
matched pair at temperature 0.1 with no automatic retries. Both responses
hit the 768-token limit. The two remaining requests each had a larger
output allowance than the original 512-token plan while retaining the
same combined 1,536-token output budget for successful requests.

| MiniMax-M4 | Input | Cache read | Output | Complete | Graded assertions |
| --- | ---: | ---: | ---: | --- | --- |
| A | 812 | 128 | 768 | no | unavailable |
| B | 942 | 0 | 768 | no | unavailable |

Count both incomplete generations as failed repairs. Neither produced a
gradeable answer. There is no live success ratio. No provider response or
credential is stored in this report. Input, output and cache counters are
separate provider fields.

As a separate blind check, two fresh Codex workers received randomized
packets for the same MCP task, one packet each. Each was restricted to
its own packet, with no repository, network, prior conversation or access
to grading. Neither used the external provider budget. Both returned the
same replacement function and passed 6/6 hidden assertions. The parent
passed 4/6. The matching SHA-256 of both answers was
`89711c9f615ff6aaed8a4bf6cb104f7f798d2c9eb9e473d50a0882a2ef0a6ee9`.
One matched task cannot establish a difference in coding ability.

## Reproduction

Run from a checkout with the pinned Git objects, installed dependencies and
the candidate changes. The previous patch is verified by SHA-256 against
`85729f5886ec51add1a4e4b4899cf4a91bc9664399f2192089d217f72b6c181b`.
The baseline loader only applies its memory source files in a temporary
directory. None of these commands invoke a paid model.

```sh
node --import tsx scripts/benchmarks/memory/history.ts
export CATUI_MEMORY_BASELINE_PATCH=/absolute/path/to/catui-event-memory.patch
node --import tsx scripts/benchmarks/memory/longitudinal.ts
node --import tsx scripts/benchmarks/memory/repairs.ts
node --import tsx scripts/benchmarks/memory/memory-ab.ts --variant A --tool-only
node --import tsx scripts/benchmarks/memory/memory-ab.ts --variant B --tool-only
node --import tsx scripts/benchmarks/memory/paired-repair.ts --distinct-only
```

For another blind comparison, run the paired script with `--blind-dir`
and a new directory. Give each worker only its numbered `task.txt`. Save
one function in each corresponding `answer.ts`. Pass the same directory
to `--grade-dir` for independent grading. Live calls require explicit
`--live`. Use `--distinct-only` to skip identical requests.
