/**
 * [WHO]: Args, Mode, isValidThinkingLevel(), parseArgs() with typed flag tables, printHelp()
 * [FROM]: Depends on agent-core, chalk, cli/help, runtime policy types and core/tools
 * [TO]: Consumed by main.ts, cli/session-start.ts, cli/session-options.ts, core/model-resolver.ts
 * [HERE]: cli/args.ts - two-pass parsing for built-in and extension flags, including remote serve options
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

function parseIntegerOption(flag: string, value: string, minimum: 0 | 1): number | undefined {
	const parsed = Number(value);
	if (Number.isInteger(parsed) && parsed >= minimum) return parsed;
	const expected = minimum === 0 ? "non-negative" : "positive";
	console.error(chalk.yellow(`Warning: Invalid ${flag} value "${value}". Expected a ${expected} integer.`));
	return undefined;
}

function parseUnitIntervalOption(flag: string, value: string): number | undefined {
	const parsed = Number(value);
	if (Number.isFinite(parsed) && parsed > 0 && parsed <= 1) return parsed;
	console.error(chalk.yellow(`Warning: Invalid ${flag} value "${value}". Expected a number in (0, 1].`));
	return undefined;
}

const SWITCHES = {
	"--help": "help", "-h": "help",
	"--version": "version", "-v": "version",
	"--continue": "continue", "-c": "continue",
	"--resume": "resume", "-r": "resume",
	"--print": "print", "-p": "print",
	"--no-session": "noSession",
	"--no-tools": "noTools",
	"--reset-session-policy": "resetSessionPolicy",
	"--print-loop-result": "printLoopResult",
	"--print-transcript": "printTranscript",
	"--fail-on-agent-error": "failOnAgentError",
	"--fail-on-tool-denial": "failOnToolDenial",
	"--no-extensions": "noExtensions", "-ne": "noExtensions",
	"--no-skills": "noSkills", "-ns": "noSkills",
	"--no-prompt-templates": "noPromptTemplates", "-np": "noPromptTemplates",
	"--no-themes": "noThemes",
	"--refresh-models": "refreshModels",
	"--verbose": "verbose",
	"--offline": "offline",
	"--disable-soul": "disableSoul",
	"--no-mcp": "noMcp",
	"--acp": "acp",
	"--serve": "serve",
	"--tunnel": "tunnel",
} as const;

const STRING_OPTIONS = {
	"--provider": "provider",
	"--cwd": "cwd",
	"--model": "model",
	"--api-key": "apiKey",
	"--system-prompt": "systemPrompt",
	"--append-system-prompt": "appendSystemPrompt",
	"--session-dir": "sessionDir",
	"--export": "export",
	"--host": "host",
	"--token": "serveToken",
	"--advertise": "advertiseUrl",
	"--agent": "agent",
} as const;

const RESOURCE_OPTIONS = {
	"--extension": "extensions", "-e": "extensions",
	"--skill": "skills",
	"--prompt-template": "promptTemplates",
	"--theme": "themes",
} as const;

// Each limit names its policy field and the smallest accepted integer.
const LOOP_LIMITS = {
	"--max-turns-per-prompt": ["maxTurnsPerPrompt", 1],
	"--max-tool-calls-per-prompt": ["maxToolCallsPerPrompt", 1],
	"--max-tool-concurrency": ["maxToolConcurrency", 1],
	"--max-tool-result-batch-size-chars": ["maxToolResultBatchSizeChars", 1],
	"--max-output-token-recovery-attempts": ["maxOutputTokenRecoveryAttempts", 0],
	"--max-model-error-recovery-attempts": ["maxModelErrorRecoveryAttempts", 0],
	"--max-stop-hook-continuations": ["maxStopHookContinuations", 0],
} as const;

function lookup<T extends object>(table: T, arg: string) {
	return Object.hasOwn(table, arg) ? table[arg as keyof T] : undefined;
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

		const toggle = lookup(SWITCHES, arg);
		// Preserve extension fallback for options without a following token.
		const hasValue = i + 1 < args.length;
		const field = hasValue && lookup(STRING_OPTIONS, arg);
		const resource = hasValue && lookup(RESOURCE_OPTIONS, arg);
		const limit = hasValue && lookup(LOOP_LIMITS, arg);
		if (toggle) {
			result[toggle] = true;
		} else if (field) {
			result[field] = args[++i];
		} else if (resource) {
			(result[resource] ??= []).push(args[++i]);
		} else if (limit) {
			const [key, minimum] = limit;
			const value = parseIntegerOption(arg, args[++i], minimum);
			if (value !== undefined) (result.loopPolicy ??= {})[key] = value;
		} else if (arg === "--mode" && hasValue) {
			const mode = args[++i];
			if (mode === "text" || mode === "json" || mode === "rpc") {
				result.mode = mode;
			}
		} else if (arg === "--session") {
			if (!args[i + 1]?.trim() || args[i + 1].startsWith("-")) throw new Error("--session requires a file or ID");
			result.session = args[++i];
		} else if (arg === "--models" && hasValue) {
			result.models = args[++i].split(",").map((s) => s.trim());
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
		} else if (arg === "--tools" && hasValue) {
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
		} else if (arg === "--thinking" && hasValue) {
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
		} else if (arg === "--stdin-context") {
			result.stdinContext = true;
			result.print = true;
		} else if (arg === "--output-schema" || arg.startsWith("--output-schema=")) {
			const file = arg === "--output-schema" ? args[++i] : arg.slice("--output-schema=".length);
			if (!file || file.startsWith("-")) throw new Error("--output-schema requires a JSON Schema file path");
			result.outputSchema = file;
			result.print = true;
		} else if (arg === "--agent-loop" && hasValue) {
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
		} else if (arg === "--output-token-budget" && hasValue) {
			const value = parseIntegerOption(arg, args[++i], 1);
			if (value !== undefined) outputTokenBudget.targetTokens = value;
		} else if (arg === "--output-token-budget-threshold" && hasValue) {
			const value = parseUnitIntervalOption(arg, args[++i]);
			if (value !== undefined) outputTokenBudget.thresholdPct = value;
		} else if (arg === "--output-token-budget-continuations" && hasValue) {
			const value = parseIntegerOption(arg, args[++i], 0);
			if (value !== undefined) outputTokenBudget.maxContinuations = value;
		} else if (arg === "--list-models") {
			// Check if next arg is a search pattern (not a flag or file arg)
			if (hasValue && !args[i + 1].startsWith("-") && !args[i + 1].startsWith("@")) {
				result.listModels = args[++i];
			} else {
				result.listModels = true;
			}
		} else if (arg === "--port" && hasValue) {
			const value = parseIntegerOption(arg, args[++i], 1);
			if (value !== undefined) result.port = value;
		} else if (arg.startsWith("@")) {
			result.fileArgs.push(arg.slice(1)); // Remove @ prefix
		} else if (arg.startsWith("--") && extensionFlags) {
			// Check if it's an extension-registered flag
			const flagName = arg.slice(2);
			const extFlag = extensionFlags.get(flagName);
			if (extFlag) {
				if (extFlag.type === "boolean") {
					result.unknownFlags.set(flagName, true);
				} else if (extFlag.type === "string" && hasValue) {
					result.unknownFlags.set(flagName, args[++i]);
				}
			}
			// Unknown flags without extensionFlags are silently ignored (first pass)
		} else if (!arg.startsWith("-")) {
			result.messages.push(arg);
		}
	}

	if (outputTokenBudget.targetTokens !== undefined) {
		(result.loopPolicy ??= {}).outputTokenBudget = {
			targetTokens: outputTokenBudget.targetTokens,
			thresholdPct: outputTokenBudget.thresholdPct,
			maxContinuations: outputTokenBudget.maxContinuations,
		};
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
