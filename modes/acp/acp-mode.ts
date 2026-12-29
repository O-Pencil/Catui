/**
 * [WHO]: Provides runAcpMode(), the internal CatuiAgent adapter and __testUtils
 * [FROM]: Depends on the ACP SDK, AgentSession, SessionManager, slash commands, loop formatting and theme
 * [TO]: Consumed by main.ts, modes/index.ts and ACP tests
 * [HERE]: modes/acp/acp-mode.ts - ACP requests, permission policy and ordered session updates
 */
import * as acp from "@agentclientprotocol/sdk";
import type { AgentMessage, AgentRunResult, AgentTool } from "@catui/agent-core";
import type { Model } from "@catui/ai/types";
import type {
	AuthenticateRequest,
	AuthenticateResponse,
	AvailableCommand,
	CancelNotification,
	InitializeRequest,
	InitializeResponse,
	ListSessionsRequest,
	ListSessionsResponse,
	LoadSessionRequest,
	LoadSessionResponse,
	NewSessionRequest,
	NewSessionResponse,
	PermissionOption,
	PromptRequest,
	PromptResponse,
	SessionInfo,
	SessionMode,
	SessionModeState,
	SessionModelState,
	SetSessionModeRequest,
	SetSessionModeResponse,
	SetSessionModelRequest,
	SetSessionModelResponse,
	ToolKind,
} from "@agentclientprotocol/sdk";
import type { AgentSession, AgentSessionEvent, ExtensionBindings } from "../../core/runtime/agent-session.js";
import type { ExtensionUIContext } from "../../core/extensions-host/types.js";
import { BUILTIN_SLASH_COMMANDS } from "../../core/slash-commands.js";
import { SessionManager } from "../../core/session/session-manager.js";
import { randomUUID } from "node:crypto";
import { Readable, Writable } from "node:stream";
import {
	formatLoopPolicySummary,
	formatLoopTransitionHistory,
	formatLoopTransitionSummary,
} from "../utils/agent-loop-result-format.js";
import { theme } from "../interactive/theme/theme.js";

type AcpModeId = "ask" | "read-only" | "bypass";

interface AcpSessionState {
	sessionId: string;
	sessionFile?: string;
	cwd: string;
	title?: string;
	modeId: AcpModeId;
	abortController: AbortController | null;
	allowAllMutations: boolean;
	rejectAllMutations: boolean;
}

interface AcpModeOptions {
	createSessionForCwd?: (cwd: string) => Promise<AgentSession>;
}

const ACP_MODES: SessionMode[] = [
	{
		id: "ask",
		name: "Ask before write",
		description: "Request permission before mutating files or running commands.",
	},
	{
		id: "read-only",
		name: "Read-only",
		description: "Disable editing tools and command execution.",
	},
	{
		id: "bypass",
		name: "Bypass permissions",
		description: "Allow normal coding actions without permission prompts.",
	},
];

const READ_ONLY_TOOL_NAMES = new Set(["read", "grep", "find", "ls", "time"]);
const MUTATING_TOOL_NAMES = new Set(["edit", "write", "bash"]);
const BUILTIN_SLASH_COMMAND_NAME_SET = new Set(
	BUILTIN_SLASH_COMMANDS.map((command) => command.name.toLowerCase()),
);
// Presence determines support. Commands without arguments have no input hint.
const ACP_BUILTINS = new Map<string, string | undefined>([
	["compact", "Optional compaction instructions"],
	["agent-loop", "standard or weak-model-compatible"],
	["model", "provider/model or model id"],
	["name", "New session name"],
	["new", undefined],
	["reload", undefined],
	["resume", "Session id or title"],
	["session", undefined],
	["thinking", "Thinking level"],
	["usage", undefined],
]);

const TOOL_KINDS = new Map<string, ToolKind>([
	["read", "read"],
	["edit", "edit"],
	["write", "edit"],
	["bash", "execute"],
	["grep", "search"],
	["find", "search"],
	["ls", "read"],
]);

function pendingToolCall(toolCallId: string, toolName: string, rawInput: unknown, title = `${toolName}`): acp.ToolCall {
	return {
		toolCallId,
		title,
		kind: TOOL_KINDS.get(toolName) ?? "other",
		status: "pending",
		locations: [],
		rawInput,
	};
}

function asText(value: unknown): string {
	if (typeof value === "string") return value;
	try {
		return JSON.stringify(value, null, 2);
	} catch {
		return String(value);
	}
}

function toolPayloadToText(value: unknown): string {
	if (value && typeof value === "object" && "content" in value && Array.isArray(value.content)) {
		const text = value.content
			.filter((block) => block?.type === "text" && typeof block.text === "string")
			.map((block) => block.text)
			.join("\n");
		if (text.trim()) {
			return text;
		}
	}
	return asText(value);
}

type AcpSlashCommandDescriptor = {
	name: string;
	description?: string | null;
};

function normalizeAcpCommandName(name: string): string {
	return name.trim().replace(/^\/+/, "");
}

function isAdvertisableAcpCommand(name: string): boolean {
	const normalized = normalizeAcpCommandName(name).toLowerCase();
	if (!normalized) return false;
	if (!BUILTIN_SLASH_COMMAND_NAME_SET.has(normalized)) return true;
	return ACP_BUILTINS.has(normalized);
}

function createAvailableCommandInput(
	name: string,
): AvailableCommand["input"] | undefined {
	const normalized = normalizeAcpCommandName(name).toLowerCase();
	const hint = ACP_BUILTINS.get(normalized);
	if (hint) return { hint };
	if (ACP_BUILTINS.has(normalized)) return undefined;
	return { hint: "Enter command arguments" };
}

function buildAcpAvailableCommands(
	commands: ReadonlyArray<AcpSlashCommandDescriptor>,
): AvailableCommand[] {
	const seen = new Set<string>();
	const available: AvailableCommand[] = [];
	for (const command of commands) {
		const name = normalizeAcpCommandName(command.name);
		const key = name.toLowerCase();
		if (!isAdvertisableAcpCommand(key) || seen.has(key)) continue;
		seen.add(key);
		available.push({
			name,
			description: command.description ?? `Run /${command.name}`,
			input: createAvailableCommandInput(command.name),
		});
	}
	return available;
}

function deferAcpNotification(task: () => Promise<void> | void): void {
	queueMicrotask(() => {
		void Promise.resolve()
			.then(task)
			.catch((error) => {
				const message = error instanceof Error ? error.message : String(error);
				process.stderr.write(`[acp_session_bootstrap_error] ${message}\n`);
			});
	});
}

function formatAcpDuration(durationMs: number): string {
	if (durationMs < 1000) return `${Math.round(durationMs)}ms`;
	return `${(durationMs / 1000).toFixed(1)}s`;
}

function plural(count: number, singular: string, pluralValue = `${singular}s`): string {
	return `${count} ${count === 1 ? singular : pluralValue}`;
}

function formatAcpLoopResultLines(result: AgentRunResult | undefined): string[] {
	if (!result) return [];
	const lines = [
		`Last loop: ${result.stopReason}, ${plural(result.turnCount, "turn")}, ${plural(result.toolCallCount, "tool")}, ${formatAcpDuration(result.durationMs)}`,
	];
	if (result.loopFramework) {
		lines.push(`Loop framework: ${result.loopFramework}`);
	}
	const policySummary = formatLoopPolicySummary(result.loopPolicy);
	if (policySummary) {
		lines.push(`Loop policy: ${policySummary}`);
	}
	const transitionHistory = formatLoopTransitionHistory(result.transitions);
	if (transitionHistory) {
		lines.push(`Loop transitions: ${transitionHistory}`);
	} else if (result.lastTransition) {
		lines.push(`Loop transition: ${formatLoopTransitionSummary(result.lastTransition)}`);
	}
	if (result.permissionDenialCount && result.permissionDenialCount > 0) {
		lines.push(`Tool denials: ${result.permissionDenialCount}`);
	}
	if (result.errorSubtype || result.errorMessage) {
		lines.push(`Loop error: ${result.errorSubtype ?? result.errorMessage}`);
	}
	return lines;
}

function getMessageText(message: AgentMessage): string {
	if (!("content" in message) || !Array.isArray(message.content)) {
		return "";
	}
	return message.content
		.map((block) => {
			if (typeof block === "string") return block;
			if ("type" in block && block.type === "text") return block.text;
			return "";
		})
		.filter((part) => part.length > 0)
		.join("\n");
}

function isVisibleCustomMessage(message: AgentMessage): boolean {
	return (
		typeof message === "object" &&
		message !== null &&
		"role" in message &&
		(message as { role?: unknown }).role === "custom" &&
		"display" in message &&
		(message as { display?: unknown }).display === true
	);
}

function isMutatingTool(tool: AgentTool<any>): boolean {
	return MUTATING_TOOL_NAMES.has(tool.name) || /^mcp_.*(?:use_figma|generate_figma_design)$/i.test(tool.name);
}

/**
 * Create an extension UI context for ACP mode.
 * Returns silent defaults since ACP mode has no interactive UI.
 */
function createAcpExtensionUIContext(): ExtensionUIContext {
	return {
		__nonInteractive: true,
		// ACP has no interactive UI surface; degrade rather than throw so that
		// extensions like `interview` can keep contributing memory/context instead
		// of aborting on the first prompt. Callers that strictly need interaction
		// should detect __nonInteractive and skip themselves.
		select: async (options: any) => {
			const choices = options?.choices ?? options?.options ?? [];
			return choices[0]?.value ?? choices[0] ?? undefined;
		},
		confirm: async (options: any) => options?.default ?? true,
		input: async (options: any) => options?.default ?? "",
		editor: async (options: any) => options?.default ?? "",
		openExternalEditor: async () => false,

		notify(message: string, type?: "info" | "warning" | "error"): void {
			process.stderr.write(`[${type ?? "info"}] ${message}\n`);
		},

		setStatus(): void {},
		setWorkingMessage(): void {},
		setWidget(): void {},
		setFooter(): void {},
		setHeader(): void {},
		setTitle(): void {},
		setEditorComponent(): void {},
		pasteToEditor(): void {},
		setEditorText(): void {},
		getEditorText: () => "",

		async custom(): Promise<never> {
			throw new Error(
				"Custom interactive UI is not available in ACP mode yet. In Zed or other ACP clients, use argument-driven commands when available, or run this command in the terminal Catui UI.",
			);
		},

		onTerminalInput(): () => void {
			return () => {};
		},

		get theme() {
			return theme;
		},

		getAllThemes() {
			return [];
		},

		getTheme(_name: string) {
			return undefined;
		},

		setTheme(_theme: string | unknown) {
			return { success: false, error: "Theme not supported in ACP mode" };
		},

		getToolsExpanded() {
			return false;
		},

		setToolsExpanded(): void {},
	} as ExtensionUIContext;
}

/**
 * CatuiAgent - implements ACP Agent interface
 *
 * Wraps Catui's AgentSession as an ACP Agent,
 * communicating with ACP Clients via stdin/stdout.
 */
class CatuiAgent implements acp.Agent {
	private readonly sessions = new Map<string, AcpSessionState>();
	private readonly extensionBindings: ExtensionBindings;
	private readonly ready: Promise<void>;
	private readonly createSessionForCwd: AcpModeOptions["createSessionForCwd"];

	constructor(
		private readonly connection: acp.AgentSideConnection,
		private session: AgentSession,
		options: AcpModeOptions = {},
	) {
		this.createSessionForCwd = options.createSessionForCwd;
		this.extensionBindings = {
			uiContext: createAcpExtensionUIContext(),
			commandContextActions: {
				waitForIdle: () => this.session.agent.waitForIdle(),
				newSession: async (options) => ({ cancelled: !(await this.session.newSession(options)) }),
				fork: async (entryId) => ({ cancelled: (await this.session.fork(entryId)).cancelled }),
				navigateTree: async (targetId, options) => ({
					cancelled: (await this.session.navigateTree(targetId, options)).cancelled,
				}),
				switchSession: async (sessionPath) => ({ cancelled: !(await this.session.switchSession(sessionPath)) }),
				reload: async () => {
					await this.session.reload();
				},
			},
			shutdownHandler: () => {
				void (async () => {
					await this.session.extensionRunner?.emit({ type: "session_shutdown" });
					process.exit(0);
				})();
			},
			onError: (err) => {
				process.stderr.write(`[extension_error] ${err.extensionPath}: ${err.error}\n`);
			},
		};
		this.ready = this.bindSession(this.session);
	}

	async initialize(_params: InitializeRequest): Promise<InitializeResponse> {
		await this.ready;
		return {
			protocolVersion: acp.PROTOCOL_VERSION,
			agentInfo: {
				name: "Catui",
				version: "acp",
			},
			agentCapabilities: {
				loadSession: true,
				sessionCapabilities: {
					list: {},
				},
			},
		};
	}

	async newSession(params: NewSessionRequest): Promise<NewSessionResponse> {
		await this.ready;
		await this.ensureWorkspaceSession(params.cwd);
		await this.session.newSession();

		const sessionId = this.session.sessionManager.getSessionId();
		const state = this.registerSession({
			sessionId,
			sessionFile: this.session.sessionManager.getSessionFile(),
			cwd: params.cwd,
			title: this.getCurrentSessionTitle(),
		});
		await this.applySessionMode(state);
		this.scheduleSessionBootstrap(sessionId);
		return { sessionId, ...this.sessionView(state.modeId) };
	}

	async loadSession(params: LoadSessionRequest): Promise<LoadSessionResponse> {
		await this.ready;
		const info = await this.findSessionInfo(params.sessionId, params.cwd);
		if (!info) {
			throw new Error(`Session ${params.sessionId} not found`);
		}

		await this.ensureWorkspaceSession(info.cwd || params.cwd);
		const switched = await this.session.switchSession(info.path);
		if (!switched) {
			throw new Error(`Failed to load session ${params.sessionId}`);
		}

		const previous = this.sessions.get(params.sessionId);
		const state = this.registerSession(
			{
				sessionId: params.sessionId,
				sessionFile: info.path,
				cwd: info.cwd || params.cwd,
				title: info.name || info.firstMessage || previous?.title,
			},
			previous,
		);
		await this.applySessionMode(state);
		this.scheduleSessionBootstrap(params.sessionId, { replayHistory: true });
		return this.sessionView(state.modeId);
	}

	async listSessions(params: ListSessionsRequest): Promise<ListSessionsResponse> {
		await this.ready;
		const infos = params.cwd
			? await SessionManager.list(params.cwd)
			: await SessionManager.listAll();
		const merged = new Map<string, SessionInfo>();

		for (const info of infos) {
			merged.set(info.id, {
				sessionId: info.id,
				cwd: info.cwd,
				title: info.name || info.firstMessage || undefined,
				updatedAt: info.modified.toISOString(),
			});
		}

		for (const state of this.sessions.values()) {
			if (params.cwd && state.cwd !== params.cwd) continue;
			if (!merged.has(state.sessionId)) {
				merged.set(state.sessionId, {
					sessionId: state.sessionId,
					cwd: state.cwd,
					title: state.title,
					updatedAt: new Date().toISOString(),
				});
			}
		}

		return {
			sessions: Array.from(merged.values()),
		};
	}

	async authenticate(_params: AuthenticateRequest): Promise<AuthenticateResponse | void> {
		await this.ready;
		return;
	}

	async prompt(params: PromptRequest): Promise<PromptResponse> {
		await this.ready;
		const sessionState = this.requireSession(params.sessionId);
		await this.activateSession(sessionState);

		sessionState.abortController?.abort();
		sessionState.abortController = new AbortController();

		const userText = params.prompt
			.flatMap((block) => "text" in block && typeof block.text === "string" ? [block.text] : [])
			.join("\n");

		if (await this.handleBuiltinSlashCommand(params.sessionId, sessionState, userText)) {
			return { stopReason: "end_turn" };
		}

		const unsubscribe = this.session.subscribe((event) => {
			this.mapEventToAcp(params.sessionId, event);
		});

		try {
			if (!(await this.session.tryExecuteExtensionCommand(userText))) {
				// @ts-expect-error - source is for internal use
				await this.session.prompt(userText, { source: "acp" });
			}
			await this.emitSessionMetadata(sessionState);
			return { stopReason: "end_turn" };
		} catch (error) {
			if (sessionState.abortController.signal.aborted) {
				return { stopReason: "cancelled" };
			}
			const message = error instanceof Error ? error.message : String(error);
			process.stderr.write(`[error] ${message}\n`);
			await this.sendAssistantText(params.sessionId, `Command failed: ${message}`);
			return { stopReason: "end_turn" };
		} finally {
			unsubscribe();
			sessionState.abortController = null;
		}
	}

	async cancel(params: CancelNotification): Promise<void> {
		await this.ready;
		const sessionState = this.sessions.get(params.sessionId);
		if (sessionState) {
			await this.activateSession(sessionState);
			sessionState.abortController?.abort();
			await this.session.abort();
		}
	}

	async setSessionMode(params: SetSessionModeRequest): Promise<SetSessionModeResponse | void> {
		await this.ready;
		const sessionState = this.requireSession(params.sessionId);
		if (!ACP_MODES.some((mode) => mode.id === params.modeId)) {
			throw new Error(`Unknown ACP mode: ${params.modeId}`);
		}

		sessionState.modeId = params.modeId as AcpModeId;
		sessionState.allowAllMutations = false;
		sessionState.rejectAllMutations = false;

		await this.activateSession(sessionState);
		await this.update(params.sessionId, {
			sessionUpdate: "current_mode_update",
			currentModeId: sessionState.modeId,
		});
		return {};
	}

	async unstable_setSessionModel(
		params: SetSessionModelRequest,
	): Promise<SetSessionModelResponse | void> {
		await this.ready;
		const sessionState = this.requireSession(params.sessionId);
		await this.activateSession(sessionState);

		const model = this.parseAcpModelId(params.modelId);
		if (!model) {
			throw new Error(`Unknown model: ${params.modelId}`);
		}

		await this.session.setModel(model);
		await this.emitSessionMetadata(sessionState);
		return {};
	}

	private requireSession(sessionId: string): AcpSessionState {
		const state = this.sessions.get(sessionId);
		if (!state) {
			throw new Error(`Session ${sessionId} not found`);
		}
		return state;
	}

	private registerSession(
		info: Pick<AcpSessionState, "sessionId" | "sessionFile" | "cwd" | "title">,
		previous?: AcpSessionState,
	): AcpSessionState {
		const state: AcpSessionState = {
			...info,
			modeId: previous?.modeId ?? "ask",
			abortController: null,
			allowAllMutations: previous?.allowAllMutations ?? false,
			rejectAllMutations: previous?.rejectAllMutations ?? false,
		};
		this.sessions.set(state.sessionId, state);
		return state;
	}

	private getCurrentSessionTitle(): string | undefined {
		return (
			this.session.sessionManager.getSessionName() ||
			this.session.agent.state.messages.find((message) => message.role === "user")
				? getMessageText(
						this.session.agent.state.messages.find((message) => message.role === "user") as AgentMessage,
					).slice(0, 80)
				: undefined
		);
	}

	private async findSessionInfo(sessionId: string, cwd: string) {
		const existing = this.sessions.get(sessionId);
		if (existing?.sessionFile) {
			return {
				id: existing.sessionId,
				path: existing.sessionFile,
				cwd: existing.cwd,
				name: existing.title,
				firstMessage: "",
			};
		}

		const cwdSessions = await SessionManager.list(cwd);
		const direct = cwdSessions.find((info) => info.id === sessionId);
		if (direct) return direct;

		const allSessions = await SessionManager.listAll();
		return allSessions.find((info) => info.id === sessionId);
	}

	private async findSessionByQuery(query: string, cwd: string) {
		const trimmed = query.trim().toLowerCase();
		if (!trimmed) return undefined;

		const cwdSessions = await SessionManager.list(cwd);
		const allSessions = await SessionManager.listAll();
		const seen = new Set<string>();
		return [...cwdSessions, ...allSessions].find((info) => {
			if (seen.has(info.id)) return false;
			seen.add(info.id);
			const title = (info.name || info.firstMessage || "").toLowerCase();
			return info.id.toLowerCase().startsWith(trimmed) || title.includes(trimmed);
		});
	}

	private sessionView(currentModeId: AcpModeId): { models: SessionModelState; modes: SessionModeState } {
		const models = this.session.modelRegistry.getAvailable();
		const current = this.session.model;
		const availableModels = models.map((model) => ({
			modelId: this.toAcpModelId(model),
			name: model.name || this.toAcpModelId(model),
			description: `${model.provider} / ${model.id}`,
		}));
		const currentModelId = current ? this.toAcpModelId(current) : availableModels[0]?.modelId ?? "unknown/unknown";
		return {
			models: { availableModels, currentModelId },
			modes: { availableModes: ACP_MODES, currentModeId },
		};
	}

	private toAcpModelId(model: Model<any>): string {
		return `${model.provider}/${model.id}`;
	}

	private parseAcpModelId(modelId: string): Model<any> | undefined {
		const slashIndex = modelId.indexOf("/");
		if (slashIndex === -1) return undefined;
		const provider = modelId.slice(0, slashIndex);
		const id = modelId.slice(slashIndex + 1);
		return this.session.modelRegistry.find(provider, id);
	}

	private update(sessionId: string, update: acp.SessionUpdate): Promise<void> {
		return this.connection.sessionUpdate({ sessionId, update });
	}

	private sendChunk(
		sessionId: string,
		sessionUpdate: "agent_message_chunk" | "agent_thought_chunk" | "user_message_chunk",
		text: string,
	): Promise<void> {
		return this.update(sessionId, { sessionUpdate, content: { type: "text", text }, messageId: randomUUID() });
	}

	private async emitAvailableCommands(sessionId: string): Promise<void> {
		await this.update(sessionId, {
			sessionUpdate: "available_commands_update",
			availableCommands: buildAcpAvailableCommands(this.session.getSlashCommands()),
		});
	}

	private async emitSessionMetadata(state: AcpSessionState): Promise<void> {
		state.title = this.getCurrentSessionTitle() ?? state.title;
		await this.update(state.sessionId, {
			sessionUpdate: "session_info_update",
			title: state.title ?? null,
			updatedAt: new Date().toISOString(),
		});
	}

	private scheduleSessionBootstrap(
		sessionId: string,
		options: { replayHistory?: boolean } = {},
	): void {
		deferAcpNotification(async () => {
			const state = this.sessions.get(sessionId);
			if (!state) return;
			await this.emitSessionMetadata(state);
			await this.emitAvailableCommands(sessionId);
			if (options.replayHistory) {
				await this.replayHistory(sessionId);
			}
		});
	}

	private async replayHistory(sessionId: string): Promise<void> {
		for (const message of this.session.agent.state.messages) {
			if (message.role !== "user" && message.role !== "assistant") continue;
			const text = getMessageText(message);
			if (!text.trim()) continue;

			const kind = message.role === "user" ? "user_message_chunk" : "agent_message_chunk";
			await this.sendChunk(sessionId, kind, text);
		}
	}

	private async activateSession(state: AcpSessionState): Promise<void> {
		await this.ensureWorkspaceSession(state.cwd);
		const currentFile = this.session.sessionManager.getSessionFile();
		if (state.sessionFile && state.sessionFile !== currentFile) {
			const switched = await this.session.switchSession(state.sessionFile);
			if (!switched) {
				throw new Error(`Failed to switch to session ${state.sessionId}`);
			}
			// Re-emit session_ready after switching so extensions rebuild
			// memory/soul/presence context against the freshly loaded history.
			await this.session.extensionRunner?.emit({ type: "session_ready" });
		}
		await this.applySessionMode(state);
	}

	private async bindSession(session: AgentSession): Promise<void> {
		await session.bindExtensions(this.extensionBindings);
		// Mirror interactive-mode: emit session_ready so memory/soul/presence/
		// interview extensions can install per-session state and inject context
		// into the system prompt. Without this, ACP loses memory continuity.
		await session.extensionRunner?.emit({ type: "session_ready" });
	}

	private async ensureWorkspaceSession(cwd: string): Promise<void> {
		if (!cwd || this.session.cwd === cwd || !this.createSessionForCwd) {
			return;
		}

		await this.session.extensionRunner?.emit({ type: "session_shutdown" });
		const nextSession = await this.createSessionForCwd(cwd);
		this.session = nextSession;
		await this.bindSession(nextSession);
	}

	private async handleBuiltinSlashCommand(
		sessionId: string,
		state: AcpSessionState,
		text: string,
	): Promise<boolean> {
		const trimmed = text.trim();
		if (!trimmed.startsWith("/")) return false;
		// Unsupported builtins match case-insensitively. Dispatch requires the original
		// spelling and a literal space before arguments, including for extension fallback.
		const commandName = normalizeAcpCommandName(trimmed.split(/\s+/, 1)[0] ?? "").toLowerCase();
		const [command] = trimmed.split(" ", 1);
		const arg = trimmed.slice(command.length).trim();
		let response: string;
		if (commandName && !isAdvertisableAcpCommand(commandName)) {
			response = `/${commandName} is not supported in ACP clients like Zed yet. Use the terminal Catui UI for this command.`;
		} else if (trimmed === "/new") {
			await this.session.newSession();
			state.sessionFile = this.session.sessionManager.getSessionFile();
			state.title = this.getCurrentSessionTitle();
			await this.emitSessionMetadata(state);
			response = "Started a new session.";
		} else if (trimmed === "/reload") {
			await this.session.reload();
			await this.activateSession(state);
			await this.emitAvailableCommands(sessionId);
			response = "Reloaded extensions, skills, prompts, and themes.";
		} else if (trimmed === "/session") {
			response = this.sessionSummary();
		} else if (trimmed === "/usage") {
			response = this.usageSummary();
		} else if (command === "/name") {
			if (arg) {
				this.session.sessionManager.appendSessionInfo(arg);
				state.title = arg;
				await this.emitSessionMetadata(state);
				response = `Session name set to "${arg}".`;
			} else {
				response = `Current session name: ${this.session.sessionManager.getSessionName() || "(unnamed)"}`;
			}
		} else if (trimmed === "/resume") {
			const sessions = await SessionManager.list(state.cwd);
			const summary = sessions
				.slice(0, 10)
				.map((info) => `- ${info.id} | ${info.name || info.firstMessage || "(untitled)"}`)
				.join("\n");
			response = summary
				? `Recent sessions for this workspace:\n${summary}\n\nUse /resume <session-id-or-title>.`
				: "No saved sessions were found for this workspace.";
		} else if (command === "/resume") {
			const target = await this.findSessionByQuery(arg, state.cwd);
			if (!target) {
				response = `No saved session matched "${arg}". Use /resume with no arguments to list recent sessions.`;
			} else if (!(await this.session.switchSession(target.path))) {
				response = `Failed to load session ${target.id}.`;
			} else {
				state.sessionFile = target.path;
				state.cwd = target.cwd;
				state.title = target.name || target.firstMessage || state.title;
				await this.emitSessionMetadata(state);
				await this.emitAvailableCommands(sessionId);
				response = `Resumed session ${target.id}${state.title ? ` (${state.title})` : ""}. Future turns now use that saved conversation context.`;
			}
		} else if (command === "/thinking") {
			response = this.thinkingCommand(arg.toLowerCase());
		} else if (command === "/agent-loop") {
			response = this.loopCommand(arg.toLowerCase());
		} else if (command === "/model") {
			const model = this.findExactModelMatch(arg);
			if (model) {
				await this.session.setModel(model);
				response = `Model switched to ${this.toAcpModelId(model)}.`;
			} else {
				response = this.modelSummary(arg);
			}
		} else if (command === "/compact") {
			const result = await this.session.compact(arg || undefined);
			response = `Compaction completed.\nFirst kept entry: ${result.firstKeptEntryId}\nTokens before: ${result.tokensBefore}`;
		} else {
			return false;
		}

		await this.sendAssistantText(sessionId, response);
		return true;
	}

	private sessionSummary(): string {
		const stats = this.session.getSessionStats();
		const context = this.session.getContextUsage();
		const current = this.session.model;
		const lines = [
			`Session ID: ${stats.sessionId}`,
			`Session name: ${this.session.sessionManager.getSessionName() || "(unnamed)"}`,
			`Session file: ${stats.sessionFile ?? "(in-memory)"}`,
			`Model: ${current ? this.toAcpModelId(current) : "none"}`,
			`Thinking: ${this.session.thinkingLevel}`,
			`Agent loop: ${this.session.agentLoopFramework}`,
			...formatAcpLoopResultLines(this.session.state.lastResult),
			`Messages: ${stats.totalMessages} total (${stats.userMessages} user, ${stats.assistantMessages} assistant, ${stats.toolResults} tool results)`,
			`Tool calls: ${stats.toolCalls}`,
		];
		if (context) {
			lines.push(
				`Context: ${context.tokens ?? "unknown"} / ${context.contextWindow} tokens${context.percent != null ? ` (${context.percent.toFixed(1)}%)` : ""}`,
			);
		}
		return lines.join("\n");
	}

	private usageSummary(): string {
		const stats = this.session.getSessionStats();
		return [
			"Usage summary",
			`Input tokens: ${stats.tokens.input}`,
			`Output tokens: ${stats.tokens.output}`,
			`Cache read: ${stats.tokens.cacheRead}`,
			`Cache write: ${stats.tokens.cacheWrite}`,
			`Total tokens: ${stats.tokens.total}`,
			`Estimated cost: $${stats.cost.toFixed(4)}`,
		].join("\n");
	}

	private thinkingCommand(arg: string): string {
		const levels = this.session.getAvailableThinkingLevels();
		const level = levels.find((level) => level === arg);
		if (!level) {
			const status = arg ? `Unknown thinking level: ${arg}` : `Current thinking level: ${this.session.thinkingLevel}`;
			return `${status}\nAvailable levels: ${levels.join(", ")}`;
		}
		this.session.setThinkingLevel(level);
		return `Thinking level set to ${this.session.thinkingLevel}.`;
	}

	private loopCommand(arg: string): string {
		const available = "Available frameworks: standard, weak-model-compatible";
		if (!arg) {
			return `Current agent loop: ${this.session.agentLoopFramework}\n${available}\nBoth run the unified loop (weak-model-compatible is a legacy alias).`;
		}
		switch (arg) {
			case "standard":
			case "high-intelligence":
				this.session.setAgentLoopFramework("standard");
				break;
			case "weak-model-compatible":
			case "low-intelligence":
			case "structured-adaptive":
				this.session.setAgentLoopFramework("weak-model-compatible");
				break;
			default:
				return `Unknown agent loop framework: ${arg}\n${available}`;
		}
		return `Agent loop framework set to ${this.session.agentLoopFramework} (unified loop).`;
	}

	private modelSummary(arg: string): string {
		const current = arg ? undefined : this.session.model;
		const models = this.session.modelRegistry.getAvailable();
		const query = arg.toLowerCase();
		const matches = arg
			? models.filter((model) => this.toAcpModelId(model).toLowerCase().includes(query))
			: models;
		const summary = matches
			.slice(0, arg ? 10 : 20)
			.map((model) => `- ${this.toAcpModelId(model)}`)
			.join("\n");
		if (!arg) {
			return `Current model: ${current ? this.toAcpModelId(current) : "none"}\nAvailable models:\n${summary}`;
		}
		return summary
			? `No exact model match for "${arg}". Closest matches:\n${summary}`
			: `No model match for "${arg}".`;
	}

	private findExactModelMatch(searchTerm: string): Model<any> | undefined {
		const term = searchTerm.trim().toLowerCase();
		if (!term) return undefined;

		const [first, second] = term.split("/", 2);
		const provider = second === undefined ? undefined : first.trim();
		const modelId = (second ?? first).trim();
		if (!modelId) return undefined;

		return this.session.modelRegistry.getAvailable().find((model) => {
			if (provider && model.provider.toLowerCase() !== provider) return false;
			return model.id.toLowerCase() === modelId;
		});
	}

	private async sendAssistantText(sessionId: string, text: string): Promise<void> {
		await this.sendChunk(sessionId, "agent_message_chunk", text);
	}

	private async applySessionMode(state: AcpSessionState): Promise<void> {
		const names = this.session.getAllTools().map((tool) => tool.name);
		this.session.setActiveToolsByName(
			state.modeId === "read-only" ? names.filter((name) => READ_ONLY_TOOL_NAMES.has(name)) : names,
		);
		if (state.modeId === "ask") {
			const wrapped = this.wrapToolsForAskMode(this.session.agent.state.tools, state);
			this.session.agent.setTools(wrapped);
		}
	}

	private wrapToolsForAskMode(tools: AgentTool<any>[], state: AcpSessionState): AgentTool<any>[] {
		return tools.map((tool) => {
			if (!isMutatingTool(tool)) return tool;

			return {
				...tool,
				execute: async (toolCallId, params, signal, onUpdate) => {
					await this.requestPermissionIfNeeded(state, tool, toolCallId, params);
					return tool.execute(toolCallId, params, signal, onUpdate);
				},
			};
		});
	}

	private async requestPermissionIfNeeded(
		state: AcpSessionState,
		tool: AgentTool<any>,
		toolCallId: string,
		params: unknown,
	): Promise<void> {
		if (state.allowAllMutations) return;
		if (state.rejectAllMutations) {
			throw new Error("Permission denied for mutating tools in this session.");
		}

		const options: PermissionOption[] = [
			{ optionId: "allow_once", name: "Allow once", kind: "allow_once" },
			{ optionId: "allow_always", name: "Always allow", kind: "allow_always" },
			{ optionId: "reject_once", name: "Reject once", kind: "reject_once" },
			{ optionId: "reject_always", name: "Always reject", kind: "reject_always" },
		];

		const { outcome } = await this.connection.requestPermission({
			sessionId: state.sessionId,
			options,
			toolCall: pendingToolCall(toolCallId, tool.name, params, `Run ${tool.name}`),
		});

		if (outcome.outcome === "cancelled") {
			throw new Error("Permission request was cancelled.");
		}

		switch (outcome.optionId) {
			case "allow_once":
				return;
			case "allow_always":
				state.allowAllMutations = true;
				return;
			case "reject_always":
				state.rejectAllMutations = true;
				throw new Error("Permission denied for mutating tools in this session.");
			case "reject_once":
			default:
				throw new Error("Permission denied for this tool call.");
		}
	}

	// Stream events are sent immediately. History replay and command responses await delivery.
	private mapEventToAcp(sessionId: string, event: AgentSessionEvent): void {
		switch (event.type) {
			case "message_update": {
				const sub = event.assistantMessageEvent;
				if (sub.type === "text_delta" || sub.type === "thinking_delta") {
					const kind = sub.type === "text_delta" ? "agent_message_chunk" : "agent_thought_chunk";
					void this.sendChunk(sessionId, kind, sub.delta);
				}
				break;
			}
			case "message_end":
				if (isVisibleCustomMessage(event.message)) {
					const text = getMessageText(event.message);
					if (text.trim()) void this.sendChunk(sessionId, "agent_message_chunk", text);
				}
				break;
			case "tool_execution_start":
				void this.update(sessionId, {
					sessionUpdate: "tool_call",
					...pendingToolCall(event.toolCallId, event.toolName, event.args),
				});
				break;
			case "tool_execution_update":
			case "tool_execution_end": {
				const pending = event.type === "tool_execution_update";
				const output = pending ? event.partialResult : event.result;
				void this.update(sessionId, {
					sessionUpdate: "tool_call_update",
					toolCallId: event.toolCallId,
					status: pending ? "pending" : event.isError ? "failed" : "completed",
					content: [{ type: "content", content: { type: "text", text: toolPayloadToText(output) } }],
					rawOutput: output,
				});
				break;
			}
		}
	}
}

/**
 * Run in ACP mode.
 * Listens for JSON-RPC 2.0 messages on stdin, outputs JSON-RPC responses/events on stdout.
 */
export async function runAcpMode(session: AgentSession, options: AcpModeOptions = {}): Promise<never> {
	// Set up ACP connection via stdin/stdout
	const input = Writable.toWeb(process.stdout) as WritableStream<Uint8Array>;
	const output = Readable.toWeb(process.stdin) as ReadableStream<Uint8Array>;
	const stream = acp.ndJsonStream(input, output);

	new acp.AgentSideConnection((conn) => new CatuiAgent(conn, session, options), stream);

	// Keep process alive
	return new Promise(() => {});
}

export const __testUtils = {
	buildAcpAvailableCommands,
	createAvailableCommandInput,
	deferAcpNotification,
	formatAcpLoopResultLines,
	isAdvertisableAcpCommand,
	normalizeAcpCommandName,
};
