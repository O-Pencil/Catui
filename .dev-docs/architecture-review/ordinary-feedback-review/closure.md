# Acceptance

Implemented the [review](README.md) under the existing Grub extension.
The [user guide](../../../extensions/builtin/grub/README.md#ordinary-coding-requests)
describes defaults and opt-out. This change leaves explicit verification
policies and all Grub task prompts alone. No provider was contacted.

## Fixed event comparison

The [13 paired traces](replay.json) measure extension decisions with the
same scripted inputs and tool outcomes before and after the change.
Each starts with a new extension and workspace. Capture the first system
append, text appended to the next tool result in context and final UI
notifications. Every first prompt was unchanged. The source and compiled
extension emitted identical final traces.

| Scenarios | Model hints before → after | Hint characters before → after | UI notices before → after |
| --- | ---: | ---: | ---: |
| Four replies | 0 → 0 | 0 → 0 | 0 → 1 |
| Five documents | 5 → 3 | 360 → 155 | 5 → 2 |
| Four coding sequences | 4 → 7 | 288 → 451 | 4 → 4 |
| All thirteen | 9 → 10 | 648 → 606 | 9 → 7 |

- The four replies cover an explanation, invalid bare JSON, valid JSON
  and a quoted example. Only the malformed response triggered a warning.
- The documents include plain Markdown, an unclosed code block, valid
  JSON, invalid JSON and invalid JSON followed by a corrected write.
  Generic test reminders fell from five to zero. All three malformed
  writes received format feedback. A correction cleared the warning.
- The coding cases cover a passing test, a subsequent edit that makes
  a pass stale, failed A followed by passing B, and A passing on rerun
  after that sequence. The three recovery hints add context. The same
  two sequences ended with current receipts before and after.

The counts measure visible behavior on a small constructed set. They do
not measure model quality, token billing or task completion. A targeted hint
can influence model tool use. No new calls or follow-up turns are scheduled
by the extension. The [SDK tests](../../../test/coding-verification-sdk.test.ts)
include a scripted worker that corrects a real file in response to a line
number and a malformed reply that gets no automatic retry. A warning cannot
rewrite an already streamed response or guarantee semantic correctness.

## Gates and PR self-check

- [x] Review completed before implementation. Synchronized P1, P2, P3,
  command descriptions, user documentation and regression tests.
- [x] `verify:dip` passed with 789/789 production headers, 45 modules and
  36 extensions. `verify:quality` passed on 865 files. `verify:structure`
  reported 32 known oversized files and no additions.
- [x] `verify:package-boundary`, the distribution check, `build` and
  `tsc --noEmit` passed. Extra TypeScript diagnostics passed for ten test
  and benchmark files.
- [x] Harness critical tests passed 421/421 with no offline evaluation
  divergences, policy violations or unpaired calls. The overlapping
  focused suite passed 125/125, including 11 ordinary verification tests.
  The command suite passed 140/140 and the verification plan passed 35/35.
- [x] No new dependencies, reverse host imports, service locators or
  published types. The public symbol baseline is absent. The package
  export map matched HEAD. Nine entry points and their wildcard sources
  (14 files in all) matched HEAD and origin/main. Shared receipt eligibility
  and acceptance stayed unchanged.

## Next experiment

Use independent grading for real data conversion, editing and code tasks.
Keep first prompts identical and reuse the first tool result across arms.
Branch only when feedback differs. Count actual model calls, tokens per
correct delivery, incorrect releases, unnecessary corrections and missed
requirements. Include tasks where no intervention is needed. Hold off on
automatic retries and wider intent inference until these trade-offs are
measured.
