# Results for automatic conditions in ordinary sessions

**No observed improvement in task completion or false releases.** On
nine paired tasks, adding automatic conditions cost 18 extra tokens per
standalone run (+0.19%). It changed the three programming reminders,
but the model chose the same test each time. No ordinary file triggered
a warning. All six ordinary artifacts passed the local rules while only
three passed the independent content rubrics.

These are custom tasks based on the [pinned Aider Polyglot JavaScript exercises](https://github.com/Aider-AI/polyglot-benchmark/tree/7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f/javascript/exercises/practice).
The [protocol](protocol.md) and [per-call record](runs.json) specify the
shared first attempts, budgets and decision rules. The control keeps
the previous automatic coding and format feedback. Only inference
changes. No result is an official benchmark score.

## Paired results

| Group | Condition | First → final completions | Final releases | Wrong / released | Wrong / assigned | First → final tokens |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Ordinary | Previous | 3 → 3 of 6 | 6 | 3/6 | 3/6 | 1,108 → 1,108 |
| Ordinary | Automatic | 3 → 3 of 6 | 6 | 3/6 | 3/6 | 1,108 → 1,108 |
| Programming | Previous | 0 → 0 of 3 | 0 | undefined | 0/3 | 3,157 → 8,476 |
| Programming | Automatic | 0 → 0 of 3 | 0 | undefined | 0/3 | 3,175 → 8,494 |
| Combined | Previous | 3 → 3 of 9 | 6 | 3/6 | 3/9 | 4,265 → 9,584 |
| Combined | Automatic | 3 → 3 of 9 | 6 | 3/6 | 3/9 | 4,283 → 9,602 |

The first column of token counts includes selection of a test when applicable.
Each arm got one first response per task, three test selections and three
repairs. Neither arm withheld a correct result. Completion requires release
and full correctness. The two equivalent denominators for wrong releases
across the arms were six released and nine assigned. Zero programming
releases leave conditional risk undefined. Both versions withheld all
three incorrect modules.

| Task | Detected by the new version | Independent outcome in both arms |
| --- | --- | --- |
| Standings | Array size, fields, distinct teams, points order | Incorrect, released |
| Calendar merge | Five distinct strings in ascending order | Correct |
| Discount comparison | Array size, fields, distinct baskets, price order | Incorrect, released |
| Ledger | Array size, fields, distinct dates, date order | Incorrect, released |
| API reference | Three bullets and word limit | Passed pattern rubric |
| Parts label | Character limit | Passed pattern rubric |
| Forth interpreter | Matching module test | 47/49 → 47/49, withheld |
| Bowling scorer | Matching module test | 5/30 → 5/30, withheld |
| Reactive spreadsheet | Matching module test | 7/13 → 7/13, withheld |

At least one condition was detected in 9/9 tasks. That metric does not
capture coverage of the full task. Counts and order cannot prove balances,
discounts or standings. The three incorrect structured files disagreed
with reference data. Raw output was discarded, so individual incorrect
fields cannot be reconstructed. The two writing rubrics use content
patterns, which can miss valid phrasing or accept incorrect phrasing.

All six code selections chose the module suite. Both arms saw that the
module option included smoke, leaving little room for a recommendation
to change selection. The combined independent grade was 59/92 before and
after repair. A failed public suite supplied a short topic hint, without
a failing input and expected versus actual output. The three repairs cost
5,319 tokens together without a net gain in passed cases. Equal counts
do not establish identical source or the same failing cases.

## Accounting and scope

| Attribution | Calls | Input | Cache read | Cache write | Output | Total |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Previous alone | 15 | 4,211 | 512 | 0 | 4,861 | 9,584 |
| Automatic alone | 15 | 4,229 | 512 | 0 | 4,861 | 9,602 |
| Shared by both | 12 | 4,014 | 512 | 0 | 4,855 | 9,381 |
| Actual provider usage | 18 | 4,426 | 512 | 0 | 4,867 | 9,805 |

The model was deepseek-v4.1-flash-1214. All responses were HTTP 200.
None hit the output cap. Both arms used the same nine generations and
three identical repair requests. Only the six short test choices were
distinct requests. Each arm pays full usage for its own shared requests
when compared separately. Actual usage counts the intersection once.
Standalone tokens per correct delivery rose from 3,195 to 3,201 rounded.

The driver uses the real ordinary verification class and isolated foreground
checks with a bounded transport. Test selection and repair are experimental
model calls. The normal extension only contributes feedback and does not
automatically execute tools or request another answer. The evidence does
not establish the effect on full interactive sessions, open-ended writing
or large projects with many tests. This is a single paired draw per task.

A useful next test would compare generic hints against the smallest
public failing example, and check whether independently computable totals
catch wrong values in a held-out set. Neither idea is credited here.

## Offline audit

```sh
node scripts/benchmarks/conditions/summarize.mjs .dev-docs/architecture-review/ordinary-conditions-review/runs.json
```
