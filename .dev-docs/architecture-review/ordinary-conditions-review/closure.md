# Acceptance

The existing default Grub extension now infers explicit output conditions
and testing requirements during direct ordinary requests. See the
[user guide](../../../extensions/builtin/grub/README.md#ordinary-coding-requests)
and [module map](../../../extensions/builtin/grub/verification/conditions/AGENT.md).
The local gates pass. The [paired experiment](experiment.md) found no
increase in completion or reduction in false releases. No general quality
improvement is claimed.

## Scope

Direct English and Chinese instructions can impose bounded structural
checks on replies or named file writes. Code edits can suggest nearby
tests through bounded filename probes. Explicit foreground tests require
observed passes on the final revision. The feature never runs a suggested
file, creates a follow-up turn or alters the first prompt. Only existing
requests can receive a transient hint. Status distinguishes inferred
conditions from proof of correctness. A new user instruction cancels the
inferred conditions. Explicit behavior policies and /verify off retain
their existing ownership.

The live comparison used the [frozen protocol](protocol.md). Afterwards,
offline review tightened question and example handling, improved opt-out
recognition, preserved Go package ellipses and excluded arguments from
one-word test runner labels. The ordinary and code controls were rerun
after these changes. Provider results were neither regenerated nor edited.

## Gates and PR self-check

- [x] Dedicated design review and evidence boundary preceded development.
  P1, parent maps, P2, P3, CLI guide, ordinary request examples and
  benchmark maps are synchronized.
- [x] `verify:dip` passed with 797/797 production headers, 106 covered
  production directories, 45 module maps and 36 registered extensions.
  `verify:quality` passed on 873 files. `verify:structure` had 32 known
  oversized files without additions. Package boundary checks passed
  before and after build.
- [x] `npm run build` and `npx tsc --noEmit` passed. Additional TypeScript
  diagnostics covered 11 scripts and tests.
- [x] Harness critical passed 426/426. Offline evaluation passed with
  zero policy violations, replay divergences or unpaired calls. The
  overlapping focused suite passed 136/136 including 22 ordinary SDK and
  recognition tests. Verification plan tests passed 35/35. The built
  extension recognized Chinese requests for unique IDs and a named test,
  and left a plain explanation alone.
- [x] All nine paired calibration tasks passed. The previous Polyglot
  calibration also passed after moving its Messages adapter. The saved
  sanitized records match the live log. Independent aggregation agreed
  with the offline summary. The summary rejected four inconsistent logs.
  Actual usage was 18 calls and 9,805 provider tokens in this experiment.
- [x] No new dependency, public export, host API or reverse runtime
  import. The public symbols baseline was absent. The package export map
  matched HEAD and the nine entry sources including wildcard re-exports
  (14 files) matched both HEAD and origin/main. No release or push.

Future experiments should measure content-level checks on fresh data
and concrete public counterexamples for code. Do not infer a general
benefit from the number of detected constraints.
