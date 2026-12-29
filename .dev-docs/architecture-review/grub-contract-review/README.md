# Grub behavior contracts

Design accepted before implementation. Extend the existing default Grub
extension (GB-2) with opt-in feature and refactor verification. The concept
is tool-assisted evaluation. Section 2b places it in the existing Grub
extension, with a single local verification module in place of bugfix-only
helpers. The runner remains a self-contained Node asset. Allow direct use
with a project spec from a shell or CI. No agent, provider or runtime hooks
are necessary in that path. Keep manual approval, ordinary Grub, Goal and
Team unchanged.

Keep the four executable [example specs](../../../scripts/benchmarks/behavior/AGENT.md)
in the benchmark layer. Replay those same files against historical sources
in temporary workspaces. Do not ship benchmark fixtures in the extension.

## Decision

- Preserve the bugfix requirement of both a mismatch and a working control.
  A new feature may be entirely absent. Require at least one unmet expectation
  and never count an uncaught error as evidence.
- For a refactor, sample the original implementation itself. Digest canonical
  inputs and outputs over public and additional samples on both revisions.
  Require deterministic observations and meaningful variation. Reject drift.
- Allow an explicit existing project spec via `--spec`, pin its bytes at
  task creation and validate the mode through the selected executable,
  report, saved state and receipt. Use separate shell entry points for
  project checks and snapshot comparisons. Preserve Grub's foreground
  permissions. Installation and discovery must never execute project code.
- Keep types private to the verification module. No new dependency, host
  import, published symbol, model request or default prompt overhead.

## Acceptance

Exercise all three policies, manual exclusion, setup errors, artifact
tampering, effective Bash inputs, persistence, reuse and the distribution.
Replay historical feature and refactor changes, plus deliberate regressions,
without provider requests. Run the repository gates and PR self-check.
See [ownership](findings/GC01-ownership.md) and [closure](closure.md).
