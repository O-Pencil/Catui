# extensions/builtin/

> P2 | Parent: ../AGENT.md

Member List
Task center: goal/index.ts, plan/index.ts and loop/index.ts supply local task rows and owner-specific actions through SessionSupervision.
task/index.ts: Task tools, active catalog search and /tasks registration
task/task-center.ts: Local task hierarchy, priority, usage, message receipts, log tails and fresh owner dispatch
task/task-tools/task-create-tool.ts: Create a local task for the current list
task/task-tools/task-get-tool.ts: Fetch a local task with dependency details
task/task-tools/task-list-tool.ts: Summarize tasks and unresolved dependencies
task/task-tools/task-lookup.ts: Common local task summary and fresh session-scoped shell then agent lookup
task/task-tools/task-output-tool.ts: Read local task output or poll a session-owned child or shell with cancellation
task/task-tools/task-stop-tool.ts: Stop local tasks, children and shells through their owning session
task/task-tools/task-update-tool.ts: Apply requested field and dependency changes in order or delete a task
task/task-types.ts: Task schema, states, task list ID and path normalization
task/task-store.ts: Session task files, watchers and fallback handling
task/task-tools/tool-search-tool.ts: Eligible tool search and next-request selection results
Supervision: goal/index.ts, grub/index.ts and plan/index.ts declare live owner snapshots and remote command eligibility through the host API; original handlers own effects. goal/goal-command.ts supports delegated edits/replacement, ask-user-question/ask-user-question-tool.ts routes explicit questions, and plan/exit-plan-mode-tool.ts limits delegated approval to standard execution with stale-content rejection.
typesafe/index.ts: typesafeExtension, DECISION_GUIDANCE — default passive decision/tool/evaluation guidance and TypeSafe skill discovery; see typesafe/AGENT.md.
grub/grub-dispatch.ts: GrubDispatch, exclusive continuation lease, deferred idle dispatch, exact prompt ownership, cancellation and run attribution
context-management/index.ts: Default /context breakdown, session_history/working_notes/new_context tools and transient context-budget hints; see context-management/AGENT.md
context-management/history.ts: Bounded branch-scoped history retrieval and visible text projection
context-management/notes.ts: Versioned branch-local working note replay and bounded writes
diagnostics/index.ts: Diagnostics extension entry, subscribes to diagnostic:event, buffers session-local diagnostic records, prompts only after threshold at agent_end, registers /report-issue
goal/index.ts: Goal extension entry, per-thread GoalController, /goal command and goal subcommand autocomplete, get_goal/create_goal/update_goal tools, turn/account lifecycle hooks, idle-continuation prompt dispatch, GOAL_MESSAGE_TYPE renderer, session_start/shutdown hooks, persistent per-thread status footer indicator
goal/goal-types.ts: ThreadGoalStatus enum (active/paused/blocked/usage_limited/budget_limited/complete), ThreadGoal record, GoalSetMode, GoalAccountingMode, GoalTurnAccounting, GoalControllerState, validation constants
goal/goal-store.ts: GoalStore JSON-file persistence layer; get/replace/insert/update/delete/account_usage primitives, atomic temp-file rename, status-filtered accounting modes, budget-limit auto-downgrade
goal/goal-format.ts: formatGoalElapsedSeconds, formatTokens, goalStatusLabel, goalUsageSummary, goalSummaryLines, goalStatusIndicator, shouldConfirmBeforeReplacing, editedGoalStatus, validateObjective, validateBudget
goal/goal-prompts.ts: buildContinuationPrompt, buildBudgetLimitPrompt, buildObjectiveUpdatedPrompt - three steering templates mirroring codex-rs prompts/templates/goals/*
goal/goal-controller.ts: GoalController serializes goal changes, owns continuation leases and counter resets, records eligible turns, dispatches idle follow-ups and steers at the budget limit
goal/goal-tools.ts: get_goal/create_goal/update_goal LLM tool factories, TypeBox parameter schemas, host singleton for controller lookup, renderGoalResponse formatter
goal/goal-parser.ts: parseGoalCommand, buildGoalHelp, getGoalArgumentCompletions for /goal subcommand autocomplete
goal/goal-command.ts: runGoalCommand handler for /goal show/clear/edit/pause/resume/set with ConfirmIfExists dialog, multi-line summary renderer
goal/README.md: Goal extension documentation - usage, LLM tools, lifecycle, persistence, status indicator, file-by-file architecture
diagnostics/types.ts: Diagnostic event/report type contract and diagnostic:event channel name
diagnostics/diagnostic-buffer.ts: DiagnosticBuffer, event coercion, fingerprint dedupe, prompt gating
diagnostics/reporter.ts: User-approved InsForge catui_issue_events reporter, configured via CATUI_ISSUE_* env vars
diagnostics/redaction.ts: Diagnostic message normalization and secret/path redaction helpers
browser/index.ts: Browser Harness extension entry, registers browser/browser_admin tools, /browser command, Browser Harness resource discovery, project-local browser workspace seeding; opt-in since P6/EV03 despite physical source staying under builtin pending Q2 physical/package decision
browser/browser.md: Browser Harness day-to-day skill instructions for Catui tool use and workspace contribution
browser/install.md: Browser Harness setup and troubleshooting instructions, exposed as a skill resource
browser/src/browser_harness/: Vendored Browser Harness Python package, CDP daemon, IPC bridge, admin commands, and helper functions
browser/interaction-skills/: Reusable Browser Harness mechanics guides for browser interactions
browser/agent-workspace/: Seed workspace copied to .catui/browser-workspace for editable helpers and domain skills
catail/index.ts: Passive CATAIL extension entry, discovers the research-to-publication Skill and injects a bounded activation reminder for explicit use or Athena scientific intent
catail/SKILL.md: CATAIL activation, method composition, lifecycle, publication, language, safety, and routing contract
catail/references/foundations/: Scientific method catalog, epistemic and language discipline, lifecycle, decision gates, and task routing
catail/references/: Progressively loaded frame/search/claim/position/design/experiment/analyze/iterate/visualize/write/review/venue/submission/rebuttal/audit playbooks and artifact contracts
catail/templates/: Research charter, position and venue decisions, source/hypothesis/claim/analysis/iteration/evidence registers, study/run contracts, submission readiness, and review-response shape references
catail/scripts/audit.mjs: Dependency-free read-only structural audit for CATAIL research artifacts
catail/README.md: User-facing CATAIL overview and example invocations
catail/THIRD_PARTY_NOTICE.md: CATPAW and K-Dense Scientific Agent Skills attribution and adaptation boundary
discipline/index.ts: Engineering discipline extension entry, registers skill tool, default workflow skills, and lightweight before_agent_start bootstrap prompt
discipline/skills/: Built-in engineering workflow skills for brainstorming, debugging, TDD, verification, planning, code review, worktrees, and branch finishing
idle-think/index.ts: IdleThink extension entry, session lifecycle registration, activity tracking, and persistent insight prompt injection
idle-think/idle-think-runtime.ts: IdleThink runtime boundary - state, budget reset, interval ownership, abort cleanup, exploration orchestration, insight persistence, and diagnostic reporting
idle-think/thinker.ts: IdleThink read-only SubAgent exploration runner, project context collection, network capability detection, and exploration prompt construction
idle-think/insights.ts: IdleThink nanomem-backed project-scoped insight storage and system prompt injection
idle-think/curiosity.ts: IdleThink curiosity queue persistence, topic selection, dedupe, and explored-topic pruning
link-world/index.ts: Internet access integration entry, registers link_world_admin/link_world_exec/web_search/web_fetch tools, /link-world status/doctor/version/install commands, and bundled internet-search resources
link-world/link-world-agent.md: Agent-facing skill that tells models to prefer web_search/web_fetch and link_world_admin/link_world_exec over bash for internet tasks
link-world/network-routing.md: Routing skill that tells models when to use web_search/web_fetch/link-world versus browser automation
link-world/agent-workspace/: Seed workspace copied to .catui/link-world-workspace for project-local domain skills and notes
mcp/index.ts: MCP protocol integration extension, MCP guidance resources
next-step/index.ts: Default-on Codex-style "suggest next steps" rule injected into agent systemPrompt via before_agent_start; settings.nextStep.enabled guard (default true); NEXT_STEP_RULE export for testing
presence/index.ts: AI-driven opening + idle presence lines, git/cwd snapshot, systemPrompt injection of recent presence lines, timers/debounce/idle in-flight lock, settings.presence.enabled guard, PRESENCE_MESSAGE_TYPE renderer
presence/presence-memory.ts: Presence memory boundary - NanoMem directory/project discovery, memory-derived locale detection, randomized preference/lesson highlight selection for greeting prompts
plan/index.ts: Plan Mode extension entry, /plan /plan:validate /plan:approve commands, EnterPlanMode/ExitPlanMode tools, permission gating, TUI status/widget, workflow prompt injection
plan/types.ts: Plan mode state and persisted payload, configuration, permissions and teammate approval contracts
plan/plan-file-manager.ts: Plan paths, slug generation, settings-aware plans directory, session state hydration/serialization and atomic writes
plan/clear-context-state.ts: One-shot approved plan handoff from ExitPlanMode to the next turn
plan/plan-permissions.ts: Plan mode tool permission gating, exact plan-file write checks, read-only bash allowlist, agent/tool blocking policy
plan/plan-workflow-prompt.ts: Plan mode full/sparse workflow prompt, reentry prompt, exit prompt, EnterPlanMode/ExitPlanMode tool result text
plan/enter-plan-mode-tool.ts: EnterPlanMode tool for model-initiated plan mode entry and UI state activation
plan/exit-plan-mode-tool.ts: ExitPlanMode tool for user-approved plan mode exit, validation, teammate approval, UI cleanup
plan/plan-validation.ts: Plan structure validation for Context, Approach, Files/Changes, and Verification sections
plan/teammate-approval.ts: Teammate plan approval mailbox integration and approval/waiting message formatting
subagent/index.ts: /subagent run, stop, status, report, merge and per-file apply commands, report delivery, task owner actions and local /changes, /diff, /checkpoint, /undo, /review
subagent/change-history.ts: ChangeHistory pins edit/write snapshots and session logs to canonical path, device and inode, records shell and MCP limits, lists unattributed Git changes and supports named markers and checked undo
subagent/subagent-parser.ts: parseSubAgentCommand and buildSubAgentHelp cover slash commands, merge and exact relative path selection
subagent/subagent-runner.ts: Session-scoped research and isolated implementation with restricted worker tools, three-way merge previews, checked recovery, selected file apply and retained workspaces
subagent/pending-work.ts: PendingWork scopes private Git preview evidence to one checkout and session, checks receipt revisions and serializes local resume and apply
subagent/subagent-types.ts: SubAgentPhase, SubAgentWorkerInfo, SubAgentRunState and SubAgentRunReport track pending, applied and detached workspaces
interview/index.ts: Requirement clarification extension entry, /interview and /grill-me commands, interview tool registration, custom message renderers, lightweight before_agent_start hook
interview/interview-runtime.ts: Interview probe/runtime boundary - synchronous prompt heuristics, workspace context collection, LLM probe coercion, UI follow-up loop, refined intent injection text
recap/AGENT.md: Free and Smart recap, shared text extraction and message rendering
security-audit/interface.ts: Security audit interface, SecurityCheckResult/AuditEvent/SecurityEngine
security-audit/index.ts: Security extension entry, tool_call checks, audit logging and blocking decisions
security-audit/engine/logger.ts: Security event logging, JSON file audit trail
security-audit/engine/detector.ts: Vulnerability detection, pattern matching for dangerous commands
grub/index.ts: Grub extension entry, /grub and /verify controls, separate ordinary and autonomous checks, local manual confirmation and rendering
grub/grub-controller.ts: GrubController drives bounded iterations, stores the checklist baseline and gates completion on fresh verification
grub/verification/AGENT.md: Ordinary output conditions and test discovery, whole-checklist and focused verification, reusable specs and standalone Node execution
grub/grub-decision.ts: Grub assistant protocol parser, extracts validated loop-state decisions from assistant text
grub/grub-parser.ts: Grub and ordinary verification parsing, completions and help
grub/grub-prompts.ts: Grub prompt construction boundary, initializer/coding system prompts and per-task dispatch prompts
grub/grub-harness.ts: Grub harness artifact boundary, .grub/<id>/ feature-list/progress-log/init.sh creation and optional verifier installation
grub/grub-format.ts: Grub human-readable summaries and JSON status with repair compatibility
grub/grub-turn.ts: Grub turn-end coordinator, parsing assistant output, checklist gates, retry/terminal update events
grub/grub-i18n.ts: Grub localization helper, English/Chinese prompts and TUI strings
grub/grub-feature-list.ts: feature-list.json IO, initializer skeleton, legacy checklist migration, passes/evidence-only diff validation
grub/grub-persistence.ts: Cross-session .grub/<id>/state.json persistence, legacy repair migration, active task discovery, stale harness pruning
grub/grub-types.ts: Grub types, GrubStatus/GrubDecisionStatus/GrubDecision/GrubTaskState/GrubTaskSnapshot/FeatureList/PersistedGrubState
grub/README.md: Grub extension documentation - autonomous "keep digging until done" runner without default git commits
loop/index.ts: /loop registration, message renderer, local approval and revocation, legacy migration and scheduler lifecycle
loop/loop-skill.ts: Usage text and model-facing scheduling instructions
loop/README.md: Loop extension usage
loop/cron/index.ts: Scheduler and storage exports
loop/cron/cron-scheduler.ts: Session and durable task checks with cancellable prechecks, file polling and lock ownership
loop/cron/cron-tasks.ts: Session storage, serialized durable mutations, grouped occurrence stamps, jitter and missed schedules
loop/cron/cron-tasks-lock.ts: Acquire, verify, recover and release the scheduler lock
loop/cron/approved-check.ts: Bind approved runs to durable tasks and validate grants and snapshots before suppression
loop/cron/check-runtime.ts: Shared feed guards, version and digest rules, decision parsing and worker lifecycle
loop/cron/quickjs-child.mjs: Node child hosting one isolated QuickJS runtime per input
loop/cron/cron-parser.ts: Cron expressions, next run and human-readable intervals
loop/cron-tools/index.ts: Cron tool exports
loop/cron-tools/prompt.ts: Tool names, feature switches and descriptions
loop/cron-tools/cron-create-tool.ts: Validate and add a scheduled prompt
loop/cron-tools/cron-delete-tool.ts: Remove a scheduled prompt
loop/cron-tools/cron-list-tool.ts: List scheduled prompts
sal/index.ts: SAL extension entry, enabled by default, registers flags, /sal:* commands, lifecycle hooks including agent_result, terrain snapshot refresh, eval event emission, and stale-run cleanup scheduling; delegates config, context, runtime contracts, and tool_trace analytics to focused SAL modules
sal/sal-config.ts: SAL build metadata, eval environment constants, credential loading, truthy parsing, stale-cleanup/A-B flag resolution, experiment id normalization, and sidecar directory resolution
sal/sal-context.ts: SAL anchor system-prompt injection formatting plus A/B sidecar turn-record persistence
sal/sal-runtime.ts: SAL shared BuildMeta/TurnState/SalRuntime contracts used across config, context, trace, and entry modules, including per-turn loop outcome state
sal/sal-trace.ts: SAL tool path extraction, task intent inference, and bounded tool_trace payload construction with loop outcome summary
sal/terrain.ts: TerrainSnapshot/TerrainNode/TerrainEdge model, buildTerrainIndex(), checkDipCoverage(), isSnapshotStale(), moduleIdForPath(), parses P2 AGENT.md and P3 file headers
sal/anchors.ts: StructuralAnchor/AnchorResolution model, locateTask(), locateAction(), evidence-driven scoring with tunable SalWeights, CJK bigram tokenization
sal/weights.ts: SalWeights interface, SAL_DEFAULT_WEIGHTS, loadSalWeights() reads sal-config.json from workspace or .memory-experiments/sal/
sal/eval/index.ts: createEvalSink() factory + barrel re-exports; adapter selection via options.adapter or endpoint scheme inference (http(s)→insforge, file://|/|./|../→jsonl, missing→noop); ONLY entry point SAL imports from
sal/eval/types.ts: EvalSink interface, EvalEventEnvelope/EvalEventType (run_start/run_end/turn_anchor), EvalAdapterId ("insforge"|"jsonl"|"noop"), CreateEvalSinkOptions with optional onDiagnostic callback, createEvalEvent factory; zero-dependency type surface
sal/eval/noop-sink.ts: noopSink — silent EvalSink used when eval disabled or no adapter configured
sal/eval/insforge-sink.ts: InsForgeEvalSink — PostgREST adapter, routes run_start→eval_runs INSERT (merge-duplicates) with legacy-schema fallback, writes turn_anchor/tool_trace/memory_recalls/run_end only after parent run confirmation, tool_trace→eval_tool_traces with PGRST204 fallback, memory_recalls→eval_memory_recalls batch INSERT, run_end→eval_runs PATCH; allowSelfSigned TLS option logs only in development runtime, batching with default 2000ms interval
sal/eval/jsonl-sink.ts: JsonlEvalSink — append-only filesystem adapter, one JSON object per line, accepts file:// URLs or plain paths, auto-creates parent dir, batched writes
sal/README.md: SAL extension usage, sidecar output layout, weights override, pluggability contract
team/index.ts: AgentTeam extension entry, task center and /team <task>, /team:legacy/:spawn/:preset/:send/:status/:progress/:psyche/:dashboard/:task/:mail/:allow-path/:stop/:terminate/:approve/:mode command registration and dispatch
team/team-ui.ts: AgentTeam message renderer, pending permission rows, list/status/task formatting, dashboard visibility/timer ownership, realtime observer, speaker-stream emission helpers
team/team-types.ts: TeammateRole/TeammateMode/TeammateStatus/TeamTask/HarnessState/PsycheWeights/TeamUtterance/Handoff/LeaderPlan/AgentLiveView/TeammateIdentity/PersistedTeammate/TeamSpawnSpec/TeamSendResult types
team/team-state-store.ts: TeamStateStore, teamProject and workspaceIdentity scope teammates to <agentDir>/teams/projects/<checkout-id>/. listLegacyTeammates supplies identity-only local review for /team:legacy.
team/team-parser.ts: Team command parser and completions, preserving root aliases and colon subcommands
team/team-runtime.ts: TeamRuntime owns checkout membership, profile-bound and cancellable sends, durable tasks, transcripts, mail and permissions
team/team-runtime-helpers.ts: Teammate prompts, model role routing, harness turns, live events, tool selection, path guards, labels and text helpers
team/team-orchestrator.ts: Leader plans, dependency validation, bounded harness cycles, @mention handoffs and completion checks
team/workflow-template.ts: Local /workflow template validation, preview, budgeted dispatch and cancellation via the existing team runtime
team/team-task-store.ts: TeamTaskStore class - durable shared task list in <storageDir>/tasks.json
team/team-harness.ts: Assignment-specific progress, phase instructions, checkpoints, feature validation and code-bound test receipts
team/team-presets.ts: Preset definitions and executor - solo/duo/squad spawning, model-assisted auto team selection, heuristic fallback
team/team-dashboard.ts: Text dashboard/status rendering - teammate workbench cards, current task, last utterance, progress bars, footer summary
team/team-psyche.ts: Psyche prompt layer - role/phase weighted Id/Ego/Superego prompt construction
team/team-permissions.ts: PermissionStore - pending permission request queue, approve/deny, path allowlists
team/team-mailbox.ts: TeamMailbox - typed JSONL-backed append-only message log for leader↔teammate and teammate↔teammate
team/team-transcript.ts: TeamTranscriptWriter - per-teammate JSONL transcripts
team/TESTING.md: Manual & smoke-test guide for Phase B AgentTeam

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
