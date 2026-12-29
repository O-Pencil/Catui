# modes/interactive/

> P2 | Parent: ../AGENT.md

Member List
Cat theme presentation: startup dot-grid wordmark, framed CustomEditor, standalone assistant quote, selected-row background and estimated update bar live in this mode. Real Footer width rules and buddy sprites are preserved. Review: `.dev-docs/architecture-review/cat-theme-review/`.
components/startup-wordmark.ts: StartupWordmarkComponent, renderStartupWordmark — resizable Braille wordmark with rotated cat A and minimal version/model metadata
components/selected-row.ts: renderSelectedRows — full-width mode-selector highlight with a compact cursor
components/update-progress.ts: UpdateProgressComponent — timer-backed estimated install progress capped at 90%, success/failure completion and disposal
theme/catui.json: Preview-approved graphite/cream/green palette; default for dark terminals, selectable alongside existing built-in themes
interactive-mode.ts: TUI orchestration hub, wires the editor shell, selectors and command surfaces, presents resource listings and diagnostics, records input-ready and MCP startup checkpoints
controllers/foreground-session.ts: ForegroundSession transfers terminal ownership to a child CLI, retaining parent state and execution limits. Local editor-only /parallel [session-id] and /quit to return
controllers/image-pipeline-controller.ts: ImagePipelineController, ImagePipelineContext, Attachment — clipboard paste, attachment navigation, source labels and resized image metadata
controllers/self-update-controller.ts: SelfUpdateController, SelfUpdateContext — GitHub release tarball updates and reinstalls, shared startup and polling eligibility, progress disposal, retry and restart handling
controllers/release-channel.ts: LatestRelease, parseLatestRelease(), fetchLatestRelease(), RELEASES_PAGE_URL — GitHub Releases API lookup for the interactive updater (version, tarball URL, fallback download URL)
state/interactive-state.ts: InteractiveState, CompactionQueuedMessage — consolidated render/turn UI state and in-flight MCP progress by tool call; held by InteractiveMode as `this.state`, accessed via `this.state.*` (P5 state merge, UI02)
controllers/extension-ui/persistent-surface-registry.ts: PersistentSurfaceRegistry, PersistentSurfaceContext — extension keyed persistent surfaces (above/below widgets, custom footer, custom header, footer status); held as `this.surfaces`, wired into ExtensionUIContext setWidget/setFooter/setHeader/setStatus; P5 extension-ui host 1/4 (UI02, pure move)
controllers/extension-ui/prompt-host.ts: PromptHost, PromptHostContext — single-active-prompt slot for selector/confirm/input/editor dialogs; held as `this.promptHost`, wired into ExtensionUIContext select/confirm/input/editor + focus restore; also serves self-update and auth/provider-config prompts (option picker + input) through the same slot; P5 extension-ui host 2/4 (UI02, rewrite)
controllers/extension-ui/custom-overlay-host.ts: CustomOverlayHost, CustomOverlayContext — extension custom overlay/inline component host; pure move of `showExtensionCustom`, preserving saved text restore, overlay handle/onHandle, dynamic overlayOptions, inline focus, and disposal semantics; held as `this.customOverlay`, wired into ExtensionUIContext custom; P5 extension-ui host 3/4 (UI02, pure move)
controllers/extension-ui/editor-component-adapter.ts: EditorComponentAdapter, EditorComponentContext — extension editor replacement host; preserves editor text/actions/autocomplete/keybindings/focus restore; held as `this.editorAdapter`, wired into ExtensionUIContext setEditorComponent (P5 extension-ui host 4/4, pure move)
controllers/model-overlay-controller.ts: ModelOverlayController, ModelOverlayContext — interactive model/thinking/scoped-model selector workflow; delegates reusable model capability to AgentSession ports, consumes provider precondition through ProviderConfigPort; held as `this.modelOverlay` (P5 UI08, hybrid)
controllers/auth-provider-config-controller.ts: AuthProviderConfigController, AuthProviderConfigContext — interactive API key/OAuth/custom-provider configuration; owns /apikey, /login, /logout and provider preconditions; delegates URL-first compatible endpoint prompts, persists confirmed drafts and credentials; built-in provider selection retains Browse models / API-key actions; no InteractiveMode reference
controllers/openai-provider-setup.ts: collectOpenAIProviderSetup(), OpenAIProviderSetup — URL-first OpenAI-compatible TUI prompts, automatic model discovery, authentication challenges, tagged setup defaults and explicit deployment limits; returns a confirmed draft without persistence
controllers/tree-overlay-controller.ts: TreeOverlayController, TreeOverlayContext — session tree, fork and resume overlays, switch error handling and writer-safe renaming via AgentSession and SessionManager
controllers/settings-overlay-controller.ts: SettingsOverlayController, SettingsOverlayContext — interactive /settings overlay; composes SettingsManager, AgentSession, theme/editor/render/buddy ports without owning reusable settings or session rules (P5 UI07, hybrid)
controllers/slash-dispatcher-controller.ts: SlashDispatcherController, SlashDispatcherContext — built-in slash command token dispatch and clearEditor policy; delegates command bodies to owner ports and leaves input-submit pipeline outside (P5 UI02, dispatch-table rewrite). Active browser and memory extensions take precedence over the local fallback.
controllers/input-submit-controller.ts: InputSubmitController, InputSubmitContext — editor submit classification, shared prompt preparation for steering and idle multimodal submissions
controllers/interrupt-controller.ts: InterruptController, InterruptContext (queue/runtime/bash/editor/tree/lifecycle ports) — interactive interrupt classification: single-key/multi-target escape priority (loader→restore+abort, streaming→abort agent, bash→abort, bash-mode→exit, empty editor→double-tap tree/fork), the two independent double-tap timers (esc→tree/fork, Ctrl-C→shutdown), Ctrl-D/Ctrl-Z dispatch; owns lastEscapeTime/lastSigintTime; delegates all mechanics via ports; onEscape stays mount-wired (gates: mount wiring / branch delegation to owner), swap sites (compaction/retry) save/restore the dispatchEscape closure unchanged; shutdown/signal-registration/TUI-suspend stay mount (scope B — `modes/_shell` deferred until a 2nd mode needs shared shutdown). P5 cancellation slice; no InteractiveMode reference. See ../../../.dev-docs/architecture-review/interactive-ui-review/cancellation-analysis.md
controllers/stream-render-controller.ts: StreamRenderController, StreamRenderContext (state/layout/loaders/toolTrace/runtime/escape/surface ports) — the streaming render layer; `handle(event)` is the faithful 1:1 move of handleEvent's 12-case switch (run lifecycle/loader, assistant streaming, user/custom echo, tool-execution display, progress updates with tool traces hidden, auto-compaction + auto-retry overlays). Render-only: reads AgentSession events, writes components, never submits to AgentSession (token-neutral). Shared render state stays in interactive-state via the `state` port (that holder's stated purpose); the auto-compaction/auto-retry loader+escape state (0 external readers) is owned privately here. Escape override during compaction/retry goes through the `escape` port — the single controlled channel onto defaultEditor.onEscape shared with InterruptController (its dispatchEscape closure is what gets saved/restored). mount keeps a thin handleEvent → streamRender.handle(event). P5 UI04 slice (scope A, pure move); no InteractiveMode reference. See ../../../.dev-docs/architecture-review/interactive-ui-review/handle-event-analysis.md
controllers/session-command-handlers.ts: SessionCommandHandlersController, SessionCommandHandlersContext — session-mutating command bodies (/reload, /clear, /compact, !bash, extension-command check); narrow context of host capability closures, no InteractiveMode reference; extracted from InteractiveMode command-handler block (P7 C-3a slice 1/4, pure move)
controllers/persona-command-handlers.ts: PersonaCommandHandlersController and persona/soul command bodies plus the unavailable memory notice. Startup binds the persona before one deferred MCP warmup.
controllers/config-command-handlers.ts: ConfigCommandHandlersController, ConfigCommandHandlersContext — runtime-config command bodies (/agent-loop, /mcp, /language); no InteractiveMode reference (P7 C-3a slice 3/4, pure move)
controllers/info-command-handlers.ts: InfoCommandHandlersController, InfoCommandHandlersContext — display/info command bodies (/export, /share, /copy, /status, /usage, /name, /session, /changelog, /hotkeys, /resources, easter eggs); no InteractiveMode reference (P7 C-3a slice 4/4, pure move)
controllers/chat-renderer.ts: ChatRendererController, ChatRendererContext — transcript rendering: message→component mapping (addMessageToChat), session-context replay (renderSessionContext), initial transcript + welcome banner (renderInitialMessages), chat rebuild with optimistic-user dedupe (rebuildChatFromMessages); held lazily as `this.chatRenderer` behind thin delegators so partial-mode tests keep monkey-patching host methods; internal cross-calls route through ctx callbacks (P7 C-3c, pure move)
controllers/external-editor-controller.ts: ExternalEditorController, ExternalEditorContext — $VISUAL/$EDITOR round-trips (openExternalEditor temp-file flow, openExistingFileInExternalEditor); held lazily as `this.externalEditor` behind thin delegators; no InteractiveMode reference (P7 C-3d, pure move)
controllers/buddy-pet-controller.ts: BuddyPetController, BuddyPetContext — desktop-pet lifecycle (syncBuddyPet enable/species handling, setBuddyPetState with reset timer, dispose); pet/species/timer state owned privately here; held lazily as `this.buddyPetHost` (P7 C-3d, pure move)
controllers/agent-run-timer-controller.ts: AgentRunTimerController, AgentRunTimerContext — live MCP progress and working-message rotation (cat messages), elapsed formatting, agent-run interval timer; cat-message fields owned privately here; held lazily as `this.agentRunTimer` (P7 C-3d, pure move)
controllers/status-display-controller.ts: StatusDisplayController, StatusDisplayContext — chat status/error/warning lines with auto-dismiss timers and dedup-by-last-line, priority notifications; statusTimers owned privately here; held lazily as `this.statusDisplay` behind thin delegators so partial-mode tests keep monkey-patching host methods (P7 C-3d, pure move)
controllers/message-queue-controller.ts: MessageQueueController, MessageQueueContext — steering/follow-up/compaction queue management (handleFollowUp, handleDequeue, promptAfterRender, getAllQueuedMessages, clearAllQueues, updatePendingMessagesDisplay, restoreQueuedMessagesToEditor, queueCompactionMessage, flushCompactionQueue); internal cross-calls are direct same-controller calls, host services (showStatus/promptAfterRender entry) route through ctx callbacks; held lazily as `this.messageQueue` (P7 C-3d, pure move)
agent-loop-status.ts: formatAgentLoopStatusLines(), formats last agent loop result telemetry for /status
slash-command-arguments.ts: Built-in TUI slash command argument completion helpers for model, agent-loop, thinking, MCP, language, persona, and login commands
footer-data-provider.ts: FooterDataProvider class, supplies model/session/branch footer information for the TUI status bar
at-mentions.ts: extractAtMentionedFiles, buildAtMentionContext — quoted, literal and ranged @file references for user input
Rendering contract: stream-render-controller.ts coalesces partial assistant and tool redraws, keeps all updates and requests a frame on completion.
user-query-dedupe.ts: isSameVisibleUserQuery — shared predicate for reconciling optimistic user echoes with runtime/session-context user messages, including @-mention expanded prompts
services/loaded-resources-view.ts: pure loaded-resource listing formatters (formatDisplayPath, getShortPath, getDisplaySourceInfo, getScopeGroup, isPackageSource, buildScopeGroups, formatScopeGroups, findMetadata, formatPathWithSource, formatDiagnostics) — zero-state, extracted from InteractiveMode (P7 C-3b); showLoadedResources view assembly stays in interactive-mode.ts
services/evolution-settings.ts: readEvolutionRemotePush, setEvolutionRemotePush — source-evolution config.json IO for the /settings remote-push toggle; returns undefined when evolution is unconfigured so the toggle stays hidden; atomic write preserves other config fields
theme/theme.ts: Theme loader and definitions, ThemeJson schema validation, chalk-based color system, best-effort hot reload
components/index.ts: Internal barrel for interactive components and display helpers
components/notification-queue.ts: NotificationQueue, priority notifications with deduplication and dismissal timers
components/editor-buddy-layout.ts: EditorBuddyLayout, positions the editor beside the optional terminal pet
components/buddy/pet-sprites.ts: BuddyPetComponent, sprite data and animation states
components/raw-text.ts: RawText, preformatted ANSI rows with no padding
components/searchable-selector.ts: SearchableSelector, focused input, fuzzy search, keyboard navigation and ten-row viewport shared by the model, provider and persona pickers
components/persona-selector.ts: PersonaSelectorComponent, active-first ordering, description search and selection clamping
components/plan-progress-panel.ts: PlanProgressPanelComponent, plan phase progress
components/sub-agent-panel.ts: SubAgentPanelComponent, grouped sub-agent progress
components/task-status-panel.ts: TaskStatusPanelComponent, active and completed tasks
components/extension-selector.ts: Extension selector UI, keyboard navigation with timeout support
components/user-message.ts: User message display, Markdown rendering with theme colors; transcript slice using tui-next legacy adapter for width-clamped Markdown output
components/bordered-loader.ts: Loader with borders, cancellable loading animation
components/oauth-selector.ts: OAuth provider selector, login/logout mode support
components/user-message-selector.ts: User message list selector, chronological message selection
components/diff.ts: Diff visualization, parseDiffLine for +/- line rendering
components/daxnuts.ts: Easter egg animation, tribute to dax (@thdxr) for Kimi K2.5
components/assistant-message.ts: Assistant message display, Markdown with code blocks; transcript slice using tui-next legacy adapter for width-clamped assistant/thinking/error output
components/login-dialog.ts: Login UI dialog, OAuth flow initiation
components/footer.ts: Status bar footer, displays model/session/branch info, token stats including cache hit rate, and clamp-safe context progress bars; first low-risk tui-next-backed surface via @catui/tui bridge
components/catui-loader.ts: Brand animation loader, rotating circle activity indicator and timed tips
components/countdown-timer.ts: Countdown timer, reusable timer for dialogs
components/visual-truncate.ts: Smart text truncation, accounts for line wrapping
components/extension-editor.ts: Multi-line editor for extensions, Ctrl+G for external editor
components/config-selector.ts: Package resources manager, enable/disable packages
components/custom-message.ts: Custom message renderer, MessageRenderer interface; extension transcript slice using tui-next legacy adapter for final width clamping
components/tree-selector.ts: Tree view selector, hierarchical session display
components/bash-execution.ts: Bash command execution display, streaming output with truncation; transcript/bash-output slice using tui-next legacy adapter for final width clamping
components/tool-execution.ts: Tool call execution display, image rendering support; transcript/tool-output slice using tui-next legacy adapter for final width clamping
components/skill-invocation-message.ts: Skill invocation display, collapsed/expanded state; system transcript slice using tui-next legacy adapter for final width clamping
components/dynamic-border.ts: Dynamic border component, viewport-width adaptive
components/attachments-bar.ts: File attachments bar, path/mimeType display
components/session-selector-search.ts: Session fuzzy search, ParsedSearchQuery parsing
components/session-history-search.ts: SessionHistorySearch, explicit cancellable history scan, branch and message previews and fork action
components/armin.ts: Easter egg animation, XBM art animation
components/keybinding-hints.ts: Keyboard hints utilities, editorKey/appKey formatting
components/summary-message.ts: SummaryMessageComponent, shared expansion state, Markdown rendering and terminal width clamping for transcript summaries
components/compaction-summary-message.ts: CompactionSummaryMessageComponent, context summary with the pre-compaction token count
components/branch-summary-message.ts: BranchSummaryMessageComponent, session branch summary
components/extension-input.ts: Extension input component, timeout countdown support
components/custom-editor.ts: Full-width framed editor aligned with message backgrounds; app keybindings and actionHandlers map
components/model-selector.ts: Model picker UI, scoped and provider filtering, discovery, Ctrl+N and Ctrl+K actions, emits selected model only
components/session-selector.ts: Session picker UI, external editor for descriptions
components/scoped-models-selector.ts: Scoped models selector, project-specific model config
components/provider-selector.ts: Provider picker UI, custom protocol labels, current selection and first-result reset on search
components/settings-selector.ts: Ordered settings rows and change callbacks, optional image and evolution toggles, pet selection, thinking level and theme preview
components/approval-selector.ts: ApprovalSelectorComponent, ApprovalDecision, ApprovalChoice, CliApprovalClient — pre-execution approval gate with 60s deny, listener cleanup and stdin exclusion during terminal handoff

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
