# Grub behavior contracts and offline replay

The [design](README.md) and [ownership review](findings/GC01-ownership.md)
cover the implementation in the existing Grub extension. The default workflow
continues to use revision-bound tests. Users can opt into a specific baseline
policy with `--bugfix`, `--feature` or `--refactor`. Each accepts a project
module with `--spec`. The same modules run directly through Node or the
repository's `verify:behavior` script. See the [usage guide](../../../extensions/builtin/grub/README.md#behavior-checks).

## Replay

All four historical changes passed the selected observations. All four
deliberately damaged versions were rejected with exit code 1 and no proof.
Each feature also failed its checks on the original revision.

| Local revision | Policy and observed behavior | Parent | Changed revision | Rejected control |
|----------------|------------------------------|--------|------------------|------------------|
| `c63ed67f` | Feature, local read, grep and find limits | 1,000/1,000 unmet | Passed | Set the grep limit to 120 |
| `3fc119c9` | Feature, quoted goals and option handling | 750/1,000 unmet | Passed | Break the option terminator |
| `a1f86bc3` | Refactor, structural memory scores | Captured | Matched | Count malformed file entries |
| `7f66cc17` | Refactor, async iteration and final result | Captured | Matched | Deliver a spurious empty event |

Run the following from the repository root.

```sh
node --test --import tsx test/grub-contract-history.test.ts
npm run verify:behavior -- scripts/benchmarks/behavior/tool-limits.mjs
npm run verify:behavior -- --snapshot scripts/benchmarks/behavior/event-stream.mjs
```

The [replay](../../../test/grub-contract-history.test.ts) reads local Git
objects into temporary projects. It places moved modules at current paths
without editing their contents. It uses the same [four project specs](../../../scripts/benchmarks/behavior/AGENT.md)
on the parent, changed source and one mutated copy per change. A missing Git
parent skips that case in a shallow checkout. All four ran locally. For
features the standalone check on the parent must fail for the expected
number of public examples. For refactors the parent establishes the digest.
Each accepted candidate covers 1,000 public and 250 additional inputs.
A refactor repeats the observation pass on each revision. The extra inputs
come from the same templates. These inputs are correlated.

This retrospective check measures detection on selected behavior. It does
not estimate model task completion, production defect rates or speed. The
specs and deliberate faults were selected with knowledge of each change.
See the [earlier repair trials](../grub-template-review/experiment.md) for
separate model results. No model API calls were made in this generalization.

## Acceptance and PR self-check

Local working tree based on `372ea999`, Node 24.21.0. No publish or remote write.

- [x] P1, P2 and P3 cover the verification module, benchmark examples and
  command paths. The [dedicated review](README.md) preceded implementation.
  No structural baseline was changed.
- [x] `npm run verify:dip` passed with 778/778 production headers, 45 module
  maps and 36 extensions. `npm run verify:quality` passed on 854 TypeScript
  files. Both `verify:package-boundary` and `verify:package-boundary:dist` passed.
- [x] `npm run build` and `npx tsc --noEmit` passed. Separate TypeScript
  diagnostics passed for eight test and benchmark sources outside the build.
  `verify:structure` found the 37 known oversized files and no additions.
- [x] Focused tests passed 99/99. The overlapping critical suite passed
  406/406 with zero skips. The offline evaluation had no replay divergence,
  policy violation or unpaired tool call. The command suite passed 93/93 and
  the verification plan suite passed 35/35.
- [x] Three scripted SDK runs exercised real extension hooks and Bash, one
  per policy. Tests covered manual exclusion, refused proof reuse, effective
  tool arguments, spec changes, resume, legacy repair migration and status.
  The four example specs ran against the current source. Both snapshots
  matched on replay.
- [x] Verified the minified controller, task runner bytes and package file
  inclusion. Unpacked a local npm tarball and ran both README examples.
  The incorrect count failed 667 public cases. The corrected version passed
  all 1,250. An equivalent rewrite matched the snapshot. Both the table and
  snapshot rejected a later regression.
- [x] The verification module owns baseline policy and proof validation.
  No host dependency reversal, new service context, npm dependency or
  published SDK entry was introduced. The public symbol baseline file is
  absent. As a substitute, compared the export map to HEAD and the nine
  public entry sources plus wildcard re-exports (14 files in total) to HEAD
  and origin/main. They were identical.
- [x] Ordinary sessions acquire no new model calls or injected verifier
  instructions. Explicit contracts reserve a baseline turn and run more
  local checks. Refactors perform twice the observations to catch unstable
  results. Standalone commands have no provider dependency.

## Remaining limits

The checks only observe the behavior selected by the spec. The worker limits
runtime and output, and the project module still runs with Node privileges.
Review its imports. Pinning a spec does not freeze its whole dependency graph.
Digest comparisons do not reveal the exact differing refactor input. An old
repair state's field can be migrated, but altered frozen runner bytes require
the original version or a new baseline. Keep this capability opt-in until a
blind paired study measures independent acceptance, false completion, retries
and total cost across unseen tasks.
