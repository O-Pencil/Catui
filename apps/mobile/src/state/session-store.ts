/**
 * [WHO]: Provides useSessionStore, scoped dialog recovery and in-memory review of unconfirmed messages
 * [FROM]: Depends on zustand, src/protocol/client, src/protocol/types
 * [TO]: Consumed by src/state/wiring.ts, src/views/* (ChatView, Transcript, SessionDrawer, ModelSheet, ExtensionDialog, Composer, Toaster)
 * [HERE]: apps/mobile/src/state/session-store.ts - mobile-side mirror of the agent session: hydrated by get_state/get_messages/get_commands snapshots, kept live by the broadcast AgentEvent stream; reconnects resync from snapshots and missed deltas self-heal at message_end/tool_execution_end boundaries (they carry full payloads)
 */
import { create } from "zustand";
import { remoteClient, type ConnectionStatus } from "../protocol/client";
import type {
	AgentMessage,
	ModelInfo,
	RpcDialog,
	RpcInputStatus,
	RpcResponse,
	RpcServerMessage,
	RpcSessionListEntry,
	RpcSessionState,
	RpcSlashCommand,
	ThinkingLevel,
} from "../protocol/types";

export interface Toast {
	id: number;
	message: string;
	kind: "info" | "warning" | "error";
}

/** Dialog requests that need an interactive answer (select/confirm/input/editor). */
export type PendingDialog = RpcDialog;

type InputKind = "prompt" | "steer" | "follow_up";
interface SentInput {
	id: string;
	text: string;
	sessionId: string;
	epoch?: string;
	status: "sending" | "checking" | "failed" | "unknown";
}

/** Per-endpoint pairing probe result (healthz fetch distinguishes network vs token failures). */
export interface PairingProbe {
	endpoint: string;
	status: "ok" | "badToken" | "unreachable";
	detail?: string;
}

interface SessionStore {
	status: ConnectionStatus;
	statusDetail?: string;
	/** True when the current target never reached "connected" (stale token / wrong address). */
	connectFailed: boolean;
	/** Pairing-failure diagnostics: one probe per candidate endpoint, run automatically on failure. */
	pairingProbes: PairingProbe[];
	probesState: "idle" | "running" | "done";
	state: RpcSessionState | null;
	/** Transcript messages (user/assistant/toolResult; custom messages filtered). */
	messages: AgentMessage[];
	commands: RpcSlashCommand[];
	sessions: RpcSessionListEntry[];
	models: ModelInfo[];
	dialogs: PendingDialog[];
	synced: boolean;
	sentInputs: SentInput[];
	widgets: Record<string, string[] | undefined>;
	toasts: Toast[];
	/** Bump to scroll transcript to bottom. */
	scrollSignal: number;
	/** One-shot composer prefill set by set_editor_text requests. */
	editorPrefill?: string;

	setStatus(status: ConnectionStatus, detail?: string): void;
	handleServerMessage(message: RpcServerMessage): void;
	resync(): Promise<void>;
	refreshSessions(): Promise<void>;
	refreshModels(): Promise<void>;
	sendPrompt(text: string): Promise<void>;
	steer(text: string): Promise<void>;
	followUp(text: string): Promise<void>;
	submitInput(kind: InputKind, text: string): Promise<void>;
	dismissInput(id: string): void;
	abort(): Promise<void>;
	switchSession(sessionPath: string): Promise<void>;
	newSession(): Promise<void>;
	setModel(provider: string, modelId: string): Promise<void>;
	setThinkingLevel(level: ThinkingLevel): Promise<void>;
	answerDialog(id: string, answer: { value?: string; confirmed?: boolean; cancelled?: true }): void;
	consumeEditorPrefill(): string | undefined;
	dismissToast(id: number): void;
}

function isTranscriptMessage(message: AgentMessage): boolean {
	return message.role === "user" || message.role === "assistant" || message.role === "toolResult";
}

/** Upsert by timestamp (streaming events reuse the message timestamp). */
function upsertMessage(messages: AgentMessage[], incoming: AgentMessage): AgentMessage[] {
	const index = messages.findIndex((m) => m.timestamp === incoming.timestamp && m.role === incoming.role);
	if (index === -1) {
		return [...messages, incoming];
	}
	const next = messages.slice();
	next[index] = incoming;
	return next;
}

let toastId = 1;
let syncGeneration = 0;

function inputId(): string {
	return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}

function settle(inputs: SentInput[], id: string, status: RpcInputStatus | "checking"): SentInput[] {
	if (status === "accepted") return inputs.filter(input => input.id !== id);
	return inputs.map(input => input.id === id && input.status !== "failed"
		? { ...input, status: status === "pending" ? "sending" : status } : input);
}

function reconcile(inputs: SentInput[], state: RpcSessionState): SentInput[] {
	const recovery = state.recovery;
	const receipts = new Map(recovery?.receipts.map(r => [r.inputId, r.status]));
	return inputs.flatMap<SentInput>(input => {
		if (input.sessionId !== state.sessionId) return [];
		const status = input.epoch === recovery?.epoch ? receipts.get(input.id) : undefined;
		if (status === "accepted") return [];
		if (status === "failed" || input.status === "failed") return [{ ...input, status: "failed" }];
		if (status === "pending") return [{ ...input, status: "sending" }];
		return [{ ...input, status: input.status === "checking" ? "unknown" : input.status }];
	});
}

export const useSessionStore = create<SessionStore>()((set, get) => ({
	status: "idle",
	connectFailed: false,
	pairingProbes: [],
	probesState: "idle",
	state: null,
	messages: [],
	commands: [],
	sessions: [],
	models: [],
	dialogs: [],
	synced: false,
	sentInputs: [],
	widgets: {},
	toasts: [],
	scrollSignal: 0,

	setStatus: (status, detail) => {
		syncGeneration++;
		set(s => ({
			status, statusDetail: detail, dialogs: [], synced: false,
			sentInputs: status === "idle" ? [] : s.sentInputs.map(input =>
				input.status === "sending" ? { ...input, status: "checking" as const } : input),
			...(status === "idle" ? { state: null, messages: [], commands: [], sessions: [], models: [],
				widgets: {}, toasts: [], editorPrefill: undefined } : {}),
		}));
	},

	handleServerMessage: (message) => {
		switch (message.type) {
			case "remote_session_changed":
				set({ state: null, dialogs: [], synced: false, sentInputs: [], messages: [], widgets: {}, editorPrefill: undefined });
				void get().resync();
				return;
			case "remote_input_settled":
				if (get().state?.recovery?.epoch === message.epoch) {
					set(s => ({ sentInputs: settle(s.sentInputs, message.inputId, message.status) }));
				}
				return;
			case "extension_ui_closed":
				set(s => ({ dialogs: s.dialogs.filter(dialog => dialog.id !== message.id) }));
				return;
			case "extension_ui_request": {
				if (message.method === "notify") {
					set((s) => ({
						toasts: [
							...s.toasts,
							{ id: toastId++, message: message.message, kind: message.notifyType ?? "info" },
						],
					}));
					return;
				}
				if (message.method === "setStatus" || message.method === "setWidget") {
					const key = message.method === "setStatus" ? message.statusKey : message.widgetKey;
					const lines = message.method === "setStatus"
						? (message.statusText ? [message.statusText] : undefined)
						: message.widgetLines;
					set((s) => ({ widgets: { ...s.widgets, [key]: lines } }));
					return;
				}
				if (message.method === "setTitle") {
					document.title = message.title;
					return;
				}
				if (message.method === "set_editor_text") {
					set({ editorPrefill: message.text });
					return;
				}
				// Interactive dialogs queue up; oldest renders first (server keeps its own timeout)
				set((s) => s.dialogs.some(dialog => dialog.id === message.id) ? s : { dialogs: [...s.dialogs, message] });
				return;
			}

			case "extension_error": {
				set((s) => ({
					toasts: [
						...s.toasts,
						{ id: toastId++, message: `Extension error (${message.event}): ${message.error}`, kind: "error" },
					],
				}));
				return;
			}

			case "message_start":
			case "message_update":
			case "message_end": {
				if (!isTranscriptMessage(message.message)) return;
				set((s) => ({
					messages: upsertMessage(s.messages, message.message),
					scrollSignal: s.scrollSignal + 1,
				}));
				return;
			}

			case "session_state_changed": {
				// Cheap local phase tracking; full state refresh happens at boundaries
				set((s) => ({
					state: s.state
						? { ...s.state, isStreaming: message.state === "running", isCompacting: message.state === "compacting" }
						: s.state,
				}));
				return;
			}

			case "agent_result":
			case "agent_end": {
				void get().resync();
				return;
			}

			case "auto_compaction_start": {
				set((s) => ({
					toasts: [...s.toasts, { id: toastId++, message: "Compacting context…", kind: "info" }],
				}));
				return;
			}

			case "sdk:mcp_ready": {
				set((s) => ({
					toasts: [...s.toasts, { id: toastId++, message: `MCP ready (${message.toolCount} tools)`, kind: "info" }],
				}));
				return;
			}

			case "response": {
				// Snapshot responses that arrive outside resync() (rare) — no-op for MVP
				return;
			}

			default:
				return;
		}
	},

	resync: async () => {
		if (!remoteClient.connected) return;
		const generation = ++syncGeneration;
		// Apply dialog state upon receiving its frame. Later answers must win even
		// while a large transcript is still arriving.
		await Promise.allSettled([
			remoteClient.send({ type: "get_state" }).then(response => {
				if (generation !== syncGeneration || !response.success || !response.data) return;
				const state = response.data as RpcSessionState;
				set(s => ({
					state, synced: true, sentInputs: reconcile(s.sentInputs, state),
					dialogs: state.recovery?.dialogs ?? (!s.state || s.state.sessionId === state.sessionId ? s.dialogs : []),
				}));
			}),
			remoteClient.send({ type: "get_messages" }).then(response => {
				if (generation !== syncGeneration || !response.success) return;
				const data = response.data as { messages?: AgentMessage[] } | undefined;
				set(s => ({ messages: (data?.messages ?? []).filter(isTranscriptMessage), scrollSignal: s.scrollSignal + 1 }));
			}),
			remoteClient.send({ type: "get_commands" }).then(response => {
				if (generation !== syncGeneration || !response.success) return;
				const data = response.data as { commands?: RpcSlashCommand[] } | undefined;
				set({ commands: data?.commands ?? [] });
			}),
		]);
	},

	refreshSessions: async () => {
		try {
			const response = await remoteClient.send<RpcResponse & { data?: { sessions: RpcSessionListEntry[] } }>({
				type: "list_sessions",
			});
			if (response.success) {
				set({ sessions: response.data?.sessions ?? [] });
			}
		} catch {
			// disconnected mid-request; drawer shows stale list
		}
	},

	refreshModels: async () => {
		try {
			const response = await remoteClient.send<RpcResponse & { data?: { models: ModelInfo[] } }>({
				type: "get_available_models",
			});
			if (response.success) {
				set({ models: response.data?.models ?? [] });
			}
		} catch {
			// ignore
		}
	},

	sendPrompt: text => get().submitInput("prompt", text),
	steer: text => get().submitInput("steer", text),
	followUp: text => get().submitInput("follow_up", text),
	dismissInput: id => set(s => ({ sentInputs: s.sentInputs.filter(input => input.id !== id) })),

	submitInput: async (type, text) => {
		const { state, synced } = get();
		if (!state || !synced) return;
		const epoch = state.recovery?.epoch;
		const id = inputId();
		const input = epoch ? { epoch, inputId: id } : undefined;
		set(s => ({ sentInputs: [...s.sentInputs, { id, text, epoch, sessionId: state.sessionId, status: "sending" }] }));
		try {
			const response = await remoteClient.send({ type, message: text, input });
			const receipt = response.success ? response.data as { status?: RpcInputStatus } | undefined : undefined;
			set(s => ({ sentInputs: settle(s.sentInputs, id, response.success ? receipt?.status ?? "accepted" : "failed") }));
		} catch {
			set(s => ({ sentInputs: settle(s.sentInputs, id, "checking") }));
			if (remoteClient.connected) void get().resync();
		}
	},

	abort: async () => {
		try {
			await remoteClient.send({ type: "abort" });
		} catch {
			// ignore
		}
	},

	switchSession: async (sessionPath) => {
		try {
			await remoteClient.send({ type: "switch_session", sessionPath });
			await get().resync();
			await get().refreshSessions();
		} catch (e) {
			set((s) => ({
				toasts: [...s.toasts, { id: toastId++, message: `Switch failed: ${(e as Error).message}`, kind: "error" }],
			}));
		}
	},

	newSession: async () => {
		try {
			await remoteClient.send({ type: "new_session" });
			set({ messages: [] });
			await get().resync();
			await get().refreshSessions();
		} catch (e) {
			set((s) => ({
				toasts: [...s.toasts, { id: toastId++, message: `New session failed: ${(e as Error).message}`, kind: "error" }],
			}));
		}
	},

	setModel: async (provider, modelId) => {
		try {
			await remoteClient.send({ type: "set_model", provider, modelId });
			await get().resync();
		} catch (e) {
			set((s) => ({
				toasts: [...s.toasts, { id: toastId++, message: `Model switch failed: ${(e as Error).message}`, kind: "error" }],
			}));
		}
	},

	setThinkingLevel: async (level) => {
		try {
			await remoteClient.send({ type: "set_thinking_level", level });
			await get().resync();
		} catch {
			// ignore
		}
	},

	answerDialog: (id, answer) => {
		if (!get().synced || !remoteClient.connected || !get().dialogs.some(dialog => dialog.id === id)) return;
		set((s) => ({ dialogs: s.dialogs.filter((dialog) => dialog.id !== id) }));
		if (answer.cancelled) {
			remoteClient.sendRaw({ type: "extension_ui_response", id, cancelled: true });
		} else if (answer.confirmed !== undefined) {
			remoteClient.sendRaw({ type: "extension_ui_response", id, confirmed: answer.confirmed });
		} else if (answer.value !== undefined) {
			remoteClient.sendRaw({ type: "extension_ui_response", id, value: answer.value });
		}
	},

	consumeEditorPrefill: () => {
		const prefill = get().editorPrefill;
		if (prefill !== undefined) {
			set({ editorPrefill: undefined });
		}
		return prefill;
	},

	dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((toast) => toast.id !== id) })),
}));
