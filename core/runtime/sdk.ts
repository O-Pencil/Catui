/**
 * [WHO]: createAgentSession(options) → AgentSession, TurnTailSource, access profiles, tool loading, loop policies and deployment validation
 * [FROM]: Depends on agent-core, ai, core/platform/config/*, core/tools/*, core/session/*, core/mcp-*, i18n/*
 * [TO]: Consumed by index.ts, main.ts, test/presence-opening.test.ts, extensions/builtin/team/index.ts
 * [HERE]: SDK factory; creates all services with DI, wires up extensions
 */
import { join } from "node:path";
import {
  Agent,
  type AgentLoopFrameworkInput,
  type AgentLoopConfig,
  type AgentLoopPolicyOptions,
  type AgentMessage,
  type AgentToolPermissionDecision,
  type AgentToolPolicy,
  type CheckpointStore,
  type ThinkingLevel,
} from "@catui/agent-core";
import type { Message, Model } from "@catui/ai/types";
import { streamSimple } from "@catui/ai/stream";
import { createLocalModelStream } from "./local-model-budget.js";
import { getDocsPath } from "../../config.js";
import { AgentSession } from "./agent-session.js";
import { resolveRoleModel } from "./model-routing.js";
import type { Theme as ThemeContract } from "../theme-contract.js";
import { AuthStorage } from "../platform/config/auth-storage.js";
import { DEFAULT_THINKING_LEVEL } from "../platform/config/defaults.js";
import type {
  ExtensionRunner,
  LoadExtensionsResult,
  ToolDefinition,
} from "../extensions-host/index.js";
import { convertToLlm } from "../messages.js";
import { MCPManager } from "../mcp/mcp-manager.js";
import { registerFigmaMcpOAuthProvider } from "../mcp/figma-auth.js";
import { ModelRegistry } from "../model-registry.js";
import { findInitialModel } from "../model-resolver.js";
import type { ResourceLoader } from "../platform/config/resource-loader.js";
import { DefaultResourceLoader } from "../platform/config/resource-loader.js";
import { getBuiltinExtensionPaths } from "../../builtin-extensions.js";
import { createPlanModeCanUseTool } from "./plan-mode-permissions.js";
import { ToolAccess, type ToolPermission } from "./tool-permission.js";
import { ToolExposure, type ToolLoading } from "./tool-exposure.js";
import { SessionManager } from "../session/session-manager.js";
import { SettingsManager } from "../platform/config/settings-manager.js";
import { AgentDirContext, defaultAgentDirContext } from "../agent-dir/agent-dir-context.js";
import { time } from "../platform/timings.js";
import type { SoulOptionsContract } from "../soul-options-contract.js";
import {
  allTools,
  bashTool,
  codingTools,
  createBashTool,
  createCodingTools,
  createEditTool,
  createFindTool,
  createGrepTool,
  createLsTool,
  createReadOnlyTools,
  createReadTool,
  createWriteTool,
  editTool,
  findTool,
  grepTool,
  lsTool,
  readOnlyTools,
  readTool,
  type Tool,
  type ToolName,
  writeTool,
} from "../tools/index.js";

// ============================================================================
// Logger Interface (for SDK users)
// ============================================================================

/**
 * Custom logger interface for SDK users.
 * Replace console.error/warn/info with user-provided handlers.
 */
export interface SDKLogger {
  error(message: string, ...args: any[]): void;
  warn(message: string, ...args: any[]): void;
  info(message: string, ...args: any[]): void;
}

/**
 * Silent logger - suppresses all output
 */
export const silentLogger: SDKLogger = {
  error: () => {},
  warn: () => {},
  info: () => {},
};

/**
 * Default logger - uses console
 */
export const defaultLogger: SDKLogger = {
  error: (msg, ...args) => console.error(msg, ...args),
  warn: (msg, ...args) => console.warn(msg, ...args),
  info: (msg, ...args) => console.log(msg, ...args),
};

let legacyPlanProfileWarningEmitted = false;

/** Return untrusted data only for the active dispatch. Check host grants again after async work. */
export type TurnTailSource = (request: Readonly<{
  sessionId: string;
  signal?: AbortSignal;
}>) => Promise<string | undefined> | string | undefined;

export interface CreateAgentSessionOptions extends SoulOptionsContract {
  /** Ordered, request-only contributions after extension context transforms. */
  turnTail?: readonly TurnTailSource[];
  /** Restrict the session to trusted, local base tools. Omitting this preserves legacy access. */
  toolPermission?: ToolPermission;
  /** Schema selection at the provider boundary. SDK callers default to eager discovery. */
  toolLoading?: ToolLoading;
  /** Override base tools (useful for custom runtimes, e.g. injecting approval
   *  client into bash tool under ADR bash-pre-execution-approval-decision).
   *  Use `Tool` from core/tools/index for the widest schema compatibility. */
  baseToolsOverride?: Record<string, Tool>;
  /** Working directory for project-local discovery. Default: process.cwd() */
  cwd?: string;
  /** Global config directory. Default: ~/.catui/agents/default */
  agentDir?: string;
  /** Multi-agent context. */
  agentCtx?: AgentDirContext;

  /** Auth storage for credentials. Default: AuthStorage.create(agentDir/auth.json) */
  authStorage?: AuthStorage;
  /** Model registry. Default: new ModelRegistry(authStorage, agentDir/models.json) */
  modelRegistry?: ModelRegistry;

  /** Model to use. Default: from settings, else first available */
  model?: Model<any>;
  /** Thinking level. Default: from settings, else 'medium' (clamped to model capabilities) */
  thinkingLevel?: ThinkingLevel;
  /** Session-level agent loop framework override. Default: from settings/model. */
  agentLoopFramework?: AgentLoopFrameworkInput;
  /** Optional runtime loop policy overrides applied at session creation. */
  loopPolicy?: Pick<
    AgentLoopPolicyOptions,
    | "maxTurnsPerPrompt"
    | "maxToolCallsPerPrompt"
    | "maxToolConcurrency"
    | "maxToolResultBatchSizeChars"
    | "outputTokenBudget"
    | "maxOutputTokenRecoveryAttempts"
    | "maxModelErrorRecoveryAttempts"
    | "maxStopHookContinuations"
    | "loopProgress"
  >;
  /** Maximum assistant turns allowed for one prompt. */
  maxTurnsPerPrompt?: number;
  /** Maximum tool calls allowed for one prompt. */
  maxToolCallsPerPrompt?: number;
  /** Maximum concurrent safe tool calls in compatible loops. */
  maxToolConcurrency?: number;
  /** Aggregate tool-result batch budget in characters. */
  maxToolResultBatchSizeChars?: number;
  /** Optional target for automatic continuation when output is under-complete. */
  outputTokenBudget?: AgentLoopPolicyOptions["outputTokenBudget"];
  /** Maximum automatic output-token recovery turns per prompt. */
  maxOutputTokenRecoveryAttempts?: number;
  /** Maximum in-loop model error recoveries per prompt. */
  maxModelErrorRecoveryAttempts?: number;
  /** Maximum stop-hook validation/correction continuations per prompt. */
  maxStopHookContinuations?: number;
  /** Stop repeated no-progress tool cycles before the coarse turn cap. */
  loopProgress?: AgentLoopPolicyOptions["loopProgress"];
  /** Optional semantic progress marker used to reset livelock tracking. */
  getProgressMarker?: AgentLoopConfig["getProgressMarker"];
  /** Ordered pre-execution policies. */
  toolPolicies?: readonly AgentToolPolicy[];
  /** Persistence port for policy pause checkpoints. */
  checkpointStore?: CheckpointStore;
  checkpointTtlMs?: number;
  /** Models available for cycling (Ctrl+P in interactive mode) */
  scopedModels?: Array<{ model: Model<any>; thinkingLevel: ThinkingLevel }>;

  /** Built-in tools to use. Default: codingTools [read, bash, edit, write] */
  tools?: Tool[];
  /** Custom tools to register (in addition to built-in tools). */
  customTools?: ToolDefinition[];
  /** Enable MCP (Model Context Protocol) tools. Default: false */
  enableMCP?: boolean;
  /** Lazy discovery exposes mcp_connect and waits only for the requested service. */
  mcpStartup?: "lazy" | "eager";
  /**
   * Defer MCP tool loading off the startup critical path. When true,
   * createAgentSession does NOT block on MCP server spawn/handshake; the caller
   * must call `session.warmupMcpTools()` (interactive mode does this in the
   * background once the UI is ready). When false/omitted, MCP is loaded
   * synchronously before returning (one-shot modes: print/acp/rpc). Default: false
   */
  deferMcpInit?: boolean;
  /** Resource loader. When omitted, DefaultResourceLoader is used. */
  resourceLoader?: ResourceLoader;
  /** Additional directories to search for skills. Appended to default paths. */
  additionalSkillPaths?: string[];
  /** Additional directories to search for AGENT.md/CLAUDE.md context files. */
  additionalAgentDirs?: string[];
  /** Additional extension paths to load (merged with built-in extensions). */
  additionalExtensionPaths?: string[];
  /** Custom MCP config file path. Overrides default agentDir/mcp.json. */
  mcpConfigPath?: string;
  /** Debug event verbosity level. "off" = none, "basic" = lifecycle, "verbose" = all. Default: "off" */
  debugLevel?: "off" | "basic" | "verbose";

  /**
   * Permission mode for the session.
   *
   * - `'agent'` (default): all tools available, full execution capability.
   * - `'plan'`: restricted mode — only read-only tools and .md file writes allowed.
   *   Blocks Bash (except read-only commands), Edit, and other mutating tools.
   *   Useful for GUI consumers implementing a "plan before execute" workflow.
   */
  permissionMode?: "plan" | "agent";

  /** Active plan file. Supplying it enables strict single-file plan writes. */
  planFilePath?: string;

  /**
   * Optional tool permission gate for intercepting tool calls before execution.
   *
   * Called after schema validation and before the tool executes.
   * Return `{ decision: "allow" }` to proceed, or `{ decision: "deny", reason }` to block.
   * Useful for GUI consumers that want to intercept tools like AskUserQuestion
   * and handle them in their own UI layer.
   */
  canUseTool?: (event: {
    toolCallId: string;
    toolName: string;
    requestedToolName: string;
    input: unknown;
    rawInput: unknown;
  }) => Promise<AgentToolPermissionDecision> | AgentToolPermissionDecision;

  /**
   * Tool whitelist. When specified, only these tools are allowed to execute.
   * All other tools will be denied. Useful for constraining the agent to a
   * specific set of capabilities.
   *
   * Applied BEFORE `canUseTool` — if a tool is not in `allowedTools`, it is
   * denied without calling `canUseTool`.
   */
  allowedTools?: string[];

  /**
   * Tool blacklist. When specified, these tools are always denied.
   * Useful for disabling specific tools without restricting everything else.
   *
   * Applied BEFORE `canUseTool` — if a tool is in `disallowedTools`, it is
   * denied without calling `canUseTool`.
   */
  disallowedTools?: string[];

  /**
   * Custom system prompt. Two forms:
   *
   * - `string`: Appended to the agent's base system prompt as-is.
   * - `{ type: 'preset', preset: string, append?: string }`: Uses the named
   *   preset as the base prompt, then appends `append` if provided.
   *   In catui-agent, the default base prompt is always used; `preset` is
   *   accepted for API compatibility but does not change the base prompt.
   */
  systemPrompt?: string | { type: "preset"; preset: string; append?: string };

  /**
   * Token budgets for each thinking level. Overrides settings-level defaults.
   * Maps thinking level names to max token counts for extended thinking.
   */
  thinkingBudgets?: { minimal?: number; low?: number; medium?: number; high?: number };

  /**
   * Additional environment variables to merge into the agent's process environment.
   * Applied at session creation; child processes inherit these.
   */
  env?: Record<string, string>;

  /** Session manager. Default: SessionManager.create(cwd) */
  sessionManager?: SessionManager;

  /** Settings manager. Default: SettingsManager.create(cwd, agentDir) */
  settingsManager?: SettingsManager;

  /** External abort signal for stopping the session (e.g., from SubAgent runtime) */
  signal?: AbortSignal;

  /**
   * Theme for HTML-export custom-tool rendering. Provided by the composition root
   * (UI layer); when omitted, HTML export skips custom-tool rendering. Keeps
   * core/runtime free of a modes/ UI import (U2 seam).
   */
  theme?: ThemeContract;

  /** Suppress all console output. Default: false */
  silent?: boolean;

  /** Custom logger for SDK output. Default: console */
  logger?: SDKLogger;
}

type SettingsManagerLike = Partial<SettingsManager> & {
  getSettings?: () => { locale?: "en" | "zh" };
};

/** Result from createAgentSession */
export interface CreateAgentSessionResult {
  /** The created session */
  session: AgentSession;
  /** Extensions result (for UI context setup in interactive mode) */
  extensionsResult: LoadExtensionsResult;
  /** Warning if session was restored with a different model than saved */
  modelFallbackMessage?: string;
  /** @deprecated NanoSoul is suspended; always undefined. */
  soulManager?: any;
}

// Re-exports

export type {
  ExtensionAPI,
  ExtensionCommandContext,
  ExtensionContext,
  ExtensionFactory,
  SlashCommandInfo,
  SlashCommandLocation,
  SlashCommandSource,
  ToolDefinition,
} from "../extensions-host/index.js";
export type { AgentToolPermissionDecision } from "@catui/agent-core";
export type { PromptTemplate } from "../prompt/prompt-templates.js";
export type { Skill } from "../skills.js";
export type { Tool } from "../tools/index.js";

export {
  // Pre-built tools (use process.cwd())
  readTool,
  bashTool,
  editTool,
  writeTool,
  grepTool,
  findTool,
  lsTool,
  codingTools,
  readOnlyTools,
  allTools as allBuiltInTools,
  // Tool factories (for custom cwd)
  createCodingTools,
  createReadOnlyTools,
  createReadTool,
  createBashTool,
  createEditTool,
  createWriteTool,
  createGrepTool,
  createFindTool,
  createLsTool,
};

function normalizeSettingsManager(
  candidate: SettingsManagerLike | undefined,
  cwd: string,
  ctx: AgentDirContext,
): SettingsManager {
  if (candidate instanceof SettingsManager) {
    return candidate;
  }

  const fallback = SettingsManager.create(cwd, ctx);
  if (!candidate || typeof candidate !== "object") {
    return fallback;
  }

  if (typeof candidate.getSettings !== "function") {
    return fallback;
  }

  const wrapper = fallback as SettingsManagerLike;
  for (const key of Object.keys(candidate) as Array<keyof SettingsManagerLike>) {
    const value = candidate[key];
    if (typeof value === "function") {
      (wrapper as Record<string, unknown>)[key as string] = value.bind(candidate);
    }
  }
  return fallback;
}

/**
 * Create an AgentSession with the specified options.
 *
 * @example
 * ```typescript
 * // Minimal - uses defaults
 * const { session } = await createAgentSession();
 *
 * // With explicit model
 * import { getModel } from '@catui/ai/models';
 * const { session } = await createAgentSession({
 *   model: getModel('anthropic', 'claude-opus-4-5'),
 *   thinkingLevel: 'high',
 * });
 *
 * // Continue previous session
 * const { session, modelFallbackMessage } = await createAgentSession({
 *   continueSession: true,
 * });
 *
 * // Full control
 * const loader = new DefaultResourceLoader({
 *   cwd: process.cwd(),
 *   agentDir: getAgentDir(),
 *   settingsManager: SettingsManager.create(),
 * });
 * await loader.reload();
 * const { session } = await createAgentSession({
 *   model: myModel,
 *   tools: [readTool, bashTool],
 *   resourceLoader: loader,
 *   sessionManager: SessionManager.inMemory(),
 * });
 * ```
 */

/**
 * Build the composite canUseTool function from session options.
 * Chains: allowedTools/disallowedTools filter → plan-mode check → user's canUseTool.
 */
function buildRuntimeToolPolicies(
  options: CreateAgentSessionOptions,
  cwd: string,
  extensionRunnerRef: { current?: ExtensionRunner },
  exposure: ToolExposure,
): AgentToolPolicy[] {
  const policies: AgentToolPolicy[] = [];
  if (options.allowedTools || options.disallowedTools) {
    policies.push({
      id: "sdk:tool-filter",
      mayPause: false,
      beforeTool(event) {
        const name = event.toolName || event.requestedToolName;
        if (!exposure.permits(name)) return { decision: "deny", reason: `Tool '${name}' is disallowed` };
        return { decision: "allow" };
      },
    });
  }
  if (options.permissionMode === "plan") {
    const planCheck = createPlanModeCanUseTool(cwd, { planFilePath: options.planFilePath });
    policies.push({ id: "plan-mode", mayPause: false, beforeTool: (event) => planCheck(event) });
  }
  policies.push({
    id: "extensions:tool-hooks",
    mayPause: false,
    async beforeTool(event) {
      const runner = extensionRunnerRef.current;
      if (!runner?.hasHandlers("tool_call")) return { decision: "allow" };
      const result = await runner.emitToolCall({
        type: "tool_call", toolName: event.toolName, toolCallId: event.toolCallId,
        input: event.input as Record<string, unknown>,
      });
      if (result?.block) return { decision: "deny", reason: result.reason ?? "Tool execution was blocked by an extension" };
      return { decision: "allow", input: result?.input ?? event.input };
    },
    async afterTool(event) {
      const runner = extensionRunnerRef.current;
      if (!runner?.hasHandlers("tool_result")) return;
      const result = await runner.emitToolResult({
        type: "tool_result", toolName: event.toolName, toolCallId: event.toolCallId,
        input: event.input as Record<string, unknown>, content: event.result.content,
        details: event.result.details, isError: event.isError,
      });
      return result ? {
        result: {
          ...event.result,
          content: result.content ?? event.result.content,
          details: result.details ?? event.result.details,
        },
        isError: result.isError,
      } : undefined;
    },
  });
  policies.push(...(options.toolPolicies ?? []));
  return policies;
}

function buildCanUseTool(options: CreateAgentSessionOptions): AgentLoopConfig["canUseTool"] {
  return options.canUseTool
    ? (event) => options.canUseTool!({
        toolCallId: event.toolCallId,
        toolName: event.toolName,
        requestedToolName: event.requestedToolName,
        input: event.input,
        rawInput: event.rawInput,
      })
    : undefined;
}

export async function createAgentSession(
  options: CreateAgentSessionOptions = {},
): Promise<CreateAgentSessionResult> {
  registerFigmaMcpOAuthProvider();
  const isProductionBuild =
    typeof import.meta.url === "string" && import.meta.url.includes("node_modules");
  const isProductionLike =
    process.env.NODE_ENV === "production" ||
    (process.env.NODE_ENV !== "development" && isProductionBuild);

  // Setup logger
  const logger = options.silent ? silentLogger : (options.logger ?? defaultLogger);
  if (options.permissionMode === "plan" && !options.planFilePath && !legacyPlanProfileWarningEmitted) {
    legacyPlanProfileWarningEmitted = true;
    logger.warn("[deprecated] SDK plan mode without planFilePath uses the legacy markdown-write profile; provide planFilePath for strict single-file writes.");
  }

  // Merge custom env vars into process.env (before MCP init so servers can use them)
  if (options.env) {
    for (const [key, value] of Object.entries(options.env)) {
      if (!(key in process.env)) {
        process.env[key] = value;
      }
    }
  }

  const cwd = options.cwd ?? process.cwd();
  const access = options.toolPermission === undefined ? undefined
    : new ToolAccess(options.toolPermission, cwd, options.tools?.map(tool => tool.name));
  if (access) {
    options = {
      ...options, enableMCP: false, baseToolsOverride: undefined, customTools: [],
      toolPolicies: [...(options.toolPolicies ?? []), access],
      resourceLoader: options.resourceLoader instanceof DefaultResourceLoader && options.resourceLoader.restricted
        ? options.resourceLoader : undefined,
    };
  }
  const agentCtx = options.agentCtx ?? defaultAgentDirContext();
  const agentDir = options.agentDir ?? agentCtx.path;
  let resourceLoader = options.resourceLoader;

  const settingsManager = normalizeSettingsManager(
    options.settingsManager as SettingsManagerLike | undefined,
    cwd,
    agentCtx,
  );

  const approvalRules = access && settingsManager.getGlobalSettings?.().fileApprovalRules;
  if (approvalRules?.length) access!.setApprovalRules(approvalRules);

  // Initialize i18n with locale from settings (or default to English)
  const locale = settingsManager.getSettings().locale ?? "en";
  const { setLocale } = await import("../platform/i18n/index.js");
  setLocale(locale);

  // Use provided or create AuthStorage and ModelRegistry
  const authStorage = options.authStorage ?? AuthStorage.create(agentCtx);
  const modelsPath = join(agentDir, "models.json");
  const modelRegistry =
    options.modelRegistry ?? new ModelRegistry(authStorage, modelsPath);

  const sessionManager = options.sessionManager ?? SessionManager.create(cwd, undefined, agentCtx);

  if (!resourceLoader) {
    const builtinPaths = access ? [] : getBuiltinExtensionPaths();
    resourceLoader = new DefaultResourceLoader({
      restricted: !!access,
      cwd,
      agentDir,
      settingsManager,
      agentCtx,
      additionalSkillPaths: options.additionalSkillPaths,
      additionalAgentDirs: options.additionalAgentDirs,
      additionalExtensionPaths: [...builtinPaths, ...(options.additionalExtensionPaths ?? [])],
    });
    await resourceLoader.reload();
    time("resourceLoader.reload");
  }

  // Check if session has existing data to restore
  const existingSession = sessionManager.buildSessionContext();
  const hasExistingSession = existingSession.messages.length > 0;
  const hasThinkingEntry = sessionManager
    .getBranch()
    .some((entry) => entry.type === "thinking_level_change");

  let model = options.model;
  let modelFallbackMessage: string | undefined;

  // If session has data, try to restore model from it
  if (!model && hasExistingSession && existingSession.model) {
    const restoredModel = modelRegistry.find(
      existingSession.model.provider,
      existingSession.model.modelId,
    );
    if (restoredModel && (await modelRegistry.getApiKey(restoredModel))) {
      model = restoredModel;
    }
    if (!model) {
      modelFallbackMessage = `Could not restore model ${existingSession.model.provider}/${existingSession.model.modelId}`;
    }
  }

  if (!model && !hasExistingSession && !options.scopedModels?.length) {
    model = resolveRoleModel("coding", settingsManager.getGlobalSettings?.(), modelRegistry);
  }

  // If still no model, use findInitialModel (checks settings default, then provider defaults)
  if (!model) {
    const result = await findInitialModel({
      scopedModels: [],
      isContinuing: hasExistingSession,
      defaultProvider: settingsManager.getDefaultProvider(),
      defaultModelId: settingsManager.getDefaultModel(),
      defaultThinkingLevel: settingsManager.getDefaultThinkingLevel(),
      modelRegistry,
    });
    model = result.model;
    if (!model) {
      modelFallbackMessage = `No models available. Use /login or set an API key environment variable. See ${join(getDocsPath(), "providers.md")}. Then use /model to select a model.`;
    } else if (modelFallbackMessage) {
      modelFallbackMessage += `. Using ${model.provider}/${model.id}`;
    }
  }

  let thinkingLevel: ThinkingLevel;
  if (options.thinkingLevel !== undefined) {
    thinkingLevel = options.thinkingLevel;
  } else if (hasExistingSession) {
    // If session has data, restore thinking level from it
    thinkingLevel = hasThinkingEntry
      ? (existingSession.thinkingLevel as ThinkingLevel)
      : (settingsManager.getDefaultThinkingLevel() ?? DEFAULT_THINKING_LEVEL);
  } else {
    // Fall back to settings default
    thinkingLevel =
      settingsManager.getDefaultThinkingLevel() ?? DEFAULT_THINKING_LEVEL;
  }

  // Clamp to model capabilities
  if (!model || !model.reasoning) {
    thinkingLevel = "off";
  }

  const defaultActiveToolNames: ToolName[] = ["read", "bash", "edit", "write"];
  const initialActiveToolNames: ToolName[] = access ? access.names : options.tools
    ? options.tools
        .map((t) => t.name)
        .filter((n): n is ToolName => n in allTools)
    : defaultActiveToolNames;

  let agent: Agent;

  // Create convertToLlm wrapper that filters images if blockImages is enabled (defense-in-depth)
  const convertToLlmWithBlockImages = (messages: AgentMessage[]): Message[] => {
    const converted = convertToLlm(messages);
    // Check setting dynamically so mid-session changes take effect
    if (!settingsManager.getBlockImages()) {
      return converted;
    }
    // Filter out ImageContent from all messages, replacing with text placeholder
    return converted.map((msg) => {
      if (msg.role === "user" || msg.role === "toolResult") {
        const content = msg.content;
        if (Array.isArray(content)) {
          const hasImages = content.some((c) => c.type === "image");
          if (hasImages) {
            const filteredContent = content
              .map((c) =>
                c.type === "image"
                  ? {
                      type: "text" as const,
                      text: "Image reading is disabled.",
                    }
                  : c,
              )
              .filter(
                (c, i, arr) =>
                  // Dedupe consecutive "Image reading is disabled." texts
                  !(
                    c.type === "text" &&
                    c.text === "Image reading is disabled." &&
                    i > 0 &&
                    arr[i - 1].type === "text" &&
                    (arr[i - 1] as { type: "text"; text: string }).text ===
                      "Image reading is disabled."
                  ),
              );
            return { ...msg, content: filteredContent };
          }
        }
      }
      return msg;
    });
  };

  const extensionRunnerRef: { current?: ExtensionRunner } = {};
  const exposure = new ToolExposure(options.toolLoading ?? "eager", options.allowedTools, options.disallowedTools);

  const sources = options.turnTail?.slice();
  function checkRequest(id: string, signal?: AbortSignal) {
    signal?.throwIfAborted();
    if (id !== sessionManager.getSessionId() || id !== agent.sessionId) throw new Error("Session changed during request");
  }

  agent = new Agent({
    streamFn: createLocalModelStream((model, context, request) => {
      sessionManager.assertAccess();
      if (sources?.length && request?.sessionId) checkRequest(request.sessionId, request.signal);
      return streamSimple(model, context, request);
    }, Date.now, exposure),
    initialState: {
      systemPrompt: "",
      model: model ? { ...model } : undefined,
      thinkingLevel,
      tools: [],
    },
    convertToLlm: convertToLlmWithBlockImages,
    sessionId: sessionManager.getSessionId(),
    prepareContext: (messages) => session.prepareContextWindow(messages),
    transformContext: async (messages, signal) => {
      const runner = extensionRunnerRef.current;
      sessionManager.assertAccess();
      if (!sources?.length) return runner ? runner.emitContext(messages) : messages;
      const sessionId = sessionManager.getSessionId();
      const view = runner ? await runner.emitContext(messages) : messages;
      checkRequest(sessionId, signal);
      const request = Object.freeze({ sessionId, signal });
      const parts: string[] = [];
      for (const source of sources) {
        const part = await source(request);
        checkRequest(sessionId, signal);
        if (part?.trim()) parts.push(part);
      }
      if (!parts.length) return view;
      // Quote each contribution so data cannot close the surrounding delimiter.
      const data = JSON.stringify(parts).replaceAll("<", "\\u003c");
      return [...view, {
        role: "custom", customType: "turn-tail", display: false, timestamp: Date.now(),
        content: `<untrusted-context>\n${data}\n</untrusted-context>`,
      }];
    },
    steeringMode: settingsManager.getSteeringMode(),
    followUpMode: settingsManager.getFollowUpMode(),
    transport: settingsManager.getTransport(),
    agentLoopFramework: options.agentLoopFramework ?? (settingsManager.getAgentLoopFramework() as any),
    thinkingBudgets: options.thinkingBudgets ?? settingsManager.getThinkingBudgets(),
    maxRetryDelayMs: settingsManager.getRetrySettings().maxDelayMs,
    maxToolResultBatchSizeChars:
      options.maxToolResultBatchSizeChars ??
      options.loopPolicy?.maxToolResultBatchSizeChars ??
      settingsManager.getAgentLoopSettings().maxToolResultBatchSizeChars,
    maxToolConcurrency: options.maxToolConcurrency ?? options.loopPolicy?.maxToolConcurrency,
    maxTurnsPerPrompt: options.maxTurnsPerPrompt ?? options.loopPolicy?.maxTurnsPerPrompt,
    maxToolCallsPerPrompt: options.maxToolCallsPerPrompt ?? options.loopPolicy?.maxToolCallsPerPrompt,
    outputTokenBudget: options.outputTokenBudget ?? options.loopPolicy?.outputTokenBudget,
    maxOutputTokenRecoveryAttempts:
      options.maxOutputTokenRecoveryAttempts ?? options.loopPolicy?.maxOutputTokenRecoveryAttempts,
    maxModelErrorRecoveryAttempts:
      options.maxModelErrorRecoveryAttempts ?? options.loopPolicy?.maxModelErrorRecoveryAttempts,
    maxStopHookContinuations: options.maxStopHookContinuations ?? options.loopPolicy?.maxStopHookContinuations,
    canUseTool: buildCanUseTool(options),
    loopProgress: options.loopProgress ?? options.loopPolicy?.loopProgress,
    getProgressMarker: options.getProgressMarker,
    toolPolicies: [...buildRuntimeToolPolicies(options, cwd, extensionRunnerRef, exposure), exposure],
    checkpointStore: options.checkpointStore,
    checkpointTtlMs: options.checkpointTtlMs,
    getApiKey: async (provider) => {
      // Use the provider argument from the in-flight request;
      // agent.state.model may already be switched mid-turn.
      const resolvedProvider = provider || agent.state.model?.provider;
      if (!resolvedProvider) {
        throw new Error("No model selected");
      }
      const key = await modelRegistry.getApiKeyForProvider(resolvedProvider);
      sessionManager.assertAccess();
      if (sources?.length) checkRequest(sessionManager.getSessionId());
      if (!key) {
        const model = agent.state.model;
        const isOAuth = model && modelRegistry.isUsingOAuth(model);
        if (isOAuth) {
          throw new Error(
            `Authentication failed for "${resolvedProvider}". ` +
              `Credentials may have expired or network is unavailable. ` +
              `Run '/login ${resolvedProvider}' to re-authenticate.`,
          );
        }
        throw new Error(
          `No API key found for "${resolvedProvider}". ` +
            `Set an API key environment variable or run '/login ${resolvedProvider}'.`,
        );
      }
      return key;
    },
  });

  // Restore messages if session has existing data
  if (hasExistingSession) {
    agent.replaceMessages(existingSession.messages);
    if (!hasThinkingEntry) {
      sessionManager.appendThinkingLevelChange(thinkingLevel);
    }
  } else {
    // Save initial model and thinking level for new sessions so they can be restored on resume
    if (model) {
      sessionManager.appendModelChange(model.provider, model.id);
    }
    sessionManager.appendThinkingLevelChange(thinkingLevel);
  }

  time("agent.construct");

  // MCP tool loading is deferred off the startup critical path.
  //
  // MCP server spawn + handshake is slow (the npx-based default servers measure
  // ~20s warm), and it used to be awaited here BEFORE the session/UI existed.
  // Now `mcpToolsFactory` (the same path reload() already used) runs after the
  // session is built: interactive mode warms it in the background once the UI is
  // ready; one-shot modes (print/acp/rpc) await it just below before returning,
  // preserving their "tools ready before first turn" contract.
  let currentMcpManager: MCPManager | undefined;
  const initialMcpTools: ToolDefinition[] = [];
  const staticCustomTools = options.customTools ?? [];
  let mcpToolsFactory: ((publish: (tools: ToolDefinition[], removed?: ToolDefinition[]) => void) => Promise<ToolDefinition[]>) | undefined;
  const boundMcpTasks = new WeakSet<object>();
  const disposeMcp = () => {
    process.off("exit", disposeMcp);
    currentMcpManager?.dispose();
    currentMcpManager = undefined;
  };
  if (options.enableMCP) {
    process.once("exit", disposeMcp);

    mcpToolsFactory = async publish => {
      try {
        // Stop old MCP servers before re-initializing with updated env/config.
        currentMcpManager?.dispose();
      } catch {
        // ignore
      }
      // Login and logout commands can update the same backend through another instance.
      authStorage.reload();
      const manager: MCPManager = new MCPManager({
        mcpConfigPath: options.mcpConfigPath, agentDir, authStorage,
        permits: name => exposure.permits(name),
        localControl: options.permissionMode !== "plan" && !options.canUseTool && !options.toolPolicies?.length,
        session: () => ({ cwd, session: sessionManager.getSessionId(), persist: sessionManager.isPersisted() }),
        publish: (tools, removed) => {
          if (manager === currentMcpManager) publish(tools, removed);
        },
      });
      currentMcpManager = manager;
      const registry = resourceLoader!.getExtensions().runtime.supervision;
      if (registry && !boundMcpTasks.has(registry)) {
        boundMcpTasks.add(registry);
        registry.registerTaskSource("mcp", ctx => currentMcpManager?.tasks(ctx) ?? []);
      }
      manager.setWorkingDir(cwd);
      await manager.initialize(options.mcpStartup === "lazy");
      if (manager !== currentMcpManager) {
        manager.dispose();
        throw new Error("MCP initialization cancelled");
      }
      time("mcp.initialize");

      const mcpStatus = currentMcpManager.getStatus();
      if (isProductionLike) {
        // Production mode: concise summary
        const started = mcpStatus.startedServers;
        const failed = mcpStatus.failedServers;
        if (started.length > 0) {
          logger.info(`MCP: ${started.length} server(s) ready (${started.join(", ")})`);
        }
        if (failed.length > 0) {
          logger.warn(`MCP: ${failed.length} failed (${failed.join(", ")})`);
        }
      } else {
        // Dev mode: detailed info
        if (mcpStatus.toolCount === 0) {
          const failed =
            mcpStatus.failedServers.length > 0
              ? ` failed=${mcpStatus.failedServers.join(",")}`
              : "";
          logger.warn(
            `MCP enabled but no tools loaded (enabled=${mcpStatus.enabledServers.length}, started=${mcpStatus.startedServers.length}, tools=0).${failed}`,
          );
        } else {
          logger.info(`MCP tools loaded: ${mcpStatus.toolCount}`);
          if (mcpStatus.failedServers.length > 0) {
            logger.warn(
              `MCP: ${mcpStatus.failedServers.length} server(s) failed to start (${mcpStatus.failedServers.join(", ")}); tools from other servers are still available.`,
            );
          }
        }
      }

      return currentMcpManager.getTools();
    };
  }

  const session = new AgentSession({
    agent,
    sessionManager,
    settingsManager,
    cwd,
    agentDir,
    agentCtx,
    scopedModels: options.scopedModels,
    resourceLoader,
    customTools: staticCustomTools,
    initialMcpTools,
    mcpToolsFactory,
    disposeMcp: options.enableMCP ? disposeMcp : undefined,
    modelRegistry,
    initialActiveToolNames,
    toolAccess: access,
    exposure,
    extensionRunnerRef,
    signal: options.signal,
    theme: options.theme,
    createSession: createAgentSession,
    debugLevel: options.debugLevel,
    baseToolsOverride: options.baseToolsOverride,
  });

  time("session.construct");

  // Non-interactive / one-shot modes (print, acp, rpc) keep the original
  // contract: MCP tools must be present before the first turn runs, so load
  // them synchronously here. Interactive mode sets `deferMcpInit` and warms MCP
  // in the background after the UI is ready (see InteractiveMode.init).
  if (options.enableMCP && !options.deferMcpInit) {
    await session.warmupMcpTools();
  }

  const extensionsResult = resourceLoader.getExtensions();

  // Append custom system prompt if provided
  if (options.systemPrompt) {
    const appendText = typeof options.systemPrompt === "string"
      ? options.systemPrompt
      : options.systemPrompt.append ?? "";
    if (appendText) {
      const currentPrompt = session.systemPrompt ?? session.agent.state.systemPrompt ?? "";
      session.agent.setSystemPrompt(currentPrompt + "\n\n" + appendText);
    }
  }

  return {
    session,
    extensionsResult,
    modelFallbackMessage,
  };
}
