# core/mcp/

> P2 | Parent: ../AGENT.md

Member List
mcp-connection.ts: McpConnection, host-owned Streamable HTTP accounts, discovery, mixed tool results, grant invalidation and best-effort remote session termination
connection-oauth.ts: ConnectionOAuth, McpCredentialStore, McpOAuthOptions, scoped OAuth persistence, callbacks, refresh and interactive scope challenges
mcp-config.ts: MCPConfig, loadMCPConfig(), saveMCPConfig(), listEnabledMCPServers(); preset reconciliation writes only to the resolved config path
figma-auth.ts: registerFigmaMcpOAuthProvider(), Figma OAuth integration for MCP servers, handles OAuth flow and credential storage
mcp-types.ts: MCPServerConfig, MCPTool, MCPToolResult shared contracts for MCP client/config/adapter boundaries
mcp-client.ts: MCPClient class, file-configured stdio, HTTP and SDK-backed SSE, cancellation and capability-gated task recovery
operations.ts: Operation, Progress, progress routing, streamed HTTP decoding, task polling, cancellation and result conversion
mcp-guidance.ts: APIKeyGuidance interface, getAPIKeyGuidance(), formatGuidanceMessage(), getMissingKeyServers(), requiresAPIKey(), API key guidance for MCP servers
mcp-server-hints.ts: MCP_SERVER_HINTS, getMcpServerScenarios(), getMcpServerHint(), per-server scenario vocabulary for guidance text consumed by mcp-adapter
mcp-schema-inference.ts: SCENARIO_RULES, inferScenariosFromSchema(), renderSchemaInferences(), inputSchema.properties field-name → scenario phrase inference, complements server-level hints at tool grain
mcp-capabilities-hint.ts: buildMcpCapabilitiesHint(), MCP_CAPABILITIES_CUSTOM_TYPE, renders one-shot MCP capability summary persisted as a CustomMessage by agent-session.warmupMcpTools
mcp-adapter.ts: createMCPTool(), loadMCPTools(), getMCPToolDisplayName(), toSafeToolName(), converts MCP tool schema to ToolDefinition; emits scenario-aware guidance/description via mcp-server-hints
index.ts: MCP module barrel exports, re-exports MCPClient, MCP contracts, createMCPTool, loadMCPTools, guidance utilities
mcp-manager.ts: MCPManager, bounded service startup, per-server readiness, local reconnect, lazy discovery and task recovery
task-journal.ts: McpTaskJournal, scoped task references, active checks and explicit result recovery under the same credentials and tool policy

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
