# Closure

The [review](README.md) approved an opt-in Grub path for reproducible
Node-observable bugs. The [paired experiment](experiment.md) found equal
delivery rates across three historical tasks and a regression on a separate
small-budget trial. Keep ordinary Grub as the default. The frozen oracle
and simulated incorrect outputs remain the task author's responsibility.
They can be mistaken even when every generated case passes.

## Local acceptance

Checked the working tree based on `372ea999` with Node 24.21.0.

| Gate | Result |
| --- | --- |
| `npm run verify:dip` | Passed, 768/768 production headers, 36/36 extensions |
| `npm run verify:quality` | Passed, 838 TypeScript files |
| `npm run verify:package-boundary` | Passed, static checks |
| `npm run build` | Passed, production assets and minified distribution |
| `npx tsc --noEmit` | Passed, plus separate compiler diagnostics for three benchmark and four test files |
| `npm run verify:package-boundary:dist` | Passed after build |
| `npm run verify:structure` | No new violations, 37 existing oversized files |
| `npm run verify:contract` | 35/35 passed |
| `npm run test:harness-critical` | 386/386 passed, offline harness evaluation passed with zero replay divergences, policy violations or unpaired calls |
| Focused Grub suite | 78/78 passed including two paired offline controls, overlaps the critical tests |
| Historical fixture validation | Public smoke green on all six revisions, independent grade distinguishes each parent from its reference fix |
| Package smoke | Dry-run npm tarball includes the runner and three JS modules. Minified controller and command parser started a repair and installed two byte-identical copies of the source runner |

## PR self-check

- [x] P1, module maps and P3 headers cover the command, verifier, shared
  revision behavior and benchmark scripts. The structural baseline is unchanged.
- [x] All five required gates passed. The additional local checks are listed above.
- [x] Verification policy and state stay in Grub. The shared revision helper
  recognizes existing bookkeeping exclusions at the launch directory in
  nested Git checkouts. No new dependencies, reverse imports or core API.
- [x] Package export map unchanged from HEAD. The historical symbol manifest
  referenced by the workflow is absent in this checkout. Compared all nine
  public entry sources and their transitive wildcard export sources (14 files)
  byte for byte with both HEAD and the local `origin/main` ref. All matched.
- [x] Ordinary tasks add no model round or verifier prompt. Explicit repairs
  spend context and local CPU writing and running a specification. Live model
  experiments require an explicit driver option. No provider key is part of
  the feature, test fixtures or saved reports.
- [x] Exercised real SDK dispatch and Bash receipts, CLI parsing, status,
  ordinary and manual modes, failed setup, blocked initialization, stale
  or altered evidence, restart and resume. The paired driver is a separate
  macOS experiment. Its read-only host checks do not sandbox product use.
- [x] Dedicated default-extension review and [verification boundary](findings/GB01-verification.md)
  recorded before implementation. Revisit before allowing automatic execution
  of untrusted files, adding a provider call or changing the default policy.
