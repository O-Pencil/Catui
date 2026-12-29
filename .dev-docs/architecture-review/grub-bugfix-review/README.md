# Grub bug repair review

Decision approved for implementation before source changes. This is a default-loaded
extension change (GB-2), with explicit opt-in per task via `/grub --bugfix <goal>`.
The additional work and prompts belong only to that mode. Ordinary tasks, manual
acceptance, Team, the public SDK and the agent loop retain their contracts.

## Scope and ownership

The concept is a tool-assisted verification workflow. Under section 2b its owner
is `extensions/builtin/grub`. The extension owns baseline capture, one focused
checklist item, prompt selection, receipt validation and durable task state.
Keep verifier code and private types in a child directory. Use existing Bash
events, shared workspace digests and the existing task lifecycle. No import
from Evolution, new extension, provider call, protocol change or dependency.
The experiment belongs in scripts/benchmarks, outside product runtime. The existing
shared revision scanner must also recognize its existing metadata exclusions at
the launch directory inside a Git monorepo. Keep all other source files in scope.
The release manifest must include the exact runner asset. Freeze the randomized
holdout per task so retries cannot select a passing sample by chance.
Use the same permission and isolation boundaries for optional small-budget
Messages API experiments. Only the selected fixture source, public smoke test,
Grub instructions and prior setup response go to that provider.

## Acceptance

- Demonstrate both target failure and adjacent working behavior before edits.
  Reject a surviving simulated incorrect implementation. Require reproducible
  inputs and expected values across revisions, including across resume.
- Require a fresh, successful foreground check of the frozen verifier after
  a workspace change. Exercise new inputs at acceptance. Reject edited files,
  missing evidence, background checks, crashes, stale results and manual bypass.
- Test actual Bash and Grub dispatch, ordinary tasks, status, recovery and limits.
  Run the five gates, structure and critical harness suite. Report costs and
  independent judgments on paired historical repairs, including failed runs.

See [verification boundary](findings/GB01-verification.md),
[paired trials and offline controls](experiment.md) and [closure](closure.md).
