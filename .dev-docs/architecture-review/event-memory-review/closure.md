# Acceptance record

The [review](README.md) preceded implementation. The [paired comparison](ab-results.md)
found 53 additional historical hits in 292 cases and one more complete
repair in three live tasks. The live sample is too small for a general
multiplier. No personal memory entered the benchmark.

## Implementation

| Owner | Responsibility |
| --- | --- |
| [Adapter](../../../packages/mem-core/src/extension.ts) | Bind the prompt, awaited tool result, cloned context, final outcome and extraction to the existing policy. |
| [Event recall](../../../packages/mem-core/src/event-recall.ts) and [signals](../../../packages/mem-core/src/event-signals.ts) | Rebuild the exact key index per request, rank within existing tiers and recheck bounded references. |
| [Feedback](../../../packages/mem-core/src/engine-reinforce.ts) | Track exposure, matching edits, checks and revisions. Withhold ambiguous credit. |
| [Corrections](../../../packages/mem-core/src/memory-correction.ts) | Keep scoped history in V2 and remove obsolete active and archived projections. |
| [Benchmark module](../../../scripts/benchmarks/memory/AGENT.md) | Load the original package from Git and the candidate from source. Keep grading independent of either store. |

## PR self-check

- [x] P2 maps and P3 contracts updated. No extension directory or default
  registration changed. No new dependency, reverse host import, shared
  protocol field or global context channel.
- [x] All five gates passed locally. Ran `npm run verify:dip`,
  `npm run verify:quality`, `npm run verify:package-boundary`, `npm run build`
  and `npx tsc --noEmit`. Also passed the scripts type check, distribution
  boundary check and structure check. The latter reported 37 existing
  oversized files and no new entries. The baseline files were unchanged.
  Repeated the five gates, scripts check, distribution and structure checks
  and CLI version smoke in a disposable archive of `372ea999` with only
  the memory changes and installed dependencies. This excluded concurrent
  work in the checkout. All passed.
- [x] Built `catui-mem` and ran `node --import tsx --test packages/mem-core/test/*.test.ts`
  with 66 passing tests. The repository verification contract passed 35/35.
  An additional optional `--noUnusedLocals` check reports five existing
  unused declarations in the untouched `full-insights-html.ts`.
- [x] Compared TypeScript export names for all nine host entries and both
  memory package entries against `372ea999`. No names changed. The historical
  root snapshot recovered from `0f0281b5^` predates the SDK split. Its
  276 missing and three added root names were already present in the diff
  against the base revision. The current root has 23 exports, the memory
  barrel 108 and its extension one.
- [x] Intentional additive changes include optional triggers on episodes
  and V2 records, optional V2 verification counts, optional evidence on
  `remember` and `extractAndStore`, an optional event adapter on
  `getMemoryInjection` and the existing V2 project scope on archive revival.
  Older store files remain readable. Automatic retrieval and ID lookup
  no longer increment usage. Newly compiled procedures start as drafts.
- [x] No additional provider call for ranking, hint delivery or feedback.
  The extraction prompt gains one correction rule. Tool hints reserve 5%
  of the estimated budget, at most 1,200 characters across three hints.
  This is a character estimate. Existing tier minima and formatting still
  affect token usage. The [report](ab-results.md) records request sizes,
  live usage and the additional lookup cost.
- [x] Built CLI returned version 1.2.36. A scripted offline SDK session
  loaded `catui-mem/extension` from the build, read and edited a temporary
  CommonJS normalizer, then ran an actual `node --test` assertion. The shell
  exited zero, the session finished normally and one verification persisted.
  Separate SDK probes checked delayed context and journal isolation. Package
  tests cover pause, resume, off, read-only, forget, expiry, changed files,
  owner isolation, same-turn edits, retraction, failed checks and restart.
- [x] Dedicated pre-implementation review and finding cards linked from
  the [decision](README.md). Keep distribution and release separate from
  this local change.

## Limits

Conservative matching can miss paraphrases or unsupported check commands.
Legacy memories without file stamps cannot support change detection. File
size and modification time can miss a same-size replacement with preserved
timestamps. The adapter can withhold future hints but cannot retract
information already sent in a prompt. File overlap and verified edit
attribution remain proxies. Reopen on scope leaks, mistaken promotion,
stale advice or memory control regressions.
