# SDK embedding

Design accepted under workflow §3. A strict external TypeScript consumer must be able to use the SDK, and the host must control session instructions and implicit delegation tools.

Under §2b(3) the SDK normalizes host options and AgentSession owns their lifetime across runtime rebuilds. The build owns the declaration graph and protocol owns its own package output under §2b(1). See [session inputs](findings/E01-session.md) and [package resolution](findings/E02-package.md).

Acceptance covers an isolated install of the packed SDK, a clean protocol pack, provider requests with custom resources, session restore, tool selection, reload, default delegation tools and repository gates.
