# core/ — Core Functionality Module

> P2 | Parent: ../AGENT.md

---

## Overview

The `core/` module contains the central business logic for Catui. It orchestrates agent runtime, session management, tool execution, extension loading, and configuration.

**Key Characteristics:**
- Platform-agnostic TypeScript (Node.js 20+)
- Event-driven architecture via EventBus
- Dependency injection pattern for testability
- Extension hooks for extensibility

---

## Member List

### Entry Coordination

`index.ts`: Barrel exports for core API surface, re-exports runtime, tools, extensions

### Internationalization (`core/platform/i18n/`)

`index.ts`: i18n core - locale management, translation function `t()`

### Tools Layer (`core/tools/`)

`index.ts`: Tool registry and orchestrator, loads built-in tools and extension tools, - [WHO]: ToolExecutor, tool registry

`bash.ts`: Shell command execution with timeout and streaming

`edit.ts`: Line-based file editing via diff application

`write.ts`: File writing (create or overwrite)

`grep.ts`: Content search via ripgrep integration

`find.ts`: File pattern matching via glob

`ls.ts`: Directory listing with metadata

`source.ts`: Source code analysis and context extraction

`path-utils.ts`: Path manipulation utilities

`truncate.ts`: Output truncation for large results

`orchestrator.ts`: Tool execution ordering and dependency resolution

`tool-registry.ts`: Namespace-aware tool registry with strict collision detection, registers tools from builtin/MCP/extensions

`tool-name.ts`: Internal canonical tool-name parsing and namespace normalization

### Extension System (`core/extensions-host/`)

`loader.ts`: Discovers extensions from npm packages, local paths, workspace config

`runner.ts`: Manages extension lifecycle, event emission, tool wrapping, - [WHO]: ExtensionRunner
- [FROM]: loader.ts
- [TO]: (check imports)
- [HERE]: extension orchestration
`wrapper.ts`: Wraps user tools with extension before/after hooks; lets tool_result hooks replace both successful output and error text

`types.ts`: All extension-related TypeScript types and interfaces, including tool_call input replacement results

`index.ts`: Barrel exports for extension system

### MCP Integration (`core/mcp/`)

`mcp-connection.ts`: SDK remote account lifecycle and revocable grants

`connection-oauth.ts`: Host-mediated OAuth and account storage

`mcp-client.ts`: Configured MCP transports and recoverable calls
`operations.ts`: MCP task handling, streamed progress and cancellation

`mcp-types.ts`: Shared MCP contracts for client/config/adapter boundaries

`mcp-config.ts`: MCP server configuration management

`mcp-adapter.ts`: Adapts MCP tools to Catui tool format, - [WHO]: McpToolAdapter
- [FROM]: mcp-client.ts
- [TO]: (check imports)
- [HERE]: protocol bridge
`mcp-guidance.ts`: MCP usage guidance and error handling

`index.ts`: Barrel exports for MCP module

`figma-auth.ts`: Figma OAuth integration for MCP servers

### SubAgent + CC Agent System (`core/sub-agent/`)

`index.ts`: Barrel exports for both SubAgent runtime and CC-style Agent tool system
`sub-agent-types.ts`: Core SubAgent interfaces — SubAgentSpec, SubAgentHandle, SubAgentResult, SubAgentBackend
`sub-agent-backend.ts`: InProcessSubAgentBackend — wraps createAgentSession() with AbortSignal forwarding
`sub-agent-runtime.ts`: SubAgentRuntime class — active agent registry, spawn/abortAll/terminateAll
`subprocess-backend.ts`: SubprocessSubAgentBackend — worker_threads-based crash-isolated backend (future)
`subprocess-worker.ts`: Minimal worker entry for subprocess backend
`agent-definition.ts`: AgentDefinition interface (25+ fields), built-in agent definitions per CC §IV, §V
`agent-definition-loader.ts`: Custom agent definition loader from .catui/agents/ markdown/JSON files per CC §XV
`agent-input-output.ts`: AgentInput (TypeBox schema), AgentOutputCompleted/Async types per CC §III
`agent-registry.ts`: AgentDefinitionRegistry — name registry, definition cache, lookup per CC §XIV
`agent-tool.ts`: createAgentTool/createTaskToolAlias — full CC §VI spawn flow with auto-background, telemetry, worktree isolation
`agent-tool-filter.ts`: filterToolsForAgent — tool filtering by definition and permission mode per CC §IX
`agent-result-extractor.ts`: extractAgentResult, truncateResult — result extraction with 100k truncation per CC §11.2
`agent-handoff-safety.ts`: checkHandoffSafety — handoff classifier, recursion limits per CC §XII
`agent-output-persistence.ts`: File-based background task output persistence to .catui/tasks/ per CC §XI.3
`agent-prompt-builder.ts`: System prompt Notes section injection per CC §X
`agent-telemetry.ts`: Structured telemetry events per CC §XVI

### Workspace Management (`core/workspace/`)

`worktree-manager.ts`: WorktreeManager owns isolated workspaces, immutable patch previews and conflict checks
`worktree-changes.ts`: Git and snapshot baseline comparisons, patch rendering and drift detection
`file-transactions.ts`: Shared workspace identity and cross-process transaction lock for guarded file replacement and rollback across isolated and session edits
`index.ts`: Barrel exports for workspace module

### Session Management (`core/session/`)

`session-manager.ts`: Session persistence to JSONL, handles forking, branching, switching

`branch-summarization.ts`: Branch summary generation for forked sessions

`utils.ts`: Token estimation and text processing helpers

`index.ts`: Barrel exports for compaction module

### Model Management (`core/model/`)

`index.ts`: Model registry facade, - [WHO]: ModelRegistry
- [FROM]: model-registry.ts, model-resolver.ts
- [TO]: (check imports)
- [HERE]: model abstraction
`switcher.ts`: Runtime model switching logic, - [WHO]: ModelSwitcher
- [FROM]: index.ts
- [TO]: (check imports)
- [HERE]: model transitions
`model-registry.ts`: Manages model definitions, handles API key resolution, appendOpenRouterModel writes custom OpenRouter ids to models.json

`model-resolver.ts`: Resolves model IDs to provider configurations

### Configuration (`core/platform/config/`)

`settings-manager.ts`: Global and project settings, scoped field tracking and queued snapshots, merge and reload, agent loop defaults, agent-only model routes and explicit file rules

`resource-loader.ts`: Loads extensions, skills, prompts and themes, records provenance and conflict diagnostics, and handles restricted text instructions without package resolution. Tracks loaded and shadowed instruction sources

`auth-storage.ts`: Secure API key storage, retrieval and non-interactive credential fingerprints for local task recovery

`resolve-config-value.ts`: Config value resolution with precedence

### Prompt Engineering (`core/prompt/`)

`system-prompt.ts`: System prompt builder with memory injection

`prompt-templates.ts`: Template library for various prompt types

### Platform Infrastructure (`core/platform/`)

`config/defaults.ts`: Default configuration values

`config/diagnostics.ts`: Health checks and system diagnostics

`keybindings.ts`: App actions derived from default keybindings, user overrides and shared editor routing

`exec/bash-executor.ts`: Shared bash execution logic with streaming, truncation, cancellation, and explicit cwd support

`exec/exec.ts`: Shared child-process execution helper for extension and package manager commands

`timings.ts`: Startup/runtime checkpoint timing helper for profiling initialization phases

`utils/`: Logging, shell, sleep, visible directory entries, and external tool helpers

### Internal Libraries (`core/lib/`)

`ai/`: Private workspace library for model APIs and providers (`@catui/ai`)

`agent-core/`: Private workspace library for agent loop primitives (`@catui/agent-core`)

`tui/`: Private workspace library for terminal UI components (`@catui/tui`)

### Other Modules

`harness-eval/`: Deterministic manifest runner, isolated/sequential/interleaved contracts, and required offline scripted-model corpus that executes both production agent loops and real tools

`theme-contract.ts`: Theme/ThemeColor/ThemeBg/ColorMode structural contract (U2 seam); modes Theme class implements it so core never imports the modes UI layer for the type
`messages.ts`: Message handling and formatting

`skills.ts`: Skill definitions and registry, uses the common visible-entry iterator for local discovery

`slash-commands.ts`: Built-in slash command implementations. NanoMem registers its policy-specific memory command dynamically.

`package-manager.ts`: npm, Git and local source identity, scope precedence, installation, updates, removal and resolution

`package-resources.ts`: PackageResources and resolvePackagePath, manifest filters, scoped directory discovery and first-wins resource metadata

`soul-options-contract.ts`: Shared Soul enablement option contract used by runtime SDK and Soul integration without importing runtime implementation

NanoSoul host integration is suspended. Persona owns identity; legacy SDK Soul options are inert.

`model/custom-providers.ts`: Custom provider registration distinguishes configured limits from setup fallbacks and live deployment budgets

`mcp/mcp-manager.ts`: MCP server lifecycle management, - [WHO]: McpManager
- [FROM]: mcp/
- [TO]: (check imports)
- [HERE]: MCP orchestration

`agent-dir/`: Multi-agent directory and metadata management

`persona/`: Persona management

`export-html/`: HTML export functionality with templates

---

## Architectural Patterns

### Dependency Direction

```
runtime/agent-session.ts  ← tools/
                        ← session/
                        ← extensions/
                        ← model/
                        ← config/
```

### Event Flow

```
User Input → AgentSession → EventBus → Extensions
                            ↓
                        ToolOrchestrator → Tools
                            ↓
                        Response → User
```

### Extension Hooks

All hooks are optional. Default execution continues if hook is absent.

---

## Quality Rules

- Single file limit: ~400 lines for complex modules
- Directory file limit: ~15 files per subdirectory
- No circular dependencies between modules
- All public APIs must have JSDoc

---

**Covenant**: When modifying core/, update this P2 and verify parent P1 links.
