# Acceptance scope

Decision: expose `McpConnection` and its options, status, store and OAuth types only from `catui-agent/runtime`. `AgentSessionConfig` gains an optional cleanup callback for configured servers. No default grants, protocol changes, prompt changes or extra model calls. Configured SSE uses the SDK handshake rather than a second protocol implementation.

Local acceptance: all five workflow gates, structure, dist boundaries, `npm test`, SDK forwarding and loop-budget tests passed. A clean consumer installed the packed tarball, imported all nine entry points, compiled the connection example and passed seven offline connection cases. The scripted approval test ran in the source suite. The historical public-symbol baseline was absent, so the API review used the entry-point diff against main and generated declarations.

Defer live service authorization, provider-specific native APIs, UI and daemon ownership. Reopen if consumers need dynamic session re-granting or remote provider revocation.
