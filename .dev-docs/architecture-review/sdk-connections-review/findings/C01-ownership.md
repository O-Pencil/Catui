# C01 — session lifetime is not account lifetime

The legacy SDK rebuilds MCP clients on reload. A host may have multiple users and sessions. Bind each remote client to one immutable connection identity and endpoint, not a process-global registry. Grant exact discovered names with a generation check at execution. Closing a connection invalidates grants even across reconnect; disposing a session must not close a shared connection. Approval remains a host policy through the existing tool path.
