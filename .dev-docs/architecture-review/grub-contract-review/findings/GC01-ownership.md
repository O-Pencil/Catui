# GC01 Reusing evidence without widening authority

The old verifier assumes every baseline must be partly wrong. That excludes
new APIs and correct existing behavior. The refactor oracle must be the
original observation, independent of a hand-authored expected function.
Commit to the sampled behavior before accepting edits. Constrain the running
mode outside the authored module. A feature test cannot relax a bugfix gate.

Project specs are executable code. A Grub task may point only to a regular
small module inside the project, outside harness metadata. Freeze its bytes
and the task adapter, keep paths out of shell arguments and validate both
again on completion. Preserve previous bugfix semantics and reject changes
to a frozen runner. Direct execution is initiated by the user. Its exit
code is usable in CI but it cannot issue a Grub receipt for an unrelated turn.

A matching sample does not prove universal equivalence. Results may depend
on fixture quality or side effects. Do not automatically apply this workflow
to a session or other task owners.
