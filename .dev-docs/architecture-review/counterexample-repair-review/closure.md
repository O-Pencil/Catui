# Acceptance and PR self-check

[Public counterexample feedback](../../../extensions/builtin/grub/README.md#repair-from-a-public-test-failure)
is available for ordinary coding, explicit ordinary checks and automated
Grub execution. See the [matched comparison](experiment.md) for reproducible
results. The main sample shows no completion or false-release improvement.
One extra repair succeeded on an injected control. No broader improvement
can be inferred.

- [x] Dedicated review preceded implementation. The extension owns all
  new runtime behavior. The navigation maps, P3 headers, guide, protocol
  and benchmark records are synchronized. No additional package, shared
  service, reverse import, public API, CLI change or release action.
- [x] The existing context hook adds one bounded reminder at most per
  request or execution turn. It adds no system text or new calls. Command
  eligibility, effective input and the last visible failed result have to
  match. Diagnostic text supplies no proof. Unresolved commands, manual
  review, cancellation and opt-out retain their existing semantics.
- [x] Real Bash/SDK smoke covers success, failure, a different green test,
  ordinary opt-out, a Grub candidate retry and a clean journal. Additional
  checks cover malformed, large and sensitive data, changed commands,
  redaction, baseline/holdout, redirect, abort and mismatched calls.
  The built extension returned one public hint and no held-out hint.
- [x] `verify:dip` passed with 799/799 production headers, 45 maps,
  106 covered directories and 36 registered extensions. `verify:quality`
  passed on 875 files. Static and built package boundaries passed.
  `verify:structure` kept 32 existing oversized files with no new debt.
- [x] `npm run build`, `npx tsc --noEmit`, `npm run typecheck:scripts`
  and direct diagnostics for 13 benchmark and test files passed. The
  public symbol baseline is absent. The export map matches HEAD. Nine
  entry points and their wildcard re-exports (14 files) match HEAD and
  origin/main. Review link and whitespace checks passed.
- [x] Critical harness 432/432, focused tests 142/142 and verification
  contract 35/35 passed. These suites overlap. Harness evaluation passed
  with no policy violations, replay divergences or unpaired calls.
- [x] The nine previous calibration tasks and three repair controls
  passed offline. Both retained runs replayed exactly. Five modified
  copies were rejected for changed source, prompt digest, usage, example
  or score. The two review ledgers match the private run records. API
  use ended at nine requests and 14,047 tokens, including cached input.

The original test log may itself contain sensitive data. Public test
authors must select safe values. The additional context hint filters
common sensitive patterns and cannot guarantee redaction. The previous
trial kept no source for exact historical replay. This run retains local
private files and a pinned benchmark checkout outside Git.
