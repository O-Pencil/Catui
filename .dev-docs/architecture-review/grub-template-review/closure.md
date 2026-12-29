# Closure

The [original review](README.md) and [verification boundary](findings/GT01-boundary.md)
approved the extension-owned table compiler and isolated driver diagnosis.
The [comparison](experiment.md) supports smaller verifier files. It leaves
the false-completion rate, general speed and limited-model reliability open.
Revisit these before changing the default or increasing model budgets.

## Acceptance and PR self-check

Local working tree based on `372ea999`, Node 24.21.0. No release or remote
write is part of this experiment.

- [x] P1, P2 and P3 cover Grub and the historical driver. The structural
  baseline was unchanged.
- [x] `npm run verify:dip` passed with 773/773 production headers, 45 module
  maps and 36 registered extensions. `npm run verify:quality` passed on
  846 files. `npm run verify:package-boundary` and its `:dist` check passed.
- [x] `npm run build` and `npx tsc --noEmit` passed. The additional seven
  benchmark and test sources passed separate TypeScript diagnostics.
- [x] `npm run verify:structure` found only the 37 known oversized files.
  `npm run verify:contract` passed 35 tests. The focused suite passed 84
  tests, including the five paired controls. The overlapping critical suite
  passed 390 tests and its offline evaluation.
- [x] The runner compiles data inside the existing worker. No additional
  execution privileges, dependencies, public types, cross-extension imports
  or core changes. A previously frozen runner with different bytes must
  finish on the original version or start a fresh reproduction.
- [x] The package export map matched HEAD. The named historical symbol file
  was absent, so all nine entry sources and their transitive wildcard exports
  (14 files total) were compared byte for byte with HEAD and local origin/main.
- [x] Ordinary Grub gains no provider calls or prompt content. The opt-in
  setup block shrank. The interactive comparison lacks token telemetry.
  API budget and failed probes are included in the trial records.
- [x] SDK dispatch, real Bash, compatibility, invalid inputs, stale proofs,
  additional samples, a failed setup budget stop and isolated reference
  checks were exercised. The minified controller installed the packaged
  runner. The documented example reproduced 667 mismatches and passed
  1,000 plus 250 checks after repair. Dry-run npm packaging included all
  verifier assets.
- [x] The dedicated default-extension review preceded source changes.
  The old refusal's precise cause remains unidentifiable from surviving
  records. The two offline controls preserve this distinction.
