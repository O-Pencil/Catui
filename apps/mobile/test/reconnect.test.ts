/**
 * [WHO]: Checks reconnect hydration, answer races, receipt review and target isolation
 * [FROM]: Node test, mobile RemoteClient singleton, Zustand session store
 * [TO]: Mobile regression suite
 * [HERE]: apps/mobile/test/reconnect.test.ts
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { remoteClient } from "../src/protocol/client";
import { useSessionStore } from "../src/state/session-store";

class Socket {
	static OPEN = 1;
	static current: Socket;
	readyState = 0;
	sent: any[] = [];
	onopen!: () => void;
	onclose!: () => void;
	onmessage!: (event: { data: string }) => void;

	constructor() { Socket.current = this; }
	open() { this.readyState = 1; this.onopen(); }
	close() { this.readyState = 3; }
	drop() { this.close(); this.onclose(); }
	send(data: string) { this.sent.push(JSON.parse(data)); }
	push(message: object) { this.onmessage({ data: JSON.stringify(message) }); }
	reply(type: string, data: object) {
		const id = this.sent.findLast(frame => frame.type === type).id;
		this.push({ type: "response", command: type, success: true, id, data });
	}
}

test("mobile hydrates once, never resends on reconnect, and ignores old socket events", async t => {
	const original = Object.getOwnPropertyDescriptor(globalThis, "WebSocket");
	Object.defineProperty(globalThis, "WebSocket", { value: Socket, configurable: true });
	const store = useSessionStore.getState;
	const stopStatus = remoteClient.onStatus(status => store().setStatus(status));
	const stopMessage = remoteClient.onMessage(message => store().handleServerMessage(message));
	t.after(() => {
		remoteClient.disconnect();
		stopMessage();
		stopStatus();
		if (original) Object.defineProperty(globalThis, "WebSocket", original);
		else Reflect.deleteProperty(globalThis, "WebSocket");
	});
	const target = "ws://127.0.0.1/ws";
	remoteClient.connect([target], "secret");
	const a = Socket.current;
	a.open();
	const dialog = { type: "extension_ui_request", method: "confirm", id: "question", title: "Resume?", message: "" };
	const snapshot = { sessionId: "session", recovery: { epoch: "scope", revision: 1, dialogs: [dialog], receipts: [] } };
	const first = store().resync();
	a.reply("get_state", snapshot);
	await Promise.resolve();
	a.push(dialog);
	assert.equal(store().dialogs.length, 1);
	a.push({ type: "extension_ui_closed", id: dialog.id, reason: "answered" });
	a.reply("get_messages", {});
	a.reply("get_commands", {});
	await first;
	assert.deepEqual(store().dialogs, []);
	store().answerDialog(dialog.id, { confirmed: true });
	assert.ok(!a.sent.some(frame => frame.type === "extension_ui_response"));

	const handled = store().sendPrompt("pending");
	const uncertain = store().steer("check before restoring");
	const follow = store().followUp("rejected");
	const [prompt, steer, followUp] = a.sent.slice(-3);
	assert.equal(prompt.input.epoch, "scope");
	assert.notEqual(steer.input.inputId, prompt.input.inputId);
	a.drop();
	await Promise.all([handled, uncertain, follow]);
	assert.equal(store().synced, false);
	assert.ok(store().sentInputs.every(input => input.status === "checking"));
	// Skip the backoff timer by invoking its connection routine.
	(remoteClient as unknown as { open(): void }).open();
	const b = Socket.current;
	b.open();
	const reconnect = store().resync();
	const receipts = [
		{ inputId: prompt.input.inputId, status: "pending" },
		{ inputId: followUp.input.inputId, status: "failed" },
	];
	b.reply("get_state", { ...snapshot, recovery: { ...snapshot.recovery, dialogs: [], receipts } });
	b.reply("get_commands", {});
	b.reply("get_messages", {});
	await reconnect;
	assert.deepEqual(b.sent.map(frame => frame.type), ["get_state", "get_messages", "get_commands"]);
	assert.deepEqual(store().sentInputs.map(s => s.status), ["sending", "unknown", "failed"]);
	a.push(dialog);
	a.onclose();
	assert.equal(store().status, "connected");
	assert.deepEqual(store().dialogs, []);
	b.push({ type: "remote_input_settled", epoch: "scope", inputId: prompt.input.inputId, status: "accepted" });
	assert.deepEqual(store().sentInputs.map(s => s.status), ["unknown", "failed"]);
	store().dismissInput(steer.input.inputId);
	assert.equal(store().sentInputs[0].text, "rejected");
	b.push(dialog);
	store().answerDialog(dialog.id, { confirmed: false });
	store().answerDialog(dialog.id, { confirmed: true });
	assert.deepEqual(b.sent.slice(3), [{ type: "extension_ui_response", id: dialog.id, confirmed: false }]);
	remoteClient.connect([target], "different");
	assert.deepEqual(store().sentInputs, []);
	assert.equal(store().state, null);
});
