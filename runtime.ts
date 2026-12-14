/**
 * [WHO]: Public runtime subpath exports for advanced AgentSession embedding
 * [FROM]: Re-exports selected runtime/message and MCP connection modules
 * [TO]: Consumed by advanced SDK users importing catui-agent/runtime
 * [HERE]: runtime.ts - package subpath entry for runtime APIs
 */

export {
  AgentSession,
  type AgentSessionConfig,
  type AgentSessionEvent,
  type AgentSessionEventListener,
  type ModelCycleResult,
  type ParsedSkillBlock,
  parseSkillBlock,
  type PromptOptions,
  type SessionStats,
} from "./core/runtime/agent-session.js";
export { createEventBus, type EventBus, type EventBusController } from "./core/runtime/event-bus.js";
export { convertToLlm } from "./core/messages.js";
export { McpConnection, type McpConnectionOptions, type McpConnectionStatus } from "./core/mcp/mcp-connection.js";
export type { McpCredentialStore, McpOAuthOptions } from "./core/mcp/connection-oauth.js";
export { JsonlRunTraceSink, readRunTraceJsonl, type RunTraceJsonlLimits } from "./core/runtime/run-trace-jsonl.js";
