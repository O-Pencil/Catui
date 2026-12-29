/**
 * [WHO]: RpcCommandHandler, shared response and UI envelopes, RpcServerMessage, buildRpcSlashCommands(), buildRpcSessionState(), buildRpcLoopPolicyOptions()
 * [FROM]: Depends on node:crypto, core/runtime, core/extensions-host, core/session, interactive theme, rpc-types and RpcRecovery
 * [TO]: Consumed by modes/rpc/rpc-mode.ts (stdio transport) and modes/remote/remote-server.ts (WebSocket transport)
 * [HERE]: modes/rpc/rpc-command-handler.ts - transport-agnostic RPC protocol core shared by all RPC transports
 */
import * as crypto from "node:crypto";
import { RpcRecovery } from "./rpc-recovery.js";
import type { AgentSession } from "../../core/runtime/agent-session.js";
import type { AgentSessionEvent } from "../../core/runtime/session-events.js";
import { SessionManager } from "../../core/session/session-manager.js";
import type {
	ExtensionUIContext,
	ExtensionWidgetOptions,
} from "../../core/extensions-host/index.js";
import { buildExtensionSlashCommands } from "../../core/runtime/slash-command-catalog.js";
import { inferSlashCommandCategory, type SlashCommandInfo } from "../../core/slash-commands.js";
import { type Theme, theme } from "../interactive/theme/theme.js";
import type {
	RpcCommand,
	RpcDialog,
	RpcRecoveryEvent,
	RpcExtensionUIRequest,
	RpcExtensionUIResponse,
	RpcResponse,
	RpcSessionState,
	RpcLoopPolicyOptions,
	RpcSessionListEntry,
	RpcSlashCommand,
} from "./rpc-types.js";
import type { AgentLoopPolicyOptions } from "@catui/agent-core";

type RpcSlashCommandCatalogSession = Pick<AgentSession, "extensionRunner" | "promptTemplates" | "resourceLoader">;
type UiNotification<T extends RpcExtensionUIRequest = RpcExtensionUIRequest> =
	T extends RpcDialog ? never : Omit<T, "id" | "type">;

type RpcStateSession = Pick<
	AgentSession,
	| "model"
	| "thinkingLevel"
	| "agentLoopFramework"
	| "isStreaming"
	| "isCompacting"
	| "steeringMode"
	| "followUpMode"
	| "sessionFile"
	| "sessionId"
	| "sessionName"
	| "autoCompactionEnabled"
	| "messages"
	| "pendingMessageCount"
	| "state"
>;

/** Every message a Catui RPC server pushes to a connected client (one JSON object per transport frame). */
export type RpcServerMessage =
	| RpcResponse
	| RpcRecoveryEvent
	| RpcExtensionUIRequest
	| AgentSessionEvent
	| { type: "extension_error"; extensionPath: string; event: string; error: string };

function toRpcSlashCommand(command: SlashCommandInfo): RpcSlashCommand {
	return {
		name: command.name,
		description: command.description,
		source: command.source,
		category: command.category,
		location: command.location as RpcSlashCommand["location"],
		path: command.path,
	};
}

export function buildRpcSlashCommands(session: RpcSlashCommandCatalogSession): RpcSlashCommand[] {
	if (session.extensionRunner) {
		return buildExtensionSlashCommands({
			promptTemplates: session.promptTemplates,
			resourceLoader: session.resourceLoader,
			extensionRunner: session.extensionRunner,
		}).map(toRpcSlashCommand);
	}

	return [
		...session.promptTemplates.map((template) => ({
			name: template.name,
			description: template.description,
			source: "prompt" as const,
			category: inferSlashCommandCategory(template.name, "prompt"),
			location: template.source as RpcSlashCommand["location"],
			path: template.filePath,
		})),
		...session.resourceLoader.getSkills().skills.map((skill) => ({
			name: `skill:${skill.name}`,
			description: skill.description,
			source: "skill" as const,
			category: inferSlashCommandCategory(skill.name, "skill"),
			location: skill.source as RpcSlashCommand["location"],
			path: skill.filePath,
		})),
	];
}

export function buildRpcSessionState(session: RpcStateSession): RpcSessionState {
	return {
		model: session.model,
		thinkingLevel: session.thinkingLevel,
		agentLoopFramework: session.agentLoopFramework,
		isStreaming: session.isStreaming,
		isCompacting: session.isCompacting,
		steeringMode: session.steeringMode,
		followUpMode: session.followUpMode,
		lastResult: session.state.lastResult,
		sessionFile: session.sessionFile,
		sessionId: session.sessionId,
		sessionName: session.sessionName,
		autoCompactionEnabled: session.autoCompactionEnabled,
		messageCount: session.messages.length,
		pendingMessageCount: session.pendingMessageCount,
	};
}

const loopFields = [
	"maxToolResultBatchSizeChars", "maxModelErrorRecoveryAttempts", "maxOutputTokenRecoveryAttempts",
	"outputTokenBudget", "maxStopHookContinuations", "maxToolConcurrency", "maxTurnsPerPrompt", "maxToolCallsPerPrompt",
] as const satisfies readonly (keyof RpcLoopPolicyOptions)[];

export function buildRpcLoopPolicyOptions(policy: RpcLoopPolicyOptions): Partial<AgentLoopPolicyOptions> {
	const out: Partial<AgentLoopPolicyOptions> = {};
	// Omitted fields leave the policy alone. Explicit null resets the corresponding limit.
	for (const field of loopFields) {
		if (field in policy) Object.assign(out, { [field]: policy[field] ?? undefined });
	}
	return out;
}

export interface RpcCommandHandlerOptions {
	session: AgentSession;
	/** Enable process-local recovery snapshots for authenticated reconnecting transports. */
	reconnect?: boolean;
	/**
	 * Default sink for session events, extension UI requests, and extension errors.
	 * stdio transport: stdout. Remote transport: fan-out to all connected clients.
	 */
	send: (message: RpcServerMessage) => void;
}

/**
 * Transport-agnostic RPC protocol core.
 * Owns command dispatch, session event forwarding, and extension UI bridging.
 * Transports (stdio JSON-lines, WebSocket) provide the send sinks and lifecycle.
 */
export class RpcCommandHandler {
	private readonly session: AgentSession;
	private readonly output: (message: RpcServerMessage) => void;
	private readonly recovery: RpcRecovery;
	private readonly reconnect: boolean;
	private unsubscribe?: () => void;
	private _shutdownRequested = false;
	private _bound = false;

	constructor(options: RpcCommandHandlerOptions) {
		this.session = options.session;
		this.output = options.send;
		this.reconnect = options.reconnect === true;
		this.recovery = new RpcRecovery(this.scope(), this.reconnect ? this.output : undefined);
	}

	private scope(): string {
		return JSON.stringify([this.session.cwd, this.session.sessionId, this.session.sessionFile]);
	}

	private syncScope(): void {
		this.recovery.sync(this.scope(), this.session.sessionId);
	}

	close(): void {
		this.unsubscribe?.();
		this.unsubscribe = undefined;
		this.recovery.clear();
	}

	get shutdownRequested(): boolean {
		return this._shutdownRequested;
	}

	/**
	 * Bind extensions with the protocol-backed UI context and subscribe to session events.
	 * Idempotent. Must be called before handleCommand.
	 */
	async bind(): Promise<void> {
		if (this._bound) return;
		this._bound = true;

		// Set up extensions with protocol-based UI context
		await this.session.bindExtensions({
			uiContext: this.createExtensionUIContext(),
			commandContextActions: {
				waitForIdle: () => this.session.agent.waitForIdle(),
				newSession: async (options) => {
					// Delegate to AgentSession (handles setup + agent state sync)
					const success = await this.session.newSession(options);
					this.syncScope();
					return { cancelled: !success };
				},
				fork: async (entryId) => {
					const result = await this.session.fork(entryId);
					this.syncScope();
					return { cancelled: result.cancelled };
				},
				navigateTree: async (targetId, options) => {
					const result = await this.session.navigateTree(targetId, {
						summarize: options?.summarize,
						customInstructions: options?.customInstructions,
						replaceInstructions: options?.replaceInstructions,
						label: options?.label,
					});
					return { cancelled: result.cancelled };
				},
				switchSession: async (sessionPath) => {
					const success = await this.session.switchSession(sessionPath);
					this.syncScope();
					return { cancelled: !success };
				},
				reload: async () => {
					await this.session.reload();
				},
			},
			shutdownHandler: () => {
				this._shutdownRequested = true;
			},
			onError: (err) => {
				this.output({ type: "extension_error", extensionPath: err.extensionPath, event: err.event, error: err.error });
			},
		});

		// Forward all agent events
		this.unsubscribe = this.session.subscribe((event) => {
			this.syncScope();
			this.output(event);
		});
	}

	/** Helper for dialog methods with signal/timeout support */
	private createDialogPromise<T>(
		opts: { signal?: AbortSignal; timeout?: number } | undefined,
		defaultValue: T,
		request: Record<string, unknown>,
		parseResponse: (response: RpcExtensionUIResponse) => T,
	): Promise<T> {
		if (opts?.signal?.aborted) return Promise.resolve(defaultValue);

		this.syncScope();
		const id = crypto.randomUUID();
		const dialog = { type: "extension_ui_request", id, ...request } as RpcDialog;
		return new Promise((resolve) => {
			let timeoutId: ReturnType<typeof setTimeout> | undefined;

			const cleanup = (reason: "answered" | "expired" | "cancelled") => {
				if (timeoutId) clearTimeout(timeoutId);
				opts?.signal?.removeEventListener("abort", onAbort);
				this.recovery.close(id, reason);
			};

			const onAbort = () => {
				cleanup("cancelled");
				resolve(defaultValue);
			};
			opts?.signal?.addEventListener("abort", onAbort, { once: true });

			if (opts?.timeout) {
				timeoutId = setTimeout(() => {
					cleanup("expired");
					resolve(defaultValue);
				}, opts.timeout);
			}

			this.recovery.add({
				request: dialog,
				resolve: (response: RpcExtensionUIResponse) => {
					cleanup("answered");
					resolve(parseResponse(response));
				},
				cancel: onAbort,
			});
			this.output(dialog);
		});
	}

	/**
	 * Create an extension UI context that uses the RPC protocol.
	 */
	private createExtensionUIContext(): ExtensionUIContext {
		const output = this.output;
		const notify = (body: UiNotification) => output({ type: "extension_ui_request", id: crypto.randomUUID(), ...body });
		const textValue = (r: RpcExtensionUIResponse) =>
			"cancelled" in r && r.cancelled ? undefined : "value" in r ? r.value : undefined;

		return {
			select: (title, options, opts) =>
				this.createDialogPromise(opts, undefined, { method: "select", title, options, timeout: opts?.timeout }, textValue),
			confirm: (title, message, opts) =>
				this.createDialogPromise(opts, false, { method: "confirm", title, message, timeout: opts?.timeout }, (r) =>
					"cancelled" in r && r.cancelled ? false : "confirmed" in r ? r.confirmed : false,
				),
			input: (title, placeholder, opts) =>
				this.createDialogPromise(opts, undefined, { method: "input", title, placeholder, timeout: opts?.timeout }, textValue),

			notify(message, type) {
				notify({ method: "notify", message, notifyType: type });
			},
			// RPC has no terminal input, working indicator or component factories.
			onTerminalInput() {
				return () => {};
			},
			setStatus(key, text) {
				notify({ method: "setStatus", statusKey: key, statusText: text });
			},
			setWorkingMessage(_message) {},
			setWidget(key: string, content: unknown, options?: ExtensionWidgetOptions) {
				if (content === undefined || Array.isArray(content)) {
					notify({ method: "setWidget", widgetKey: key, widgetLines: content, widgetPlacement: options?.placement });
				}
			},
			setFooter(_factory) {},
			setHeader(_factory) {},
			setTitle(title) {
				notify({ method: "setTitle", title });
			},
			async custom() {
				return undefined as never;
			},
			pasteToEditor(text) {
				this.setEditorText(text);
			},
			setEditorText(text) {
				notify({ method: "set_editor_text", text });
			},
			getEditorText(): string {
				// Synchronous method can't wait for RPC response
				// Host should track editor state locally if needed
				return "";
			},

			editor: (title, prefill) =>
				this.createDialogPromise(undefined, undefined, { method: "editor", title, prefill },
					response => "value" in response ? response.value : undefined),

			openExternalEditor: (filePath, title) =>
				this.createDialogPromise(undefined, false, { method: "openExternalEditor", title, filePath },
					response => "confirmed" in response && response.confirmed),
			setEditorComponent() {},

			get theme() {
				return theme;
			},

			getAllThemes() {
				return [];
			},

			getTheme(_name: string) {
				return undefined;
			},

			setTheme(_theme: string | Theme) {
				// Theme switching not supported in RPC mode
				return { success: false, error: "Theme switching not supported in RPC mode" };
			},

			getToolsExpanded() {
				// Tool expansion not supported in RPC mode - no TUI
				return false;
			},

			setToolsExpanded(_expanded: boolean) {
				// Tool expansion not supported in RPC mode - no TUI
			},
		};
	}

	/**
	 * Resolve a pending extension UI request. First response wins.
	 * Returns false for unknown or already-resolved request ids.
	 */
	handleExtensionUIResponse(response: RpcExtensionUIResponse): boolean {
		this.syncScope();
		return this.recovery.answer(response);
	}

	/**
	 * Handle a single command.
	 * @param send Optional per-call sink for async errors (e.g. prompt failures) so replies
	 * route back to the requesting client instead of the broadcast sink.
	 */
	async handleCommand(command: RpcCommand, send?: (message: RpcServerMessage) => void): Promise<RpcResponse> {
		this.syncScope();
		const { id, type: kind } = command;
		const replySink = send ?? this.output;
		const { session } = this;
		const reply = { id, type: "response" as const, command: kind };
		// Missing data and an explicit null are distinct on the wire.
		const ok = (data?: object | null): RpcResponse =>
			({ ...reply, success: true, ...(data === undefined ? {} : { data }) }) as RpcResponse;
		const fail = (error: string): RpcResponse => ({ ...reply, success: false, error });

		switch (kind) {
			case "prompt":
			case "steer":
			case "follow_up": {
				try {
					const claim = command.input === undefined ? undefined : this.recovery.claim(command);
					const receipt = claim?.receipt;
					const ack = () => ok(receipt && { inputId: receipt.inputId, status: receipt.status });
					if (claim?.duplicate) return ack();

					const dispatch = async () => {
						if (kind === "prompt") {
							await session.prompt(command.message, {
								images: command.images, streamingBehavior: command.streamingBehavior, source: "rpc",
							});
						} else if (kind === "steer") await session.steer(command.message, command.images);
						else await session.followUp(command.message, command.images);
					};
					const work = dispatch().then(
						() => { if (receipt) this.recovery.settle(receipt, "accepted"); },
						error => {
							if (receipt) this.recovery.settle(receipt, "failed");
							throw error;
						},
					);
					// A prompt streams after admission. Its receipt stays pending until the turn settles.
					if (kind === "prompt") void work.catch(e => replySink(fail(String(e?.message ?? e))));
					else await work;
					return ack();
				} catch (e) {
					return fail(e instanceof Error ? e.message : String(e));
				}
			}

			case "abort":
				await session.abort();
				break;
			case "new_session":
			case "switch_session": {
				const changed = kind === "new_session"
					? await session.newSession(command.parentSession ? { parentSession: command.parentSession } : undefined)
					: await session.switchSession(command.sessionPath);
				this.syncScope();
				return ok({ cancelled: !changed });
			}
			case "fork": {
				const result = await session.fork(command.entryId);
				this.syncScope();
				return ok({ text: result.selectedText, cancelled: result.cancelled });
			}
			case "get_state": {
				const state = buildRpcSessionState(session);
				if (this.reconnect) state.recovery = this.recovery.snapshot();
				return ok(state);
			}

			case "set_model": {
				const models = await session.modelRegistry.getAvailable();
				const model = models.find(m => m.provider === command.provider && m.id === command.modelId);
				if (!model) return fail(`Model not found: ${command.provider}/${command.modelId}`);
				await session.setModel(model);
				return ok(model);
			}
			case "cycle_model":
				return ok((await session.cycleModel()) || null);
			case "get_available_models":
				return ok({ models: await session.modelRegistry.getAvailable() });
			case "set_thinking_level":
				session.setThinkingLevel(command.level);
				break;
			case "cycle_thinking_level": {
				const level = session.cycleThinkingLevel();
				return ok(level ? { level } : null);
			}
			case "set_agent_loop_framework":
				session.setAgentLoopFramework(command.framework ?? undefined);
				break;
			case "set_loop_policy":
				session.setLoopPolicy(buildRpcLoopPolicyOptions(command.policy));
				break;
			case "set_steering_mode":
				session.setSteeringMode(command.mode);
				break;
			case "set_follow_up_mode":
				session.setFollowUpMode(command.mode);
				break;

			case "compact":
				return ok(await session.compact(command.customInstructions));
			case "set_auto_compaction":
				session.setAutoCompactionEnabled(command.enabled);
				break;
			case "set_auto_retry":
				session.setAutoRetryEnabled(command.enabled);
				break;
			case "abort_retry":
				session.abortRetry();
				break;
			case "bash":
				return ok(await session.executeBash(command.command));
			case "abort_bash":
				session.abortBash();
				break;

			case "get_session_stats":
				return ok(session.getSessionStats());
			case "export_html":
				return ok({ path: await session.exportToHtml(command.outputPath) });
			case "list_sessions": {
				const manager = session.sessionManager;
				const sessions = await SessionManager.list(manager.getCwd(), manager.getSessionDir());
				const entries: RpcSessionListEntry[] = sessions.map((s) => ({
					path: s.path,
					id: s.id,
					cwd: s.cwd,
					name: s.name,
					parentSessionPath: s.parentSessionPath,
					created: s.created.toISOString(),
					modified: s.modified.toISOString(),
					messageCount: s.messageCount,
					firstMessage: s.firstMessage,
				}));
				return ok({ sessions: entries });
			}
			case "get_fork_messages":
				return ok({ messages: session.getUserMessagesForForking() });
			case "get_last_assistant_text":
				return ok({ text: session.getLastAssistantText() });
			case "set_session_name": {
				const name = command.name.trim();
				if (!name) return fail("Session name cannot be empty");
				session.setSessionName(name);
				break;
			}
			case "get_messages":
				return ok({ messages: session.messages });
			case "get_commands":
				return ok({ commands: buildRpcSlashCommands(session) });
			default:
				return { ...fail(`Unknown command: ${kind}`), id: undefined };
		}
		return ok();
	}

	/**
	 * Emit session_shutdown extension hooks. Call once at transport teardown
	 * when an extension invoked the shutdown handler.
	 */
	async runShutdownHooks(): Promise<void> {
		const currentRunner = this.session.extensionRunner;
		if (currentRunner?.hasHandlers("session_shutdown")) {
			await currentRunner.emit({ type: "session_shutdown" });
		}
	}
}
