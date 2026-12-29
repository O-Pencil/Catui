/**
 * [WHO]: Verifies extension agent_result delivery, hook ordering and error handling
 * [FROM]: node:test, extension loader, runner, attribution context and runtime event bridge
 * [TO]: Consumed by repository test runner
 * [HERE]: test/extension-agent-result.test.ts - extension hook and registry regression coverage
 */

import assert from "node:assert/strict";
import test from "node:test";
import { createExtensionRuntime, loadExtensionFromFactory } from "../core/extensions-host/loader.js";
import { ExtensionRunner } from "../core/extensions-host/runner.js";
import type { AgentResultEvent, Extension, ExtensionFactory } from "../core/extensions-host/types.js";
import { getExtCallerContext } from "../core/platform/telemetry/index.js";
import { createEventBus } from "../core/runtime/event-bus.js";
import { ExtensionEventBridge } from "../core/runtime/event-bridge.js";

async function createRunner(factories: Record<string, ExtensionFactory>) {
	const runtime = createExtensionRuntime();
	const cwd = process.cwd();
	const bus = createEventBus();
	const extensions: Extension[] = [];
	for (const [path, factory] of Object.entries(factories)) {
		extensions.push(await loadExtensionFromFactory(factory, cwd, cwd, bus, runtime, path));
	}
	const runner = new ExtensionRunner(extensions, runtime, cwd, cwd, { getEntries: () => [] } as never, {} as never);
	runner.bindCore(runtime, {
		getModel: () => undefined,
		completeSimple: async () => undefined,
		completeSimpleWithUsage: async () => undefined,
		isIdle: () => true,
		abort: () => {},
		clearFollowUpQueue: () => {},
		hasPendingMessages: () => false,
		shutdown: () => {},
		getContextUsage: () => undefined,
		compact: () => {},
		getSystemPrompt: () => "",
		getSoulManager: () => undefined,
		getSettings: () => ({}),
		getSkills: () => [],
	});
	return runner;
}

test("extension runner delivers agent_result events", async () => {
	const received: AgentResultEvent[] = [];
	const runner = await createRunner({
		"agent-result-probe": (api) => api.on("agent_result", (event) => { received.push(event); }),
	});

	await runner.emit({
		type: "agent_result",
		stopReason: "stop",
		turnCount: 2,
		toolCallCount: 3,
		durationMs: 42,
		permissionDenialCount: 1,
		permissionDenials: [{ toolCallId: "tool-1", toolName: "write", reason: "blocked" }],
		lastTransition: { reason: "tool_result", toolCallCount: 3 },
	} satisfies AgentResultEvent);

	assert.equal(received.length, 1);
	assert.equal(received[0].turnCount, 2);
	assert.equal(received[0].toolCallCount, 3);
	assert.deepEqual(received[0].lastTransition, { reason: "tool_result", toolCallCount: 3 });
	assert.deepEqual(received[0].permissionDenials, [
		{ toolCallId: "tool-1", toolName: "write", reason: "blocked" },
	]);
});

test("session event bridge forwards agent_result to extensions", async () => {
	const received: AgentResultEvent[] = [];
	const runner = await createRunner({
		"agent-session-result-probe": (api) => api.on("agent_result", (event) => { received.push(event); }),
	});
	const bridge = new ExtensionEventBridge({ getExtensionRunner: () => runner });
	await bridge.emitExtensionEvent({
		type: "agent_result",
		stopReason: "toolUse",
		turnCount: 4,
		toolCallCount: 7,
		durationMs: 123,
		lastTransition: { reason: "tool_result", toolCallCount: 7 },
	});

	assert.equal(received.length, 1);
	assert.equal(received[0].stopReason, "toolUse");
	assert.equal(received[0].turnCount, 4);
	assert.deepEqual(received[0].lastTransition, { reason: "tool_result", toolCallCount: 7 });
});

test("input chains observe late registrations, report rejected handlers and stop on handled", async () => {
	const order: string[] = [];
	const runner = await createRunner({
		first: (api) => {
			api.on("input", async ({ text }) => {
				await Promise.resolve();
				order.push(getExtCallerContext()!.extensionName);
				api.on("input", (event) => {
					order.push(event.text);
					return { action: "transform", text: event.text + "!" };
				});
				return { action: "transform", text: text.toUpperCase() };
			});
			api.on("input", async () => { throw new Error("rejected"); });
		},
		second: (api) => api.on("input", ({ text }) => {
			order.push(text);
			return { action: "handled" };
		}),
		last: (api) => api.on("input", () => { order.push("unexpected"); }),
	});
	runner.onError(({ extensionPath, event, error }) => order.push([extensionPath, event, error].join("/")));
	assert.deepEqual(await runner.emitInput("start", undefined, "rpc"), { action: "handled" });
	assert.deepEqual(order, ["first", "first/input/rejected", "START", "START!"]);
});

test("tool call failures propagate while tool result failures allow later edits", async () => {
	const failure = new Error("denied");
	const events: unknown[] = [];
	const runner = await createRunner({
		first: (api) => {
			api.on("tool_call", () => { throw failure; });
			api.on("tool_result", () => ({ details: 0, isError: false }));
			api.on("tool_result", () => { throw failure; });
		},
		second: (api) => {
			api.on("tool_call", () => { events.push("unexpected"); });
			api.on("tool_result", ({ details }) => {
				events.push(details);
				return { content: [{ type: "text", text: "edited" }] };
			});
		},
	});
	runner.onError(({ event }) => events.push(event));
	const call = { toolName: "probe", toolCallId: "1", input: {} };
	await assert.rejects(runner.emitToolCall({ ...call, type: "tool_call" }), (err) => err === failure);
	const result = await runner.emitToolResult({
		...call, type: "tool_result", content: [], details: undefined, isError: true,
	});
	assert.deepEqual(result, { content: [{ type: "text", text: "edited" }], details: 0, isError: false });
	assert.deepEqual(events, ["tool_result", 0]);
});

test("session cancellation stops traversal, resources and prompt bytes retain their owners", async (t) => {
	const warn = t.mock.method(console, "warn", () => {});
	const events: string[] = [];
	const runner = await createRunner({
		first: (api) => {
			api.on("session_before_switch", () => ({ cancel: true }));
			api.on("resources_discover", () => ({ skillPaths: ["s"] }));
			api.on("before_agent_start", () => new Promise<void>(() => {}));
		},
		second: (api) => {
			api.on("session_before_switch", () => { events.push("unexpected"); });
			api.on("resources_discover", () => ({ skillPaths: ["s"], themePaths: ["t"] }));
			api.on("before_agent_start", () => ({ appendSystemPrompt: "  β  " }));
		},
	});
	runner.onError(({ error }) => events.push(error));
	assert.deepEqual(await runner.emit({ type: "session_before_switch", reason: "new" }), { cancel: true });
	assert.deepEqual(await runner.emitResourcesDiscover(".", "startup"), {
		skillPaths: [{ path: "s", extensionPath: "first" }, { path: "s", extensionPath: "second" }],
		promptPaths: [], themePaths: [{ path: "t", extensionPath: "second" }],
	});
	runner.setBeforeAgentStartTimeout(5);
	assert.equal((await runner.emitBeforeAgentStart("q", undefined, "base"))?.systemPrompt, "base\n\nβ");
	assert.deepEqual([...runner.getPromptAdditions()], [["second", Buffer.byteLength("\n\nβ")]]);
	assert.equal(warn.mock.callCount(), 1);
	assert.deepEqual(events, []);
});
