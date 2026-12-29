# Public counterexamples for repair

Implemented and tested in the default Grub extension. [Decision](findings/CR01-failed-check.md) · [Protocol](protocol.md) · [Results](experiment.md) · [Closure](closure.md)

Ordinary coding and Grub execution should use one small, concrete discrepancy from a failed foreground test in the next model request. An observed failure is diagnostic only. Existing proof, revision, unresolved-test, holdout and user-control semantics remain authoritative.

The default extension and size of the experiment trigger dedicated review. This is cognitive feedback owned by extensions/builtin/grub/verification. Reuse extension events and shared foreground classification. Keep all diagnostic types local and all trial logic under scripts/benchmarks. No changes to protocol, core, entry points, CLI, dependencies, loading or shared proof types.

Acceptance requires exercised positive and suppressed paths in the extension, private offline replay with independent scores for all three prior misses, transparent usage and denominators, five project gates and the workflow self-check. Rollback removes the optional context hint and leaves proofs and existing commands intact.
