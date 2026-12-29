# Verification for checklists and ordinary coding

Design accepted before implementation. Extend the existing built-in Grub
extension under section 2b and GB-2. Tool-assisted evaluation and local status
belong to its verification module. Keep the runtime, permission model,
provider, CLI flags, published protocols and other extension owners unchanged.

## Decision

- For normal automatic Grub checklists require inspectable evidence and
  a fresh check on each dispatch that marks work as passing. Keep manual
  acceptance explicit. Add a project-wide table policy (`--checks`, also
  selected by a lone `--spec`) alongside existing focused contracts. Combine
  the frozen original and final observations with normal multi-item progress.
- In ordinary coding runs provide lightweight feedback after actual file
  edits and observed tests. A local `/verify` control can opt the next
  ordinary request into the same baseline and candidate policies, with
  generated or pinned specs. Keep this a single user request, no autonomous
  continuation and no automatic shell execution.
- Share the runner, proof validation, exact command matching and workspace
  receipts. Use private local types. Only explicit verification creates
  artifacts. Do not load specs during discovery or run checks on the user's
  behalf. No new dependency or default model requests.

See [the lifecycle finding](findings/GW01-evidence.md) and [acceptance](closure.md).
