/**
 * [WHO]: grubExtension registers /grub and /verify, task recovery, ordinary format and edit feedback, behavior checks and manual review
 * [FROM]: Catui extension API, TUI and events, shared check receipts, Grub controller, dispatch, contract observers, public failure feedback, prompts, parsing, persistence and formatting
 * [TO]: Auto-loaded by builtin-extensions.ts as a default extension
 * [HERE]: extensions/builtin/grub/index.ts - owner snapshot/remote command contract and durable lifecycle; GrubDispatch owns iteration prompts, abort and continuation
 */

import type { AgentMessage } from "@catui/agent-core";
import { Box, Container, Spacer, Text } from "@catui/tui";
import type { ExtensionAPI, ExtensionCommandContext } from "../../../core/extensions-host/types.js";
import { getLocale, type Locale } from "../../../core/platform/i18n/index.js";
import type { EventBus } from "../../../core/runtime/event-bus.js";
import { CheckRecorder } from "../../shared/check-receipt.js";
import { contractSummary } from "./verification/verification.js";
import { PublicFailure } from "./verification/conditions/counterexample.js";
import { CodingVerification } from "./verification/coding.js";
import { ContractRun } from "./verification/observation.js";
import { contractSystem } from "./verification/prompts.js";
import { GrubController } from "./grub-controller.js";
import { GrubDispatch } from "./grub-dispatch.js";
import {
	describeTaskState,
	formatStatusJson,
	formatSnapshot,
	formatTaskState,
} from "./grub-format.js";
import { ensureHarnessArtifacts } from "./grub-harness.js";
import { detectGrubLocale, grubText, languageName, type GrubLocale } from "./grub-i18n.js";
import { buildGrubHelp, getGrubArgumentCompletions, getVerifyCompletions, parseGrubCommand } from "./grub-parser.js";
import { discoverActiveTasks, pruneStale } from "./grub-persistence.js";
import { buildGrubCodingPrompt, buildGrubInitializerPrompt } from "./grub-prompts.js";
import { resolveGrubTurn } from "./grub-turn.js";
import type { GrubTaskState } from "./grub-types.js";

const GRUB_CUSTOM_TYPE = "grub";
let currentGrubLocale: GrubLocale = "en";

const controllersByBus = new WeakMap<EventBus, GrubController>();
const notifyByBus = new WeakMap<EventBus, (msg: string, type?: "info" | "warning" | "error") => void>();

function getController(bus: EventBus): GrubController {
	let controller = controllersByBus.get(bus);
	if (!controller) {
		controller = new GrubController();
		controllersByBus.set(bus, controller);
	}
	return controller;
}

function notify(bus: EventBus, message: string, type: "info" | "warning" | "error" = "info"): void {
	notifyByBus.get(bus)?.(message, type);
}

function getActiveLocale(): GrubLocale {
	return currentGrubLocale;
}

function localeFromSettings(ctx: Pick<ExtensionCommandContext, "getSettings">): GrubLocale {
	const locale = ctx.getSettings().locale;
	return locale === "zh" || locale === "en" ? locale : getLocale();
}

function localeForTask(task: GrubTaskState | undefined): GrubLocale {
	return task?.locale ?? getActiveLocale();
}

function publishGrubUpdate(
	api: ExtensionAPI,
	bus: EventBus,
	message: string,
	type: "info" | "warning" | "error" = "info",
): void {
	api.appendEntry(GRUB_CUSTOM_TYPE, { message, timestamp: Date.now() });
	notify(bus, message, type);
	api.sendMessage({
		customType: GRUB_CUSTOM_TYPE,
		content: message,
		display: true,
		details: { message, level: type, timestamp: Date.now() },
	});
}

function extractAssistantText(message: AgentMessage | undefined): string {
	if (!message || (message as { role?: string }).role !== "assistant") return "";
	const content = (message as { content?: unknown }).content;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.filter(
			(part): part is { type: "text"; text: string } =>
				typeof part === "object" &&
				part !== null &&
				"type" in part &&
				(part as { type?: unknown }).type === "text" &&
				typeof (part as { text?: unknown }).text === "string",
		)
		.map((part) => part.text)
		.join("\n");
}

function extractUserText(message: AgentMessage | undefined): string {
	if (!message || (message as { role?: string }).role !== "user") return "";
	const content = (message as { content?: unknown }).content;
	if (typeof content === "string") return content;
	if (!Array.isArray(content)) return "";
	return content
		.filter(
			(part): part is { type: "text"; text: string } =>
				typeof part === "object" &&
				part !== null &&
				"type" in part &&
				(part as { type?: unknown }).type === "text" &&
				typeof (part as { text?: unknown }).text === "string",
		)
		.map((part) => part.text)
		.join("\n");
}

function getLastAssistantMessage(messages: AgentMessage[]): AgentMessage | undefined {
	for (let i = messages.length - 1; i >= 0; i -= 1) {
		if ((messages[i] as { role?: string }).role === "assistant") {
			return messages[i];
		}
	}
	return undefined;
}

function resumeSummary(task: GrubTaskState): string {
	const text = grubText(task.locale ?? "en");
	return [
		text.resumeSummary(task.id, task.currentIteration, describeTaskState(task.status, task.phase, task.awaitingTurn, task.locale)),
		`${text.goal}: ${task.goal}`,
		text.resumeHint,
	].join("\n");
}

export default async function grubExtension(api: ExtensionAPI) {
	const bus = api.events;
	const controller = getController(bus);
	const coding = new CodingVerification(api.cwd);
	let checks: CheckRecorder | undefined;
	let failure: PublicFailure | undefined;
	const resetFeedback = () => {
		coding.reset();
		failure = undefined;
	};
	let verificationRun: ContractRun | undefined;
	api.supervision?.registerSnapshot("grub", () => controller.getState());
	const dispatch = new GrubDispatch(api, controller, () => {
		const task = controller.getActiveTask()!;
		publishGrubUpdate(api, bus, grubText(task.locale).startingIteration(task.currentIteration, task.id), "info");
	});

	// Opportunistic cleanup of long-abandoned harnesses (best effort).
	try {
		pruneStale(api.cwd);
	} catch {
		// ignore
	}

	api.registerMessageRenderer(GRUB_CUSTOM_TYPE, (message, _options, theme) => {
		const text =
			typeof message.content === "string"
				? message.content
				: message.content
						.filter((part): part is { type: "text"; text: string } => part.type === "text")
						.map((part) => part.text)
						.join("\n");

		const box = new Box(1, 1, (value) => theme.bg("customMessageBg", value));
		box.addChild(new Text(theme.fg("dim", text), 0, 0));

		const container = new Container();
		container.addChild(new Spacer(1));
		container.addChild(box);
		return container;
	});

	api.on("session_start", () => {
		resetFeedback();
		if (controller.hasActiveTask()) return;
		const active = discoverActiveTasks(api.cwd);
		if (active.length === 0) return;
		const persisted = active[0];
		try {
			controller.adoptResumedTask(persisted.task);
			currentGrubLocale = persisted.task.locale ?? getLocale();
			publishGrubUpdate(api, bus, resumeSummary(persisted.task), "info");
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			publishGrubUpdate(api, bus, grubText(persisted.task.locale ?? getLocale()).failedResume(persisted.task.id, message), "warning");
		}
	});

	api.on("session_switch", resetFeedback);
	api.on("session_fork", resetFeedback);
	api.on("session_tree", resetFeedback);
	api.on("session_shutdown", () => {
		resetFeedback();
		checks = undefined;
		verificationRun = undefined;
		dispatch.cancel();
		// Persist is already called on every state transition; we only need to
		// unbind the in-memory bindings so a future session starts fresh.
		controllersByBus.delete(bus);
		notifyByBus.delete(bus);
	});

	api.on("before_agent_start", (event) => {
		if (!dispatch.accepts(event.prompt)) {
			const instructions = coding.begin(event.prompt);
			return instructions ? { appendSystemPrompt: instructions } : undefined;
		}
		dispatch.begin(event.prompt);
		const task = controller.getActiveTask();
		const phase = task?.phase ?? "execution";
		checks = phase === "execution" && !task?.manual ? new CheckRecorder(api.cwd, true) : undefined;
		failure = checks ? new PublicFailure() : undefined;
		verificationRun = task?.contract ? new ContractRun(task, api.cwd) : undefined;
		if (task?.contract && task.contract.kind !== "checks") return { appendSystemPrompt: contractSystem(task) };
		const locale = localeForTask(task);
		return {
			appendSystemPrompt: phase === "initializer" ? buildGrubInitializerPrompt(locale) : buildGrubCodingPrompt(locale),
		};
	});

	api.on("tool_execution_start", event => {
		if (!dispatch.ownsRun) return coding.start(event);
		failure?.start(event);
		if (event.toolName !== "bash") return;
		checks?.start(event.toolCallId, event.args);
		verificationRun?.start(event.toolCallId, event.args);
	});
	api.on("tool_result", event => {
		if (!dispatch.ownsRun) return coding.observe(event);
		failure?.observe(event);
		if (event.toolName !== "bash") return;
		checks?.observe(event.toolCallId, event.input, event.isError);
		verificationRun?.observe(event.toolCallId, event.input, event.isError);
	});
	api.on("tool_execution_end", event => {
		if (!dispatch.ownsRun) return coding.finish(event);
		if (event.toolName !== "bash") return;
		checks?.finish(event.toolCallId, event.result, event.isError);
		verificationRun?.finish(event.toolCallId, event.result, event.isError, checks?.receipt);
	});

	api.on("input", (event) => {
		coding.acceptInput(event.text, event.source);
		failure = undefined;
		if (event.source !== "extension" || !event.text.startsWith("[GRUB:")) return;
		if (!dispatch.accepts(event.text)) return { action: "handled" };
		return { action: "continue" };
	});

	api.on("context", (event) => {
		const lastMessage = event.messages[event.messages.length - 1];
		if (lastMessage?.role === "toolResult") {
			// Attach feedback to an existing request only. Leave saved tool results untouched.
			const text = dispatch.ownsRun ? failure?.take(lastMessage) : coding.takeReminder(lastMessage);
			if (text) {
				const reminder = { type: "text" as const, text };
				return { messages: [...event.messages.slice(0, -1), { ...lastMessage, content: [...lastMessage.content, reminder] }] };
			}
		}
		const lastUserText = extractUserText(lastMessage);
		if (!lastUserText.startsWith("[GRUB:")) return;
		if (controller.isGrubPrompt(lastUserText)) return;
		return { messages: event.messages.slice(0, -1) };
	});

	api.on("agent_result", (event) => {
		// Only fold into the running grub task. Stale events after the task has
		// already terminated would otherwise pollute the next run.
		const taskId = dispatch.takeResultTask();
		if (!taskId) {
			if (event.stopReason === "aborted" || event.stopReason === "error") coding.abort();
			return;
		}
		controller.accumulateRunResult({
			turnCount: event.turnCount,
			toolCallCount: event.toolCallCount,
			durationMs: event.durationMs,
			usage: event.usage,
		}, taskId);
		if (event.stopReason === "aborted") {
			const hadActiveTask = controller.hasActiveTask();
			const locale = controller.getActiveTask()?.locale ?? currentGrubLocale;
			if (hadActiveTask) {
				dispatch.pause("Paused after cancellation. Use /grub resume to continue.");
				publishGrubUpdate(api, bus, grubText(locale).protocolExit, "info");
			}
		}
	});

	api.on("agent_abort", () => {
		coding.abort();
		failure = undefined;
		checks = undefined;
		verificationRun = undefined;
		const hadActiveTask = controller.hasActiveTask();
		const locale = controller.getActiveTask()?.locale ?? currentGrubLocale;
		if (hadActiveTask) {
			dispatch.pause("Paused by user. Use /grub resume to continue.");
			publishGrubUpdate(api, bus, grubText(locale).protocolExit, "info");
		}
	});
	api.on("agent_end", (event, ctx) => {
		failure = undefined;
		if (!dispatch.end()) {
			const result = coding.end(() => {
				const last = event.messages.at(-1);
				if (last?.role === "assistant" && last.stopReason === "stop") return extractAssistantText(last);
			});
			if (result && ctx.hasUI) ctx.ui.notify(result.message, result.warning ? "warning" : "info");
			dispatch.flush(ctx.hasPendingMessages());
			return;
		}
		const activeTask = controller.getActiveTask();
		if (!activeTask?.awaitingTurn) return;
		controller.recordCheck(activeTask.id, checks?.receipt);
		controller.recordProof(activeTask.id, verificationRun?.result());
		verificationRun = undefined;
		checks = undefined;
		currentGrubLocale = activeTask.locale;

		const assistantText = extractAssistantText(getLastAssistantMessage(event.messages));
		const turn = resolveGrubTurn(controller, assistantText);
		for (const update of turn.events) {
			publishGrubUpdate(api, bus, update.message, update.level);
		}
		if (turn.dispatchNext) dispatch.request(ctx.hasPendingMessages());
		else dispatch.cancel();
	});

	const prepareTask = (task: GrubTaskState): boolean => {
		try {
			ensureHarnessArtifacts(task);
			currentGrubLocale = task.locale;
			return true;
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			if (controller.getActiveTask()?.id === task.id) {
				controller.stop(message, "failed");
				dispatch.cancel();
			}
			publishGrubUpdate(api, bus, `${grubText(task.locale).prefix} ${message}`, "error");
			return false;
		}
	};

	const handleGrubCommand = async (args: string, ctx: ExtensionCommandContext) => {
		if (ctx.ui.notify) {
			notifyByBus.set(bus, ctx.ui.notify.bind(ctx.ui));
		}

		const parsed = parseGrubCommand(args);
		const settingsLocale = localeFromSettings(ctx);
		if (parsed.type === "help") {
			const text = grubText(settingsLocale);
			const reason = parsed.reason === "empty" ? text.missingGoal : parsed.reason;
			publishGrubUpdate(api, bus, buildGrubHelp(reason, settingsLocale), "warning");
			return;
		}

		if (parsed.type === "status") {
			const state = controller.getState();
			if (parsed.json) {
				publishGrubUpdate(api, bus, formatStatusJson(state), "info");
				return;
			}
			const message = state.active
				? formatTaskState(state.active)
				: state.lastTerminal
					? formatSnapshot(state.lastTerminal)
					: `${grubText(settingsLocale).prefix} ${grubText(settingsLocale).noStarted}`;
			publishGrubUpdate(api, bus, message, "info");
			return;
		}

		if (parsed.type === "verify") {
			const task = controller.getActiveTask();
			if (ctx.supervised || !ctx.hasUI || !task?.manual || !task.awaitingReview) {
				publishGrubUpdate(api, bus, "A pending manual review and a local interactive session are required.", "warning");
				return;
			}
			const details = task.featureListBaseline?.features.map(f => `${f.id} · ${f.description}\n${f.evidence}`).join("\n");
			const accepted = await ctx.ui.confirm("Accept this work without an automated check?",
				[task.goal, task.awaitingReview, details, task.featureListPath].join("\n"));
			if (!accepted) return;
			const snapshot = controller.confirmReview(task.id, task.awaitingReview);
			if (!snapshot) {
				publishGrubUpdate(api, bus, "Review expired. Run /grub resume to refresh the work and evidence.", "warning");
				return;
			}
			dispatch.cancel();
			publishGrubUpdate(api, bus, formatSnapshot(snapshot), "info");
			return;
		}

		if (parsed.type === "stop") {
			const activeTask = controller.getActiveTask();
			const locale = localeForTask(activeTask);
			const text = grubText(locale);
			if (!activeTask) {
				publishGrubUpdate(api, bus, `${text.prefix} ${text.noActiveRunning}`, "warning");
				return;
			}

			const ownsRun = dispatch.ownsRun;
			controller.stop(locale === "zh" ? "用户请求停止。" : "Stopped by user request.", "stopped");
			dispatch.cancel();
			if (ownsRun && !ctx.isIdle()) {
				ctx.abort();
			}
			publishGrubUpdate(api, bus, `${text.stopped(activeTask.id)}\n${text.protocolExit}`, "info");
			return;
		}

		if (parsed.type === "resume") {
			let activeTask = controller.getActiveTask();
			if (activeTask?.awaitingTurn) return;
			let locale = localeForTask(activeTask);
			if (!activeTask) {
				const persisted = discoverActiveTasks(ctx.cwd, true);
				if (persisted.length === 0) {
					publishGrubUpdate(api, bus, `${grubText(settingsLocale).prefix} ${grubText(settingsLocale).noPersisted}`, "warning");
					return;
				}
				try {
					activeTask = controller.adoptResumedTask(persisted[0].task, true);
					locale = activeTask.locale ?? settingsLocale;
				} catch (error) {
					const message = error instanceof Error ? error.message : String(error);
					publishGrubUpdate(api, bus, grubText(settingsLocale).failedAdopt(message), "error");
					return;
				}
			}
			if (!prepareTask(activeTask)) return;
			publishGrubUpdate(api, bus, grubText(locale).resuming(activeTask.id), "info");
			dispatch.claim();
			dispatch.request(ctx.hasPendingMessages());
			return;
		}

		try {
			const locale = detectGrubLocale(parsed.goal, settingsLocale);
			const task = controller.start(parsed.goal, ctx.cwd, {
				kind: parsed.kind,
				spec: parsed.spec,
				manual: parsed.manual,
				maxIterations: parsed.maxIterations,
				maxConsecutiveFailures: parsed.maxConsecutiveFailures,
				locale,
			});
			if (!prepareTask(task)) return;
			const text = grubText(locale);
			publishGrubUpdate(
				api,
				bus,
				[
					text.startedTask(task.id),
					`${text.goal}: ${task.goal}`,
					`${text.savedIn}: ${task.harnessDirectory}`,
					task.contract ? contractSummary(task.contract) : text.initPhase,
					text.safetyLimits(task.maxIterations, task.maxConsecutiveFailures),
					`Language: ${languageName(locale)}`,
				].join("\n"),
				"info",
			);
			dispatch.claim();
			dispatch.request(ctx.hasPendingMessages());
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			publishGrubUpdate(api, bus, `${grubText(settingsLocale).prefix} ${message}`, "error");
		}
	};

	api.supervision?.registerTaskSource?.("grub", ctx => {
		const { active, lastTerminal } = controller.getState();
		const task = active ?? lastTerminal;
		const saved = discoverActiveTasks(ctx.cwd, true)
			.filter(record => record.task.id !== task?.id)
			.map(({ task: persisted }) => ({
				id: persisted.id, title: persisted.goal, status: persisted.status === "running" ? "paused" : persisted.status,
				detail: `${persisted.phase} · ${persisted.currentIteration}/${persisted.maxIterations}`,
				actions: {
					inspect: () => publishGrubUpdate(api, bus, formatTaskState(persisted), "info"),
					...(!active && { resume: async () => {
						const current = discoverActiveTasks(ctx.cwd, true).find(record => record.task.id === persisted.id)?.task;
						if (controller.hasActiveTask() || current?.updatedAt !== persisted.updatedAt) {
							throw new Error("Grub task changed. Refresh the task list.");
						}
						controller.adoptResumedTask(current, true);
						await handleGrubCommand("resume", ctx);
					} }),
				},
			}));
		if (!task) return saved;
		const act = (args: string) => async () => {
			const state = controller.getState();
			if ((state.active ?? state.lastTerminal)?.id !== task.id) throw new Error("Grub task changed. Refresh the task list.");
			if (args === "resume" && !state.active) {
				const selected = discoverActiveTasks(ctx.cwd, true).find(record => record.task.id === task.id);
				if (!selected) throw new Error("The selected Grub task is no longer resumable.");
				controller.adoptResumedTask(selected.task, true);
			}
			if (args === "pause") {
				const ownsRun = dispatch.ownsRun;
				dispatch.pause("Paused from /tasks. Use /grub resume to continue.");
				if (ownsRun && !ctx.isIdle()) ctx.abort();
				return;
			}
			await handleGrubCommand(args, ctx);
		};
		return [{
			id: task.id, title: task.goal, status: active?.awaitingReview ? "review" : task.status,
			detail: active ? `${active.phase} · ${active.currentIteration}/${active.maxIterations}` : task.lastDecision?.summary,
			actions: {
				inspect: act("status"),
				...(active && { stop: act("stop") }),
				...(active?.awaitingTurn && { pause: act("pause") }),
				...(task.status !== "complete" && !active?.awaitingTurn && { resume: act("resume") }),
				...(active?.awaitingReview && ctx.hasUI && !ctx.supervised && { verify: act("verify") }),
			},
		}, ...saved];
	});

	api.registerCommand("verify", {
		description: "Inspect ordinary feedback or verify the next coding request with frozen behavior checks.",
		getArgumentCompletions: getVerifyCompletions,
		handler: async (args, ctx) => {
			const result = coding.command(args, ctx.isIdle() && !ctx.hasPendingMessages());
			publishGrubUpdate(api, bus, result.message, result.warning ? "warning" : "info");
		},
	});

	api.registerCommand("grub", {
		supervision: {
			usage: "/grub <task> [--max-iter N] [--max-fail N] [--checks | --bugfix | --feature | --refactor | --manual] [--spec <file.mjs>] | status --json | stop | resume",
			validate: args => {
				if (parseGrubCommand(args).type === "verify") throw new Error("Manual acceptance is only available locally.");
			},
			busyUsage: "/grub status --json | stop | help",
			effect: "Start or resume bounded autonomous work; claims exclusive continuation. Stop cancels only Grub-owned work. Status reports saved progress.",
			allowBusy: args => ["status", "help", "stop"].includes(parseGrubCommand(args).type),
		},
		description: "Keep working on one task until it is done, stopped, or needs your help.",
		getArgumentCompletions: getGrubArgumentCompletions,
		handler: handleGrubCommand,
	});
}
