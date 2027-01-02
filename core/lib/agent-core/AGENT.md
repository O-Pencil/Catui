# core/lib/agent-core/

> P2 | Parent: ../AGENT.md

Queue contract: agent.ts clearFollowUpQueue optionally removes only messages matching its predicate; omitted predicates retain full-clear compatibility.

Member List
agent.ts: Agent class, AgentOptions, AgentLoopPolicyOptions, main agent with message loop, coordinates execution, resumes durable approval checkpoints with paired tool results, stores last run result including transition history, runtime-settable loop policy plumbing; prepareContext commits working state at provider boundaries
agent-loop.ts: agentLoop and agentLoopContinue, agent state machine, provider context preparation and conversion, request/result telemetry, semantic transition traces, failed-turn recovery and tombstones, ordered tool scheduling, approval and steering boundaries, aggregate tool budget
agent-loop-continuations.ts: computeRecoveryMaxTokens, createOutputTokenRecoveryMessage, createTokenBudgetContinuation, shared output continuation policy for agent loops
agent-loop-stream-events.ts: waitForAbortableOperation, waitForAssistantStream and waitForAssistantStreamEvent handle cancellation including synchronous abort during operation startup
agent-loop-tool-execution.ts: beginToolUse, executeToolUse, skipToolCall and extractPermissionDenials, private validation, policy, permission, execution, event and per-call result handling
agent-loop-tool-results.ts: enforceToolResultBatchSize, createInterruptedToolResults, and createSkippedToolCallLimitResults, shared aggregate tool-result budget and skipped/interrupted tool-call completion policy for agent loops
agent-loop-tool-summaries.ts: PendingToolUseSummary, flushReadyToolUseSummaries, startToolUseSummary, shared non-blocking tool summary policy for agent loops
agent-run-result.ts: resolveAgentRunLoopFramework(), buildAgentRunPolicy(), shared agent_result framework/policy telemetry helpers
structured-adaptive-agent-loop.ts: structuredAdaptiveAgentLoop and structuredAdaptiveAgentLoopContinue, compatibility wrappers delegating to the unified standard loop; weak-model-compatible is an alias.
structured-adaptive-tool-orchestration.ts: runStructuredAdaptiveTools and runStructuredAdaptiveToolUse compatibility entry points, shared alias resolution, batch partitioning and worker pool, approval extraction
structured-adaptive-streaming-tool-executor.ts: StructuredAdaptiveStreamingToolExecutor, compatibility scheduler for early streamed tool calls with ordered results, cancellation and deferred approvals
tool-policy.ts: ToolPolicyPipeline, deterministic fail-closed pre-execution policy evaluation with typed allow/deny/pause decisions and input transforms
loop-progress.ts: LoopProgressTracker, bounded canonical tool-evidence fingerprinting and livelock detection primitive
run-checkpoint.ts: AgentRunCheckpoint with session/conversation boundary, CheckpointStore, resolveRunCheckpoint, and InMemoryCheckpointStore versioned at-most-once pause/resume primitives
run-trace-context.ts: shared run/turn/model/tool/checkpoint/transition trace instrumentation used by both loop implementations
run-trace-recorder.ts: RunTraceRecorder, bounded serialized sink delivery, redaction, required/best-effort failure policy, and latched overflow failures
index.ts: agent-core barrel exports, entry point for package, exports Agent, agentLoop, proxy utilities, types
proxy.ts: ProxyStreamOptions and streamProxy, proxy stream for apps routing LLM calls through server, manages auth isolation
types.ts: AgentLoopConfig, AgentRunResult transition history, AgentRunPolicy, CustomAgentMessages, AgentState, AgentToolResult, AgentTool, loop limits/budgets, agent-related type definitions, foundational for all modules; optional synchronous prepareContext contract for persisted context transitions
vitest.config.ts: Vitest configuration for agent-core package tests

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
