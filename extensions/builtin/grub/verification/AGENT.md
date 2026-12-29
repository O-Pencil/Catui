# Grub behavior verification

> P2 | Parent [Grub extension](../../../AGENT.md#grub--autonomous-iterative-task-runner)

Member List

verification.ts: mode definitions, shared task shape, project spec pinning, runner installation, refactor reference, proof validation and status.
coding.ts: CodingVerification for ordinary conditions, targeted feedback, /verify one-request contracts, cancellation and status.
feedback.ts: Bounded checks on whole document writes and explicitly requested JSON replies. Keeps user content out of warnings.
conditions/: [Inferred request conditions](conditions/AGENT.md) for structured replies, writes and relevant foreground checks, plus one-shot public counterexamples for failed tests.
observation.ts: dispatch-scoped observation of the exact foreground Bash command, effective input, receipt and mode-specific report.
prompts.ts: shared instructions for multi-item Grub, focused repairs, features, refactors and ordinary behavior checks.
runner.mjs: bounded Node worker and standalone entry point. Uses example tables or functions to check behavior, or compares refactor observations against the original digest.
