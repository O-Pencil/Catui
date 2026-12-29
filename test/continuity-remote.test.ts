/**
 * [WHO]: Tests authenticated dialog recovery, UI envelopes, input receipts and traditional RPC compatibility
 * [FROM]: Node test, WebSocket loopback, RPC handler and extension UI context
 * [TO]: Root continuity test suite
 * [HERE]: test/continuity-remote.test.ts
 */
import assert from "node:assert/strict";
import { on, once } from "node:events";
import { test } from "node:test";
import WebSocket from "ws";
import type { ExtensionUIContext } from "../core/extensions-host/index.js";
import { createRemoteServer } from "../modes/remote/remote-server.js";
import { RpcCommandHandler, type RpcServerMessage } from "../modes/rpc/rpc-command-handler.js";
import type { RpcSessionState } from "../modes/rpc/rpc-types.js";

function fixture() {
	let ui!: ExtensionUIContext;
	let complete!: () => void;
	const calls: string[] = [];
	const session = {
		sessionId: "one", cwd: process.cwd(), state: {}, messages: [],
		async bindExtensions(options: { uiContext: ExtensionUIContext }) { ui = options.uiContext; },
		subscribe() { return () => calls.push("unsubscribe"); },
		async prompt(text: string) {
			calls.push(text);
			await new Promise<void>(resolve => { complete = resolve; });
		},
		async steer(text: string) { calls.push(text); },
		async followUp(text: string) { calls.push(text); throw new Error("injected"); },
		async newSession() { this.sessionId = "two"; return true; },
	};
	return { session, calls, complete: () => complete(), get ui() { return ui; } };
}

async function phone(port: number) {
	const ws = new WebSocket("ws://127.0.0.1:" + port + "/ws?token=test-only");
	await once(ws, "open");
	const messages = on(ws, "message");
	const send = (value: object) => ws.send(JSON.stringify(value));
	async function next(type: string, id?: string) {
		for (;;) {
			const raw = await messages.next();
			const message = JSON.parse(raw.value[0].toString());
			if (message.type === type && (!id || message.id === id)) return message;
		}
	}
	let sequence = 0;
	async function request(command: object) {
		const id = String(++sequence);
		send({ ...command, id });
		return next("response", id);
	}
	return { send, next, request, close: () => ws.close() };
}

test("disconnected questions and input outcomes survive multiple authenticated clients", { timeout: 5000 }, async t => {
	const f = fixture();
	const server = await createRemoteServer({ session: f.session as never, host: "127.0.0.1", port: 0, token: "test-only" });
	t.after(() => server.close());

	const answer = f.ui.confirm("Resume?", "Check this step");
	f.ui.notify("Transient message");
	const a = await phone(server.port);
	const b = await phone(server.port);
	const state = { type: "get_state" };
	const snapshot = (await a.request(state)).data.recovery;
	assert.equal(snapshot.dialogs.length, 1);
	assert.deepEqual((await b.request(state)).data.recovery, snapshot);
	const { id } = snapshot.dialogs[0];
	a.send({ type: "extension_ui_response", id, confirmed: true });
	assert.equal((await b.next("extension_ui_closed", id)).reason, "answered");
	b.send({ type: "extension_ui_response", id, confirmed: false });
	assert.equal(await answer, true);
	assert.equal((await a.next("extension_ui_closed", id)).reason, "answered");
	assert.deepEqual((await b.request(state)).data.recovery.dialogs, []);

	const input = { epoch: snapshot.epoch, inputId: "correlated" };
	const cmd = { type: "prompt", message: "sensitive body", input };
	assert.equal((await a.request(cmd)).data.status, "pending");
	a.close();
	const c = await phone(server.port);
	assert.equal((await c.request(cmd)).data.status, "pending");
	assert.equal((await c.request({ ...cmd, message: "conflict" })).success, false);
	f.complete();
	assert.equal((await c.next("remote_input_settled")).status, "accepted");
	assert.equal((await c.request(cmd)).data.status, "accepted");
	const steering = { type: "steer", message: "direction", input: { ...input, inputId: "two" } };
	assert.equal((await c.request(steering)).data.status, "accepted");
	assert.equal((await b.request(steering)).data.status, "accepted");
	const failed = { type: "follow_up", message: "failed", input: { ...input, inputId: "three" } };
	assert.equal((await b.request(failed)).success, false);
	assert.equal((await c.request(failed)).data.status, "failed");
	const recovery = (await c.request(state)).data.recovery;
	assert.deepEqual(recovery.receipts, [
		{ inputId: "correlated", status: "accepted" },
		{ inputId: "two", status: "accepted" },
		{ inputId: "three", status: "failed" },
	]);
	assert.ok(!JSON.stringify(recovery).includes(cmd.message));
	assert.deepEqual(f.calls, ["sensitive body", "direction", "failed"]);
});

test("reject malformed, expired, aborted and previous-session responses", async () => {
	const f = fixture();
	const events: RpcServerMessage[] = [];
	const handler = new RpcCommandHandler({ session: f.session as never, reconnect: true, send: e => events.push(e) });
	await handler.bind();
	const snapshot = async () => {
		const result = await handler.handleCommand({ type: "get_state" });
		assert.ok(result.success && result.command === "get_state");
		return (result.data as RpcSessionState).recovery!;
	};
	const selected = f.ui.select("Select", ["a", "b"]);
	const { dialogs, epoch } = await snapshot();
	const id = dialogs[0].id;
	const reply = { type: "extension_ui_response" as const, id };
	assert.equal(handler.handleExtensionUIResponse({ ...reply, confirmed: true }), false);
	assert.equal(handler.handleExtensionUIResponse({ ...reply, value: "c" }), false);
	assert.equal(handler.handleExtensionUIResponse({ ...reply, value: "a" }), true);
	assert.equal(handler.handleExtensionUIResponse({ ...reply, value: "b" }), false);
	assert.equal(await selected, "a");
	const abort = new AbortController();
	const question = f.ui.input("Question", undefined, { signal: abort.signal });
	abort.abort();
	assert.equal(await question, undefined);
	assert.equal(await f.ui.confirm("Expired", "", { timeout: 5 }), false);
	assert.ok(events.some(e => e.type === "extension_ui_closed" && e.reason === "expired"));
	assert.deepEqual((await snapshot()).dialogs, []);
	const old = f.ui.editor("Edit");
	const pending = (await snapshot()).dialogs[0];
	await handler.handleCommand({ type: "new_session" });
	assert.equal(await old, undefined);
	assert.equal(handler.handleExtensionUIResponse({ ...reply, id: pending.id, value: "stale" }), false);
	assert.notEqual((await snapshot()).epoch, epoch);
	assert.equal((await handler.handleCommand({ type: "steer", message: "stale", input: { epoch, inputId: "x" } })).success, false);
	assert.deepEqual(f.calls, []);
	handler.close();
	assert.deepEqual(f.calls, ["unsubscribe"]);
});

test("RPC preserves UI envelopes, missing data, explicit nulls and unknown command errors", async () => {
	const f = fixture();
	const events: RpcServerMessage[] = [];
	const session = { ...f.session, cycleThinkingLevel: () => undefined, abortRetry: () => {} };
	const handler = new RpcCommandHandler({ session: session as never, send: e => events.push(e) });
	await handler.bind();
	f.ui.notify("ready");
	f.ui.setStatus("progress", undefined);
	f.ui.setWidget("tasks", ["done"]);
	f.ui.setTitle("Catui");
	f.ui.pasteToEditor("hello");
	assert.deepEqual(events.map(event => {
		assert.equal(event.type, "extension_ui_request");
		const { type, id, ...body } = event;
		assert.ok(id);
		return body;
	}), [
		{ method: "notify", message: "ready", notifyType: undefined },
		{ method: "setStatus", statusKey: "progress", statusText: undefined },
		{ method: "setWidget", widgetKey: "tasks", widgetLines: ["done"], widgetPlacement: undefined },
		{ method: "setTitle", title: "Catui" },
		{ method: "set_editor_text", text: "hello" },
	]);
	const ok = { type: "response", success: true, id: "a" };
	assert.deepEqual(await handler.handleCommand({ id: "a", type: "abort_retry" }), { ...ok, command: "abort_retry" });
	assert.deepEqual(await handler.handleCommand({ id: "a", type: "cycle_thinking_level" }),
		{ ...ok, command: "cycle_thinking_level", data: null });
	assert.deepEqual(await handler.handleCommand({ id: "a", type: "unknown" } as never),
		{ id: undefined, type: "response", command: "unknown", success: false, error: "Unknown command: unknown" });
	handler.close();
});

test("stdio RPC stays free of reconnect fields and broadcasts", async () => {
	const f = fixture();
	const events: RpcServerMessage[] = [];
	const handler = new RpcCommandHandler({ session: f.session as never, send: e => events.push(e) });
	await handler.bind();
	const state = await handler.handleCommand({ type: "get_state" });
	assert.ok(state.success && state.command === "get_state" && !("recovery" in state.data));
	const prompt = f.ui.confirm("Confirm", "Plan");
	const request = events[0];
	assert.equal(request.type, "extension_ui_request");
	handler.handleExtensionUIResponse({ type: "extension_ui_response", id: request.id, confirmed: true });
	assert.equal(await prompt, true);
	assert.equal(events.length, 1);
	handler.close();
});
