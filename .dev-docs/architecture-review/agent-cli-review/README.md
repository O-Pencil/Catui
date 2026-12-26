# Agent CLI review

Design review complete before implementation. See the [implementation record](closure.md) for acceptance and limits. Baseline 19f1f16. This affects the runtime, default extensions, CLI, TUI, execution costs and workspace edits, requiring a dedicated §3 review.

The intent is to make parallel coding and headless runs safe to supervise, keep tool exposure affordable across providers and preserve reversible edits. The findings below record the observed failures and decisions.

- [AC01](findings/AC01-workspaces.md) covers project identity, reviewable changes and local restoration.
- [AC02](findings/AC02-outcomes.md) covers completion, validation, automation and supervision.
- [AC03](findings/AC03-tools.md) covers permission ceilings, tool discovery and context.
- [AC04](findings/AC04-operations.md) covers progress, startup and evaluation.

Apply the §2b ownership tree. Session and workspace primitives shared across modes stay under core. Commands and workflow state remain extension-owned. CLI option parsing and mode presenters adapt narrow data. Reuse existing contracts, keep new types local and preserve external SDK signatures where possible. No default external telemetry or provider credentials in fixtures. Introduce no dependency without reviewing the trade-off. Keep extensions optional where new behavior would break existing scripts. Document every default or public change in closure.

Acceptance requires focused reproduction tests and offline mode smoke checks, workflow §5 gates, structural ratchet and §6 self-check. Distinguish live model evidence from offline fixtures. Never count an unavailable model as a successful run.
