# Checklist and ordinary verification acceptance

Implemented the [design](README.md) and [lifecycle boundary](findings/GW01-evidence.md)
in Grub. The [command guide](../../../extensions/builtin/grub/README.md#ordinary-coding-requests)
covers normal requests, whole checklists, focused contracts and manual review.

## What the checks establish

| Path | Accepted evidence | Rejection exercised |
|------|-------------------|---------------------|
| Automated checklist | A current dispatch test and specific evidence for newly passing items | Missing or stale evidence restores the last accepted list and leaves source edits in place |
| Whole task with `--checks` or a lone `--spec` | Normal initializer and original observations, then a final matching candidate on changed source | Invalid initialization, stale candidate and unrelated later check |
| Ordinary edit | Actual foreground command with a matching effective input, exit and revision | Changed command, missing observation, subsequent edit or different request |
| Ordinary `/verify` | One directly submitted request, both phases and a frozen spec | An unrelated passing test cannot validate a feature, even when the assistant claims success |

A single receipt can cover a dispatch containing several claims. The
checklist still needs an evidence note for each. The user must assess whether
the chosen checks exercise the requested behavior. The `--checks` policy
allows an already passing table so a regression suite can span a larger
task. The focused feature and bug policies retain their mismatch requirements.

Normal requests create no autonomous task. A direct edit can receive one
transient reminder in an existing provider request. An ordinary foreground
test can also be observed without an edit. Shell-only changes with no such
test are outside automatic detection. Interactive feedback and `/verify status`
give an independent verdict and cannot retract previously streamed text.
Explicit specs run with the user's normal Node privileges through Bash.
Recheck the original spec and its imports before running it.

## Gates and PR self-check

Local worktree at `372ea999` with Node 24.21.0. No model API calls, publish,
push or remote changes for this work.

- [x] The dedicated review preceded implementation. P1, module maps, source
  headers, tests, command help and usage docs were synchronized.
- [x] `npm run verify:dip` passed with 779/779 production headers, 45 module
  maps and 36 registered extensions. `npm run verify:quality` passed on 855
  files. Both static and distribution package boundary checks passed.
- [x] `npm run build` and `npx tsc --noEmit` passed. Additional TypeScript
  diagnostics passed for ten test and benchmark files. The structure
  check reported 37 known oversized files without additions.
- [x] `npm run test:harness-critical` passed 415/415 without skips. Offline
  evaluation reported a pass rate of 1 with no policy violations, replay
  divergences or unpaired calls. The overlapping focused suite passed
  120/120, the command suite 93/93, verification plan 35/35 and extension
  smoke and resource discovery 16/16.
- [x] The [ordinary SDK tests](../../../test/coding-verification-sdk.test.ts)
  use scripted assistant responses with real tools. The successful edit
  used one transient reminder, no saved reminder and no automatic follow-up.
  Feature success, unrelated test rejection and generated refactor observations
  each used one user request. The [Grub integration tests](../../../test/grub-verification.test.ts)
  cover both generated and supplied whole-task tables, retries and resume.
- [x] The built extension armed a normal request and rejected missing
  evidence. Verified task runner bytes, npm package inclusion and the
  standalone table and comparison examples from an unpacked local tarball.
- [x] No host changes, service locators, dependencies, new public types
  or SDK entry points were needed for this feature. The public symbol
  baseline is absent. Compared the export map with HEAD and the nine entry
  sources including wildcard re-exports (14 files total) with HEAD and
  origin/main. They matched.
- [x] Automatic feedback adds no provider request or autonomous dispatch.
  It can add one short reminder to the next existing context after an edit.
  Eligible checks use bounded workspace digests. Explicit contracts add
  setup instructions and test calls, and rejected Grub progress may cost
  another iteration. Tests establish the evidence rules, not model success
  rates or a speedup.

Revisit coverage attribution if multiple features must require distinct
commands. Revisit host lifecycle support before attempting to block ordinary
streamed replies. No implicit execution of project code or forced retries
were added to ordinary chat.
