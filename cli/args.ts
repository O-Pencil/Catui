/**
 * [WHO]: Args, Mode, parseArgs(), printHelp()
 * [FROM]: Depends on agent-core, chalk, cli/help, runtime policy types and core/tools
 * [TO]: Consumed by main.ts, cli/session-start.ts, cli/session-options.ts, core/model-resolver.ts
 * [HERE]: cli/args.ts - CLI argument parsing and help display (incl. remote serve flags: --serve/--port/--host/--tunnel)
 */
import {
	normalizeAgentLoopFramework,
	type AgentLoopFrameworkInput,
	type AgentLoopPolicyOptions,
	type ThinkingLevel,
} from "@catui/agent-core";
import chalk from "chalk";
import { allTools, type ToolName } from "../core/tools/index.js";
import type { ToolPermission } from "../core/runtime/tool-permission.js";
import type { ToolLoading } from "../core/runtime/tool-exposure.js";
export { printHelp } from "./help.js";

export type Mode = "text" | "json" | "rpc";

export interface Args {
	cwd?: string;
	provider?: string;
	model?: string;
	apiKey?: string;
	systemPrompt?: string;
	appendSystemPrompt?: string;
	thinking?: ThinkingLevel;
	continue?: boolean;
	resume?: boolean;
	help?: boolean;
	version?: boolean;
	mode?: Mode;
	noSession?: boolean;
	session?: string;
	sessionDir?: string;
	models?: string[];
	tools?: ToolName[];
	noTools?: boolean;
	permission?: ToolPermission;
	resetSessionPolicy?: boolean;
	memory?: "off" | "read-only" | "auto";
	memoryScope?: "project" | "agent";
	mcpStartup?: "eager" | "lazy";
	toolLoading?: ToolLoading;
	stdinContext?: boolean;
	outputSchema?: string;
	extensions?: string[];
	noExtensions?: boolean;
	print?: boolean;
	/** In text print mode, emit the final agent loop result as stderr JSON. */
	printLoopResult?: boolean;
	/** In text print mode, emit PawBench-readable transcript events as stderr NDJSON. */
	printTranscript?: boolean;
	/** In print mode, exit non-zero when any prompt ends in an error. */
	failOnAgentError?: boolean;
	/** In print mode, exit non-zero when any tool permission denial occurred. */
	failOnToolDenial?: boolean;
	/** Non-persistent agent loop framework override for this process/session. */
	agentLoopFramework?: AgentLoopFrameworkInput;
	/** Non-persistent loop policy overrides for this process/session. */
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
	>;
	export?: string;
	noSkills?: boolean;
	skills?: string[];
	promptTemplates?: string[];
	noPromptTemplates?: boolean;
	themes?: string[];
	noThemes?: boolean;
	listModels?: string | true;
	refreshModels?: boolean;
	offline?: boolean;
	/** Disable MCP (Model Context Protocol). Default: false (MCP enabled) */
	noMcp?: boolean;
	verbose?: boolean;
	/** @deprecated Accepted for compatibility; NanoSoul is already suspended. */
	disableSoul?: boolean;
	/** Enable ACP (Agent Client Protocol) mode for editor integration */
	acp?: boolean;
	/** Enable remote serve mode: HTTP + WebSocket server for mobile/browser clients */
	serve?: boolean;
	/** Port for remote serve mode (default: 8787) */
	port?: number;
	/** Bind address for remote serve mode (default: 0.0.0.0) */
	host?: string;
	/** Spawn a cloudflared quick tunnel for external access in serve mode */
	tunnel?: boolean;
	/** Fixed pairing token for serve mode (unattended setups, e.g. behind frp). Default: random per run */
	serveToken?: string;
	/** Advertised WebSocket endpoint for serve mode QR/deep link (e.g. ws://frp-host:8787/ws) */
	advertiseUrl?: string;
	/** Multi-Agent: ID of the agent to use. Default: "default" */
	agent?: string;
	messages: string[];
	fileArgs: string[];
	/** Unknown flags (potentially extension flags) - map of flag name to value */
	unknownFlags: Map<string, boolean | string>;
}

const VALID_THINKING_LEVELS = ["off", "minimal", "low", "medium", "high", "xhigh"] as const;

export function isValidThinkingLevel(level: string): level is ThinkingLevel {
	return VALID_THINKING_LEVELS.includes(level as ThinkingLevel);
}

function parseAgentLoopFramework(value: string): AgentLoopFrameworkInput | undefined {
	const normalized = normalizeAgentLoopFramework(value as AgentLoopFrameworkInput);
	if (normalized === "standard" || normalized === "weak-model-compatible") {
		return normalized;
	}
	return undefined;
}

function parsePositiveIntegerOption(flag: string, value: string): number | undefined {
	const parsed = Number(value);
	if (Number.isInteger(parsed) && parsed > 0) return parsed;
	console.error(chalk.yellow(`Warning: Invalid ${flag} value "${value}". Expected a positive integer.`));
	return undefined;
}

function parseNonNegativeIntegerOption(flag: string, value: string): number | undefined {
	const parsed = Number(value);
	if (Number.isInteger(parsed) && parsed >= 0) return parsed;
	console.error(chalk.yellow(`Warning: Invalid ${flag} value "${value}". Expected a non-negative integer.`));
	return undefined;
}

function parseUnitIntervalOption(flag: string, value: string): number | undefined {
	const parsed = Number(value);
	if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1) return parsed;
	console.error(chalk.yellow(`Warning: Invalid ${flag} value "${value}". Expected a number in (0, 1].`));
	return undefined;
}

function setLoopPolicyOption<K extends keyof NonNullable<Args["loopPolicy"]>>(
	result: Args,
	key: K,
	value: NonNullable<Args["loopPolicy"]>[K],
): void {
	result.loopPolicy = result.loopPolicy ?? {};
	result.loopPolicy[key] = value;
}

export function parseArgs(args: string[], extensionFlags?: Map<string, { type: "boolean" | "string" }>): Args {
	const result: Args = {
		messages: [],
		fileArgs: [],
		unknownFlags: new Map(),
	};
	const outputTokenBudget: {
		targetTokens?: number;
		thresholdPct?: number;
		maxContinuations?: number;
	} = {};

	for (let i = 0; i < args.length; i++) {
		const arg = args[i];

		if (arg === "--help" || arg === "-h") {
			result.help = true;
		} else if (arg === "--version" || arg === "-v") {
			result.version = true;
		} else if (arg === "--mode" && i + 1 < args.length) {
			const mode = args[++i];
			if (mode === "text" || mode === "json" || mode === "rpc") {
				result.mode = mode;
			}
		} else if (arg === "--continue" || arg === "-c") {
			result.continue = true;
		} else if (arg === "--resume" || arg === "-r") {
			result.resume = true;
		} else if (arg === "--provider" && i + 1 < args.length) {
			result.provider = args[++i];
		} else if (arg === "--cwd" && i + 1 < args.length) {
			result.cwd = args[++i];
		} else if (arg === "--model" && i + 1 < args.length) {
			result.model = args[++i];
		} else if (arg === "--api-key" && i + 1 < args.length) {
			result.apiKey = args[++i];
		} else if (arg === "--system-prompt" && i + 1 < args.length) {
			result.systemPrompt = args[++i];
		} else if (arg === "--append-system-prompt" && i + 1 < args.length) {
			result.appendSystemPrompt = args[++i];
		} else if (arg === "--no-session") {
			result.noSession = true;
		} else if (arg === "--session") {
			if (!args[i + 1]?.trim() || args[i + 1].startsWith("-")) throw new Error("--session requires a file or ID");
			result.session = args[++i];
		} else if (arg === "--session-dir" && i + 1 < args.length) {
			result.sessionDir = args[++i];
		} else if (arg === "--models" && i + 1 < args.length) {
			result.models = args[++i].split(",").map((s) => s.trim());
		} else if (arg === "--no-tools") {
			result.noTools = true;
		} else if (arg === "--reset-session-policy") {
			result.resetSessionPolicy = true;
		} else if (arg === "--memory" || arg.startsWith("--memory=")) {
			const value = arg === "--memory" ? args[++i] : arg.slice("--memory=".length);
			if (value !== "off" && value !== "read-only" && value !== "auto") throw new Error("--memory requires off, read-only or auto");
			result.memory = value;
		} else if (arg === "--memory-scope" || arg.startsWith("--memory-scope=")) {
			const value = arg === "--memory-scope" ? args[++i] : arg.slice("--memory-scope=".length);
			if (value !== "project" && value !== "agent") throw new Error("--memory-scope requires project or agent");
			result.memoryScope = value;
		} else if (arg === "--mcp-startup" || arg.startsWith("--mcp-startup=")) {
			const value = arg === "--mcp-startup" ? args[++i] : arg.slice("--mcp-startup=".length);
			if (value !== "eager" && value !== "lazy") throw new Error("--mcp-startup requires lazy or eager");
			result.mcpStartup = value;
		} else if (arg === "--permission" || arg.startsWith("--permission=")) {
			const value = arg === "--permission" ? args[++i] : arg.slice("--permission=".length);
			if (value !== "read-only" && value !== "workspace-write" && value !== "ask") {
				throw new Error("--permission requires read-only, workspace-write, or ask");
			}
			result.permission = value;
		} else if (arg === "--tool-loading" || arg.startsWith("--tool-loading=")) {
			const value = arg === "--tool-loading" ? args[++i] : arg.slice("--tool-loading=".length);
			if (value !== "auto" && value !== "eager" && value !== "deferred") {
				throw new Error("--tool-loading requires auto, eager, or deferred");
			}
			result.toolLoading = value;
		} else if (arg === "--tools" && i + 1 < args.length) {
			const toolNames = args[++i].split(",").map((s) => s.trim());
			const validTools: ToolName[] = [];
			for (const name of toolNames) {
				if (name in allTools) {
					validTools.push(name as ToolName);
				} else {
					console.error(
						chalk.yellow(`Warning: Unknown tool "${name}". Valid tools: ${Object.keys(allTools).join(", ")}`),
					);
				}
			}
			result.tools = validTools;
		} else if (arg === "--thinking" && i + 1 < args.length) {
			const level = args[++i];
			if (isValidThinkingLevel(level)) {
				result.thinking = level;
			} else {
				console.error(
					chalk.yellow(
						`Warning: Invalid thinking level "${level}". Valid values: ${VALID_THINKING_LEVELS.join(", ")}`,
					),
				);
			}
		} else if (arg === "--print" || arg === "-p") {
			result.print = true;
		} else if (arg === "--stdin-context") {
			result.stdinContext = true;
			result.print = true;
		} else if (arg === "--output-schema" || arg.startsWith("--output-schema=")) {
			const file = arg === "--output-schema" ? args[++i] : arg.slice("--output-schema=".length);
			if (!file || file.startsWith("-")) throw new Error("--output-schema requires a JSON Schema file path");
			result.outputSchema = file;
			result.print = true;
		} else if (arg === "--print-loop-result") {
			result.printLoopResult = true;
		} else if (arg === "--print-transcript") {
			result.printTranscript = true;
		} else if (arg === "--fail-on-agent-error") {
			result.failOnAgentError = true;
		} else if (arg === "--fail-on-tool-denial") {
			result.failOnToolDenial = true;
		} else if (arg === "--agent-loop" && i + 1 < args.length) {
			const framework = args[++i];
			const normalized = parseAgentLoopFramework(framework);
			if (normalized) {
				result.agentLoopFramework = normalized;
			} else {
				console.error(
					chalk.yellow(
						`Warning: Invalid agent loop framework "${framework}". Valid values: standard, weak-model-compatible.`,
					),
				);
			}
		} else if (arg === "--max-turns-per-prompt" && i + 1 < args.length) {
			const value = parsePositiveIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxTurnsPerPrompt", value);
		} else if (arg === "--max-tool-calls-per-prompt" && i + 1 < args.length) {
			const value = parsePositiveIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxToolCallsPerPrompt", value);
		} else if (arg === "--max-tool-concurrency" && i + 1 < args.length) {
			const value = parsePositiveIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxToolConcurrency", value);
		} else if (arg === "--max-tool-result-batch-size-chars" && i + 1 < args.length) {
			const value = parsePositiveIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxToolResultBatchSizeChars", value);
		} else if (arg === "--output-token-budget" && i + 1 < args.length) {
			const value = parsePositiveIntegerOption(arg, args[++i]);
			if (value !== undefined) outputTokenBudget.targetTokens = value;
		} else if (arg === "--output-token-budget-threshold" && i + 1 < args.length) {
			const value = parseUnitIntervalOption(arg, args[++i]);
			if (value !== undefined) outputTokenBudget.thresholdPct = value;
		} else if (arg === "--output-token-budget-continuations" && i + 1 < args.length) {
			const value = parseNonNegativeIntegerOption(arg, args[++i]);
			if (value !== undefined) outputTokenBudget.maxContinuations = value;
		} else if (arg === "--max-output-token-recovery-attempts" && i + 1 < args.length) {
			const value = parseNonNegativeIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxOutputTokenRecoveryAttempts", value);
		} else if (arg === "--max-model-error-recovery-attempts" && i + 1 < args.length) {
			const value = parseNonNegativeIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxModelErrorRecoveryAttempts", value);
		} else if (arg === "--max-stop-hook-continuations" && i + 1 < args.length) {
			const value = parseNonNegativeIntegerOption(arg, args[++i]);
			if (value !== undefined) setLoopPolicyOption(result, "maxStopHookContinuations", value);
		} else if (arg === "--export" && i + 1 < args.length) {
			result.export = args[++i];
		} else if ((arg === "--extension" || arg === "-e") && i + 1 < args.length) {
			result.extensions = result.extensions ?? [];
			result.extensions.push(args[++i]);
		} else if (arg === "--no-extensions" || arg === "-ne") {
			result.noExtensions = true;
		} else if (arg === "--skill" && i + 1 < args.length) {
			result.skills = result.skills ?? [];
			result.skills.push(args[++i]);
		} else if (arg === "--prompt-template" && i + 1 < args.length) {
			result.promptTemplates = result.promptTemplates ?? [];
			result.promptTemplates.push(args[++i]);
		} else if (arg === "--theme" && i + 1 < args.length) {
			result.themes = result.themes ?? [];
			result.themes.push(args[++i]);
		} else if (arg === "--no-skills" || arg === "-ns") {
			result.noSkills = true;
		} else if (arg === "--no-prompt-templates" || arg === "-np") {
			result.noPromptTemplates = true;
		} else if (arg === "--no-themes") {
			result.noThemes = true;
		} else if (arg === "--list-models") {
			// Check if next arg is a search pattern (not a flag or file arg)
			if (i + 1 < args.length && !args[i + 1].startsWith("-") && !args[i + 1].startsWith("@")) {
				result.listModels = args[++i];
			} else {
				result.listModels = true;
			}
		} else if (arg === "--refresh-models") {
			result.refreshModels = true;
		} else if (arg === "--verbose") {
			result.verbose = true;
		} else if (arg === "--offline") {
			result.offline = true;
		} else if (arg === "--disable-soul") {
			result.disableSoul = true;
		} else if (arg === "--no-mcp") {
			result.noMcp = true;
		} else if (arg === "--acp") {
			result.acp = true;
		} else if (arg === "--serve") {
			result.serve = true;
		} else if (arg === "--port" && i + 1 < args.length) {
			const value = parsePositiveIntegerOption(arg, args[++i]);
			if (value !== undefined) result.port = value;
		} else if (arg === "--host" && i + 1 < args.length) {
			result.host = args[++i];
		} else if (arg === "--tunnel") {
			result.tunnel = true;
		} else if (arg === "--token" && i + 1 < args.length) {
			result.serveToken = args[++i];
		} else if (arg === "--advertise" && i + 1 < args.length) {
			result.advertiseUrl = args[++i];
		} else if (arg === "--agent" && i + 1 < args.length) {
			result.agent = args[++i];
		} else if (arg.startsWith("@")) {
			result.fileArgs.push(arg.slice(1)); // Remove @ prefix
		} else if (arg.startsWith("--") && extensionFlags) {
			// Check if it's an extension-registered flag
			const flagName = arg.slice(2);
			const extFlag = extensionFlags.get(flagName);
			if (extFlag) {
				if (extFlag.type === "boolean") {
					result.unknownFlags.set(flagName, true);
				} else if (extFlag.type === "string" && i + 1 < args.length) {
					result.unknownFlags.set(flagName, args[++i]);
				}
			}
			// Unknown flags without extensionFlags are silently ignored (first pass)
		} else if (!arg.startsWith("-")) {
			result.messages.push(arg);
		}
	}

	if (outputTokenBudget.targetTokens !== undefined) {
		setLoopPolicyOption(result, "outputTokenBudget", {
			targetTokens: outputTokenBudget.targetTokens,
			thresholdPct: outputTokenBudget.thresholdPct,
			maxContinuations: outputTokenBudget.maxContinuations,
		});
	}

	if ((result.stdinContext || result.outputSchema) && (result.mode === "rpc" || result.acp || result.serve || result.export)) {
		throw new Error("--stdin-context and --output-schema are only available in text or JSON print mode");
	}
	if (result.noSession && (result.session || result.resume || result.continue)) {
		throw new Error("--no-session cannot be combined with --session, --continue or --resume");
	}
	if (result.resetSessionPolicy && (!result.session || result.noSession || result.resume || result.continue)) {
		throw new Error("--reset-session-policy requires an explicit --session");
	}
	return result;
}
