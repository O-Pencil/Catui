# core/extensions-host/

> P2 | Parent: ../AGENT.md

Continuation contract: loader.ts supplies session-local exclusive claimContinuation leases; types.ts declares ContinuationLease; runner.ts forwards predicate-scoped follow-up cancellation while retaining no-argument compatibility.

Member List
Budget contract: runner.ts records append-only byte totals by owner. types.ts exposes an optional ContextUsage budget with estimated costs and provider calibration.
supervision.ts: SessionSupervision, local TaskRow providers, runtime lookup, hierarchy and usage, messages and log access, owner command eligibility and snapshots, bounded delegated decisions. Local controls stay outside remote catalogs.
supervision-ui.ts: wrapSupervisedUI, routes only explicitly delegatable dialogs and preserves local defaults
index.ts: Extension system public API, re-exports from loader.ts, runner.ts, types.ts, wrapper.ts, consumed by SDK and extensions themselves
wrapper.ts: wrapRegisteredTool(), wraps RegisteredTool into AgentTool, uses runner's createContext(true) to withhold raw session access from channel tools and converts extension tool_call blocks into typed permission denials
types.ts: All extension-related TypeScript types and interfaces, including read-only Run Trace replay/Harness Eval context capabilities, key types: Extension, ExtensionContext, HookEvent types, AgentResultEvent, ToolDefinition, RegisteredTool, SlashCommand; optional requestContextWindow queues safe same-session handoffs. Includes optional model routes and instruction provenance
loader.ts: ExtensionLoader, discoverAndLoadExtensions(), loadExtensions(), loadExtensionFromFactory(), discoverNpmExtensions(), strict same-extension tool collision checks, 4-tier discovery (builtin → optional → user-dir → npm) and loading via jiti, key invariant: npm tier opts in via package.json catui.extensions and excludes first-party @catui/* (loaded as builtin)
runner.ts: ExtensionRunner class, extension execution and lifecycle management, read-only runtime evidence capability forwarding, live ordered hook iteration and error reporting, lossless registered-tool collection for runtime collision checks, compositional tool_call inputs with first-block termination; forwards optional requestContextWindow through ExtensionContext. Forwards role-aware completion calls

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
