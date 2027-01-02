# Phase 2 closure

Accepted for offline use on 2027-01-02. Loop owns the two commands, grants,
snapshot validation, worker and delivery decision. Scripts retain generation
and scoring. The scheduler reserves an ID before any await. The optional third
precheck argument registers a final validation inside the serialized write,
so a queued result cannot outlive a grant or snapshot change. The queue is
per process and file. The scheduler lease identifies the process allowed to
deliver. Other processes editing the task file do not share the write queue.

## Evidence

Windows 11, Node 20.20.0, i5-12600KF. Run the offline entry, then use its
full run ID with the replay and routine commands in the
[plan](../../plans/harness/2027-01-02-heuristic-learning.md).
The routine driver controls the clock, keeps real files, locks and child
processes, and rejects network calls and unexpected process launches.
For dist, transform just the driver with local esbuild and run it without tsx.

```powershell
& '.\node_modules\.bin\esbuild.cmd' scripts/heuristic-learning-routine-e2e.ts --platform=node --format=esm --outfile=.catui-build/routine.mjs
if ($LASTEXITCODE) { exit $LASTEXITCODE }
node .catui-build/routine.mjs --dist "--run=$id" --samples=21
```

One cold approved fire and 20 warm fires per process, followed by a revoked
fire outside the timing sample. Times in milliseconds. Precheck ends when the
candidate decision returns. The final column includes revalidation, a second
tick during evaluation, rescheduling and durable writeback.

| Implementation | Children | Cold precheck | Warm median | Warm p95 | Warm tick sync median | Warm through write median |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Native child per batch | 21 | 188.96 | 188.78 | 195.37 | 0.089 | 191.88 |
| Session worker | 1 | 83.21 | 1.48 | 2.10 | 0.085 | 3.41 |
| Minified dist with native child | 1 | 83.71 | 1.56 | 1.99 | 0.088 | 3.62 |

Separate probes used 50 simultaneous minute tasks with zero jitter, 10 warm
rounds after one cold round. Grouping ready stamps in the queued file update
reduced median completion from 87.17 to 5.58 ms without grants and 110.06 to
41.32 ms with all skips. No delay was introduced to accumulate a group.
Reading the child in parallel with the candidate and manifest brought the
101-fire precheck median from 1.33 to 1.21 ms and 50 approved tasks from 45.28
to 39.77 ms in a separate pair. Individual runs vary. A 500-iteration probe
measured 0.522 ms median for the pipe, fresh VM and decision, 0.098 ms for
reading the child and 0.0047 ms for both source hashes. No approval, digest
or decision is cached.

## Isolation and scope

The 100 ms interrupt, 16 MiB heap, 512 KiB stack, 1 KiB result and 5 second
batch watchdog protect against untrusted code. They are independent of the
performance measurements. Only the Node child and WASM module persist. Every
input gets a fresh VM. A cancelled or broken pipe is discarded. This is not
OS-level isolation. Approval assumes trusted local report and agent files.

Fixed feedback improved 9/12 to 12/12. A fresh offline replay passed both
orders. Source and dist each delivered zero unchanged prompts, one revision
and one revoked prompt with no network or Codex attempts. No live model was
used. Reopen for a new schema or runtime, missed updates, duplicate delivery,
a failed cancellation or isolation failure. Live adoption requires evidence
from a real collector and workload.

## PR self-check

- DIP, quality, package boundaries, structure, root and script typechecks passed.
  The size baseline still contains 32 entries. No new baseline entries.
- Build and dist boundary checks passed. Source and dist child bytes agree.
  npm packlist includes both runtime modules and the child. The repository
  prepare hook could not write Git config during a dry run in the sandbox.
- The three targeted suites passed 57 tests. Release and completion tests
  passed 15 more. The command harness covers local consent and refusal.
- No public SDK or protocol changes, reverse script imports, model calls,
  prompt injection or task schema additions. P1, P2 and P3 updated.
