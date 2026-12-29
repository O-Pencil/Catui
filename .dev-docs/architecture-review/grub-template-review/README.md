# Grub verifier templates

Decision approved before implementation. This is a GB-2 change to an
existing default extension with opt-in behavior. The tool-assisted verification
workflow originally lived in `extensions/builtin/grub/bugfix/` under section 2b.
The [behavior contract review](../grub-contract-review/README.md) moved the
shared verifier to `extensions/builtin/grub/verification/`.
Benchmark transport, differential diagnosis and independent grading belong
in `scripts/benchmarks/`. The runner consumes a task-local example table,
builds deterministic inputs, oracle lookups and two distinct fault simulations
inside the existing bounded worker. Keep the original programmatic interface.
Require the same revision, control, mismatch, additional sample and authority
checks. No new host imports, provider calls from product code, dependencies,
public types or flags on the user command.

## Outcome

All nine coding-agent attempts delivered. The three table specs were
20.7% smaller in aggregate than their handwritten counterparts. The
separate DeepSeek probes did not deliver. Keep the mode explicit.
See the [trial plan](protocol.md), [analysis](experiment.md) and
[sanitized records](runs.json).

## Acceptance

- Bound the old rejection with offline evidence before changing generation.
  Split host test failures, missing receipts and command failures. After a
  failed check, test the same spec against the reference in isolation, outside
  the worker's view. Keep the reports free of generated text and credentials.
- Test both spec formats, invalid or contradictory rows, held-out inputs,
  simulated mistakes, stable replay, real Bash and the package artifact.
- Preselect three historical tasks involving interacting conditions. Compare
  ordinary, handwritten and template modes with independent grading. Control
  model budget and report failed attempts and measurement limitations.
- Walk the repository gates and PR checklist. See the
  [finding](findings/GT01-boundary.md) and [closure](closure.md).
