# core/runtime/

> P2 | Parent: ../AGENT.md

Queue contract: agent-session.ts shares expansion and user-message construction across prompts and both queues. Direct queue calls reject extension commands. Streaming prompts handle commands and input hooks first. Cancellation predicates preserve unrelated engine messages and the UI mirror.
Startup contract: interactive persona binding defers MCP initialization to the single background warmup. Ordinary reloads refresh MCP tools.

MCP contract: sdk.ts injects AuthStorage, tool filters and the agent directory into file-configured MCP, reloading credentials before discovery. AgentSession discards stale discoveries and replaces only the reconnecting server's tools. It disposes configured servers, never host-owned McpConnection objects passed through customTools.

Member List
session-policy.ts: SessionLimits, restoreLimits, guardSessionLimits, resumeArguments — profile-local execution restrictions on CLI resume and session transitions
model-routing.ts: resolveRoleModel — explicit agent profile routes used by SDK and extension bindings
SDK and session wiring: explicit profiles constrain reload, approvals, direct shell and trace persistence. session-queries.ts optionally attributes context usage to tools, project, extension additions and history.
tool-exposure.ts: ToolExposure, per-request projection of authorized schemas, alias deduplication and search-result activation
tool-permission.ts: ToolAccess and ToolPermission, explicit profile ceilings for trusted tools, workspace paths and UI approval. Scopes explicit file rules by operation and workspace
local-model-budget.ts: createLocalModelStream(), bounded session-local deployment refresh before schema projection and server-tokenized fixed-prompt checks for custom OpenAI FreeToken endpoints; replaces setup fallbacks but respects explicit limits, preserves instructions and tools
context-window-controller.ts: ContextWindowController, queued same-session handoffs, safe persisted checkpoints before model requests; retains tool batches and rejects unsafe or ineffective window changes
event-bus.ts: EventBus interface, EventBusController, createEventBus(), typed event emission system for extension hooks, key methods: emit(), on() returns unsubscribe function
event-bridge.ts: ExtensionEventBridge, ExtensionEventBridgeDeps, owns AgentEvent-to-extension-event mapping and extension turn indexing; SessionEventHandler owns journaling and recovery ordering, and AgentSession keeps public subscribe.
sdk.ts: createAgentSession(options) factory, creates all services with dependency injection, wires up extensions, applies loop framework/policy overrides, consumed by all run modes (interactive/print/rpc); binds committed context preparation separately from transient extension transforms followed by ordered TurnTailSource contributions; clones session model and validates local deployment budgets before streaming
agent-session.ts: AgentSession class, central session lifecycle manager, wraps Agent from agent-core, captures and persists the latest semantic Run Trace, coordinates compaction decisions via SessionCompactionCoordinator, in-loop recovery and recoverable error-tail pruning (session-recovery.ts), forwards agent_result telemetry to extensions, exposes runtime loop policy updates, emits events, handles model switching, all modes delegate to this class; journals message_end before async hooks and delegates handoffs to ContextWindowController
session-settings-accessors.ts: SessionSettingsAccessors() mixin — pure-delegation settings getter/setter surface for AgentSession (display/model/image/behavior settings), extracted from agent-session.ts (AS01); consumed by the AgentSession composition
turn-context.ts: Generic per-turn hint bus on globalThis, TURN_CONTEXT_GLOBAL_KEY, TurnContext interface (currently structuralAnchor), setTurnContext/getTurnContext/resetTurnContext; producer-side API for SAL→mem-core decoupling (mem-core has read-only mirror at packages/mem-core/src/turn-context.ts using same global key)
catui-agent.ts: CatuiAgent helper class wrapping Agent core
retry-coordinator.ts: Retry coordination for transient failures
bash-runner.ts: BashRunner class — bash execution + pending-message queue extracted from AgentSession (P4.1); deps injected as closures (getCwd/getShellCommandPrefix/appendToAgent/appendToSession/isStreaming), no Agent/SessionManager import
session-context.ts: ModelControllerContext, CompactionControllerContext, SessionCompactionCoordinatorContext, SessionTreeControllerContext, SessionLifecycleControllerContext, ModelSelectPayload, ScopedModel; narrow capability seam for runtime controllers and coordinators
model-controller.ts: ModelController, CycleModelError, ModelCycleResult, owns model set/cycle/restore and thinking-level mutations formerly embedded in AgentSession
compaction-controller.ts: CompactionController — owns manual + auto compaction flows and their abort slots (AS04); reads session via narrow CompactionControllerContext (lifecycle disconnect/reconnect/abort as capabilities); AgentSession remains the facade and loop continuation host
session-tree-controller.ts: SessionTreeController — owns navigateTree() + branch summarization + the branch-summary abort slot (AS10); reads session via narrow SessionTreeControllerContext; after this slice AgentSession holds no abort slots
session-lifecycle-controller.ts: SessionLifecycleController — owns new/switch/fork, resume preflight and reattachment after failed changes via SessionLifecycleControllerContext
tool-runtime-controller.ts: ToolRuntimeController, ToolRuntimeBuildOptions, ToolRuntimeBuildResult, owns runtime tool source merge, extension-tool context adaptation, active tool resolution, and ToolOrchestrator registry updates; lifecycle interception is composed by sdk.ts policies
prompt-assembly.ts: buildRuntimeSystemPrompt(), getActiveBaseToolNames(), owns runtime prompt resource assembly and base-tool filtering; NanoSoul is suspended. Forwards prompt provenance
default-tools.ts: createDefaultRuntimeTools(), DefaultRuntimeToolsOptions, settings-aware image and write boundary checks, shell task owner, optional Bash approval and system shell selection for explicit permission profiles
task-supervision.ts: bindTaskSupervision projects owned child and shell handles, output and controls into the session's local task registry
extension-core-bindings.ts: bindExtensionCore(), adapts AgentSession host capabilities into ExtensionRunner action/context APIs, including lazy deterministic replay and isolated Harness Eval; forwards optional requestContextWindow capability. Resolves per-role models for delegated completions
slash-command-catalog.ts: buildSessionSlashCommands(), buildExtensionSlashCommands(), shared slash command catalog assembly for runtime and extension views
export-bridge.ts: exportSessionHtml(), getLastAssistantText(), owns HTML export wiring and last assistant text extraction; Theme remains injected through AgentSessionConfig
plan-mode-permissions.ts: createPlanModeCanUseTool(), composePlanModeCanUseTool(), SDK-level plan mode tool permission enforcement; explicit planFilePath enables strict single-file writes while omitted paths preserve the legacy markdown profile; consumed by sdk.ts when permissionMode === 'plan'; allows session-local continuity and local_model_read_result without workspace write access
checkpoint-store.ts: FileCheckpointStore, path-confined atomic JSON persistence with cross-process at-most-once checkpoint consumption
run-trace-jsonl.ts: JsonlRunTraceSink, persistWorkspaceRunTrace(), readRunTraceJsonl(), and redactWorkspaceRunTraceEvent(), symlink-confined owner-only bounded/retained JSONL persistence with defense-in-depth redaction and process-safe serialized workspace `.catui/traces/latest.jsonl` export
thinking-levels.ts: pure thinking-level logic extracted from AgentSession (P4.2) — THINKING_LEVELS(_WITH_XHIGH), modelSupportsThinking/Xhigh, availableThinkingLevels, clampThinkingLevel, nextThinkingLevel; no session state, reusable by rpc/print
model-cycle.ts: pure model-cycle decisions extracted from AgentSession (P4.2) — pickThinkingLevelOnModelChange, nextCyclicIndex; side effects are owned by model-controller.ts
session-recovery.ts: ParsedSkillBlock, parseSkillBlock(), pruneRecoverableErrorTail() — pure skill-block parsing + recoverable error-tail pruning extracted from AgentSession (P6), no session state; re-exported by agent-session.ts for SDK compatibility
session-events.ts: AgentSessionEvent, AgentSessionEventListener, mapSubAgentEvent() — session event contract + SubAgentEvent mapping extracted from AgentSession (P6); re-exported by agent-session.ts
session-compaction-coordinator.ts: SessionCompactionCoordinator — pending-input and loop-driven compaction decisions (overflow/threshold) + in-loop model-error recovery extracted from AgentSession (AS04/P6); reads session via narrow SessionCompactionCoordinatorContext, delegates the flow to compaction-controller.ts

Additional members (runtime-skills-cleanup review):
session-event-handler.ts: SessionEventHandler, SessionEventContext — synchronous journaling/state commits, ordered background hooks, completion draining, cancellation and latched prompt failures; UI rendering remains immediate.
session-message-queue.ts: SessionMessageQueue — owns pending steering/follow-up display state, predicate cancellation, and next-turn custom context.
session-queries.ts: SessionStats, getSessionStats(), getContextUsage(), extractUserMessageText() — pure snapshot queries; facade preserves existing exports. Includes instruction sources and cost estimates.
session-run-trace.ts: SessionRunTrace — owns recorder lifetime, last snapshot and persistence path, with unconditional recorder detach.
extension-resources.ts: discoverExtensionResources() — owns extension resource discovery and source metadata for startup/reload.

NanoSoul is suspended: SDK and AgentSession no longer initialize, refresh, inject, or learn from Soul. Legacy public options/getters remain inert for compatibility; persona owns identity.

## Capability Ownership (runtime subsystem)

> The DIP fourth axis: **which concern is owned by which file, with what capability contract, and why**.
> Member List = WHAT/WHERE (structure). This table = WHO-OWNS-WHAT + WHY. The Owner column is
> verify-dip-checked (every owner is a real member above). The Why column carries stable review-card
> labels (e.g. `CW01`, `AS02`–`AS11`, `RC01`); the underlying review cards were internal process
> records and have been moved out of the repository, so the labels now point to git history
> rather than living documents. The generated `llm-wiki/` carries the symbol/dependency detail.
> Keep this table updated on any ownership move (same covenant as the member list).

| Concern | Owner | Capability contract | Why (review card) |
|---------|-------|---------------------|-------------------|
| model-requested working window transition | `context-window-controller.ts` | private named persistence/model capabilities; AgentSession facade and SDK prepareContext binding | CW01 |
| model set/cycle + thinking level | `model-controller.ts` | `ModelControllerContext` | AS02, AS03 |
| manual + auto compaction (+ abort slots) | `compaction-controller.ts` | `CompactionControllerContext` | AS04 |
| loop-driven compaction decisions (overflow/threshold) + in-loop model-error recovery | `session-compaction-coordinator.ts` | `SessionCompactionCoordinatorContext` | AS04 |
| session-tree navigation + branch summary | `session-tree-controller.ts` | `SessionTreeControllerContext` | AS10 |
| session new/switch/fork (identity change) | `session-lifecycle-controller.ts` | `SessionLifecycleControllerContext` | AS08, AS11 |
| tool runtime merge/adapt/active/registry | `tool-runtime-controller.ts` | `ToolRuntimeBuildOptions/Result` | AS05 |
| journaling and recovery ordering | `session-event-handler.ts` | `SessionEventContext` | RC01 |
| queue display and next-turn context | `session-message-queue.ts` | `SessionMessageQueue` | RC01 |
| trace recorder lifetime | `session-run-trace.ts` | `SessionRunTrace` | RC01 |
| pure usage/statistics queries | `session-queries.ts` | snapshot arguments | RC01 |
| extension resource discovery | `extension-resources.ts` | runner, cwd, extend callback | RC01 |
| extension event mapping + turn indexing | `event-bridge.ts` | `ExtensionEventBridgeDeps` | AS07 |
| bash execution + pending-message queue | `bash-runner.ts` | closure deps (`BashRunnerDeps`) | P4.1 |
| runtime prompt resource assembly | `prompt-assembly.ts` | function deps | P4 |
| HTML export + last assistant text | `export-bridge.ts` | function deps | P4 |
| retry coordination | `retry-coordinator.ts` | `RetryCoordinatorHost` | pre-existing |
| semantic run trace persistence | `run-trace-jsonl.ts` | `RunTraceSink` + validated JSONL reader/writer | versioned offline replay, benchmark transcript visibility, and audit boundary |
| pure thinking-level / model-cycle logic | `thinking-levels.ts`, `model-cycle.ts` | pure functions (no session state) | P4.2 |
| cancellation slot / listener registry (primitives) | `../platform/abort-slot.ts`, `../platform/listeners.ts` | reusable primitives | P4.2 |
| composition root: state, facade, loop continuation, teardown | `agent-session.ts` | — (owns adapters + orchestration) | AS06; reload AS09 deferred, teardown AS12 rejected |

**Reading order for a new maintainer**: this table → the owner file's P3 header (local contract) → the review card (why this boundary) → `llm-wiki/pages/*/symbols.md` (exported surface).

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent core/AGENT.md. The Capability Ownership table moves with the member list — any ownership change updates both.
