/**
 * [WHO]: Tests task panels, stream frame coalescing and transient MCP progress
 * [FROM]: Node test, InteractiveState, StreamRenderController and task store
 * [TO]: Interactive command regression suite
 * [HERE]: test/stream-render-task-panel.test.ts
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { CachedContainer, Container, TUI } from "@catui/tui";
import type { Message } from "@catui/ai/types";
import { StreamRenderController, type StreamRenderContext } from "../modes/interactive/controllers/stream-render-controller.js";
import { InteractiveState } from "../modes/interactive/state/interactive-state.js";
import { initTheme } from "../modes/interactive/theme/theme.js";
import {
	createTask,
	getTaskListId,
	listTasks,
	stopAllTaskFileWatchers,
} from "../extensions/builtin/task/task-store.js";

function createController(agentDir: string, state: InteractiveState, ui: TUI, status: Container, render = () => {}): StreamRenderController {
	const chat = new CachedContainer();
	const context: StreamRenderContext = {
		state: { get: () => state },
		layout: {
			getUi: () => ui,
			getChatContainer: () => chat,
			getStatusContainer: () => status,
			addMessageToChat: () => {},
			updatePendingMessagesDisplay: () => {},
			rebuildChatFromMessages: () => {},
			requestRender: render,
			invalidateFooter: () => {},
		},
		loaders: {
			getSessionId: () => "task-panel-session",
			getDefaultWorkingMessage: () => "Working...",
			getInterruptKeyHint: () => "Esc",
			setBuddyPetState: () => {},
			startAgentRunTimer: () => {},
			stopAgentRunTimer: () => {},
			updateWorkingMessage: () => {},
			formatElapsedSeconds: () => "0s",
			isInPlanMode: () => false,
		},
		toolTrace: {
			shouldRenderToolTrace: () => false,
			getRegisteredToolDefinition: () => undefined,
			getShowImages: () => false,
		},
		runtime: {
			getRetryAttempt: () => 0,
			abortCompaction: () => {},
			abortRetry: () => {},
			flushCompactionQueue: () => {},
			checkShutdownRequested: async () => {},
			clearAttachments: () => {},
			getAgentDir: () => agentDir,
		},
		escape: {
			getHandler: () => undefined,
			setHandler: () => {},
		},
		surface: {
			ensureInitialized: async () => {},
			restoreEditorFocusIfPossible: () => {},
			getUserMessageText: (message: Message) =>
				message.content
					.filter((part) => part.type === "text")
					.map((part) => part.text)
					.join("\n"),
			getMarkdownThemeWithSettings: () => ({}) as never,
			showStatus: () => {},
			showError: () => {},
		},
	};
	return new StreamRenderController(context);
}

test("streaming coalesces redraws and flushes the last message without dropping updates", async () => {
	const state = new InteractiveState();
	let renders = 0;
	let updates = 0;
	const controller = createController(tmpdir(), state, {} as TUI, new Container(), () => { renders++; });
	state.streamingComponent = { updateContent() { updates++; } } as never;
	const message = { role: "assistant", content: [], stopReason: "stop" };
	for (let i = 0; i < 100; i++) await controller.handle({ type: "message_update", message } as never);
	assert.equal(updates, 100);
	assert.ok(renders > 0 && renders < 100);
	const beforeEnd = renders;
	await controller.handle({ type: "message_end", message } as never);
	await new Promise(resolve => setTimeout(resolve, 25));
	assert.equal(renders, beforeEnd + 1);
	assert.equal(updates, 101);
});

test("live MCP progress is independent of chat trace settings and extension status", async () => {
	const state = new InteractiveState();
	const controller = createController(tmpdir(), state, {} as TUI, new Container());
	state.workingMessageOverride = "Building";
	for (const toolCallId of ["a", "b"]) {
		await controller.handle({ type: "tool_execution_update", toolName: "mcp_test", toolCallId,
			partialResult: { details: { mcpProgress: { progress: 2 } }, content: [{ type: "text", text: "2/3\nworking" }] },
		} as never);
	}
	assert.equal(state.mcpProgress.get("a"), "mcp_test · 2/3 working");
	await controller.handle({ type: "tool_execution_end", toolCallId: "a" } as never);
	assert.deepEqual([...state.mcpProgress.keys()], ["b"]);
	await controller.handle({ type: "tool_execution_end", toolCallId: "b" } as never);
	assert.equal(state.mcpProgress.size, 0);
	assert.equal(state.workingMessageOverride, "Building");
});

test("StreamRenderController auto-hides completed task panel without deleting completed task files", async () => {
	initTheme("dark", false);
	const agentDir = mkdtempSync(join(tmpdir(), "catui-stream-task-panel-"));
	const taskListId = getTaskListId("task-panel-session");
	const originalSetTimeout = globalThis.setTimeout;
	const originalClearTimeout = globalThis.clearTimeout;
	let autoHideCallback: (() => Promise<void>) | undefined;
	const state = new InteractiveState();

	(globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((callback) => {
		autoHideCallback = callback as () => Promise<void>;
		return 1;
	}) as typeof setTimeout;
	(globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = (() => {}) as typeof clearTimeout;

	try {
		await createTask(agentDir, taskListId, {
			subject: "Completed work",
			description: "",
			status: "completed",
			blocks: [],
			blockedBy: [],
		});

		const ui = new TUI();
		const status = new Container();
		const controller = createController(agentDir, state, ui, status);
		await (controller as unknown as {
			refreshTaskPanel(state: InteractiveState, ui: TUI, statusContainer: Container): Promise<void>;
		}).refreshTaskPanel(state, ui, status);

		assert.ok(autoHideCallback, "completed tasks should schedule panel auto-hide");
		await autoHideCallback();

		const tasksAfterHide = await listTasks(agentDir, taskListId);
		assert.equal(tasksAfterHide.length, 1, "auto-hide should preserve completed task persistence");
		assert.equal(tasksAfterHide[0].subject, "Completed work");
		assert.equal(state.taskStatusPanel, undefined, "auto-hide should still unmount the visible panel");

		await (controller as unknown as {
			refreshTaskPanel(state: InteractiveState, ui: TUI, statusContainer: Container): Promise<void>;
		}).refreshTaskPanel(state, ui, status);
		assert.equal(state.taskStatusPanel, undefined, "same completed snapshot should not resurrect the hidden panel");

		await createTask(agentDir, taskListId, {
			subject: "Follow-up work",
			description: "",
			status: "in_progress",
			blocks: [],
			blockedBy: [],
		});
		await (controller as unknown as {
			refreshTaskPanel(state: InteractiveState, ui: TUI, statusContainer: Container): Promise<void>;
		}).refreshTaskPanel(state, ui, status);
		assert.ok(state.taskStatusPanel, "new active work should restore the task panel");
	} finally {
		state.taskStatusPanel?.dispose?.();
		globalThis.setTimeout = originalSetTimeout;
		globalThis.clearTimeout = originalClearTimeout;
		stopAllTaskFileWatchers();
		rmSync(agentDir, { recursive: true, force: true });
	}
});

test("StreamRenderController treats a lone roll-up in-progress task as completed when all other tasks are done", async () => {
	initTheme("dark", false);
	const agentDir = mkdtempSync(join(tmpdir(), "catui-stream-task-panel-rollup-"));
	const taskListId = getTaskListId("task-panel-session");
	const originalSetTimeout = globalThis.setTimeout;
	const originalClearTimeout = globalThis.clearTimeout;
	let autoHideCallback: (() => Promise<void>) | undefined;
	const state = new InteractiveState();

	(globalThis as unknown as { setTimeout: typeof setTimeout }).setTimeout = ((callback) => {
		autoHideCallback = callback as () => Promise<void>;
		return 1;
	}) as typeof setTimeout;
	(globalThis as unknown as { clearTimeout: typeof clearTimeout }).clearTimeout = (() => {}) as typeof clearTimeout;

	try {
		await createTask(agentDir, taskListId, {
			subject: "Build safety module",
			description: "",
			status: "in_progress",
			blocks: [],
			blockedBy: [],
		});
		await createTask(agentDir, taskListId, {
			subject: "Add safety tests",
			description: "",
			status: "completed",
			blocks: [],
			blockedBy: [],
		});
		await createTask(agentDir, taskListId, {
			subject: "Run verification",
			description: "",
			status: "completed",
			blocks: [],
			blockedBy: [],
		});

		const ui = new TUI();
		const status = new Container();
		const controller = createController(agentDir, state, ui, status);
		await (controller as unknown as {
			refreshTaskPanel(state: InteractiveState, ui: TUI, statusContainer: Container): Promise<void>;
		}).refreshTaskPanel(state, ui, status);

		assert.ok(state.taskStatusPanel, "roll-up residue should still render before auto-hide");
		const renderedTasks = state.taskStatusPanel?.getLastTasks() ?? [];
		assert.equal(renderedTasks.length, 3);
		assert.equal(renderedTasks.every((task) => task.status === "completed"), true);
		assert.ok(autoHideCallback, "normalized all-done tasks should schedule panel auto-hide");
	} finally {
		state.taskStatusPanel?.dispose?.();
		globalThis.setTimeout = originalSetTimeout;
		globalThis.clearTimeout = originalClearTimeout;
		stopAllTaskFileWatchers();
		rmSync(agentDir, { recursive: true, force: true });
	}
});
