# Host-owned SDK connections

Status: design accepted. Public API, dependency and runtime review under workflow §3.

An embedded host must be able to authorize a remote MCP account before creating a session, grant selected tools to multiple sessions, and cut off existing grants without restarting the process. No CLI, configuration file, server process, or UI is required.

Under §2b(3), `core/mcp` owns the shared connection and OAuth adapter. Use the maintained MCP TypeScript v1 client for Streamable HTTP, negotiation, discovery, PKCE, registration and refresh rather than growing the legacy transport. Load it only on explicit use. Export via the existing runtime subpath; no new protocol package, root exports, mode, extension defaults or model calls. The dependency increases install size. Only explicitly granted schemas consume context.

Use the existing `customTools` and tool policies, not a second invocation or approval engine. Keep file-configured MCP opt-in and thread the SDK's storage through it. See [C01](findings/C01-ownership.md) and [C02](findings/C02-authorization.md).

Acceptance: public package smoke; two concurrent accounts and independent sessions, restricted tools, failed setup, cancellation and stale grants, OAuth callback, refresh and logout against local protocol fixtures; verify repository gates and package artifacts. No live account operations without consent.
