# Agent continuity review

Design reviewed before implementation against 3ef0416. Preserve the user's files, limits and task identity through every handoff, including restarts. CLI, TUI, runtime, extension, workspace and memory boundaries trigger §3. The baseline follows the previous [agent CLI review](../agent-cli-review/README.md) and the layer and type placement rules of the feature workflow.

1. [Safety](findings/CT01-safety.md) covers session integrity, literal paths, delivery and permissions.
2. [Responsiveness](findings/CT02-speed.md) covers editor, MCP startup and prompt evidence.
3. [Supervision](findings/CT03-tasks.md) covers live and interrupted work, session navigation and phone clients.
4. [User controls](findings/CT04-controls.md) covers memory, model roles, approvals and local workflow templates.

Decision: keep existing owners. CLI parses and prepares options. Core primitives support multiple clients. The TUI library owns layout. Modes adapt input, presentation and transport. Built-in extensions own user commands, and the independently packaged memory engine owns its storage rules. Keep additive types with producers, with no new host imports from published libraries. Do not add a default extension, background model request, automatic external action, arbitrary workflow code, or global trust.

Acceptance requires offline fixtures including error cases for each finding, local performance measurement, structural and type gates, package and build tests, UX smoke and public surface review. Record outcomes and reopening conditions in [closure](closure.md).
