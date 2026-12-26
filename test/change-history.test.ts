/**
 * [WHO]: Per-turn change command and SDK tool hook integration regressions
 * [FROM]: Node test, isolated edit/write fixtures, scripted assistant stream, local SubAgent extension
 * [TO]: Agent CLI acceptance tests
 * [HERE]: test/change-history.test.ts - no model or network calls
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, renameSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { EventStream } from "@catui/ai/events";
import type { AssistantMessage, AssistantMessageEvent, Model } from "@catui/ai/types";
import { AuthStorage } from "../core/platform/config/auth-storage.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { createAgentSession } from "../core/runtime/sdk.js";
import { SessionManager } from "../core/session/session-manager.js";
import { createEditTool, createReadTool, createWriteTool } from "../core/tools/index.js";
import { SubAgentRuntime } from "../core/sub-agent/index.js";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import subagent from "../extensions/builtin/subagent/index.js";

function setup(t: TestContext) {
	const cwd = mkdtempSync(join(tmpdir(), "catui-change-workspace-"));
	const agentDir = mkdtempSync(join(tmpdir(), "catui-change-state-"));
	t.after(() => {
		for (const dir of [cwd, agentDir]) rmSync(dir, { recursive: true, force: true });
	});
	return { cwd, agentDir };
}

async function commandHarness(cwd: string, agentDir: string, sessionId = "session") {
	const hooks = new Map<string, Function>();
	const commands = new Map<string, Function>();
	const supervision = new SessionSupervision();
	let notification = "";
	await subagent({
		sendMessage: ({ content }: { content: string }) => { notification = content; },
		on: (name, fn) => hooks.set(name, fn),
		registerCommand: (name, command) => commands.set(name, command.handler),
		registerMessageRenderer() {},
		supervision,
	} as never);
	let reviewCalls = 0;
	const ctx = {
		cwd, agentDir, isIdle: () => true, hasUI: true,
		sessionManager: { getSessionFile: () => "session.jsonl", getSessionId: () => sessionId },
		ui: { notify: (text: string) => { notification = text; }, confirm: async () => true },
		completeSimple: async (system: string, patch: string) => {
			assert.match(system, /without tools/);
			assert.match(patch, /\+added/);
			reviewCalls++;
			return "test finding";
		},
	};
	return {
		start: () => hooks.get("before_agent_start")!({}, ctx),
		async invoke(name: string, args = "") {
			notification = "";
			await commands.get(name)!(args, ctx);
			return notification;
		},
		async tool(toolName: string, input: Record<string, unknown>, interpose?: () => void) {
			const event = { toolName, input, toolCallId: crypto.randomUUID() };
			await hooks.get("tool_call")!(event, ctx);
			const tool = toolName === "write" ? createWriteTool(cwd) : createEditTool(cwd);
			const result = await tool.execute(event.toolCallId, input as never);
			interpose?.();
			await hooks.get("tool_result")!({ ...event, ...result, isError: false }, ctx);
			assert.doesNotMatch(JSON.stringify(result), /local-write-version/);
		},
		reviews: () => reviewCalls,
		record: (toolName: string, input: unknown, isError = false) => hooks.get("tool_result")!({
			toolName, toolCallId: crypto.randomUUID(), input, isError,
		}, ctx),
		tasks: () => supervision.localTasks(ctx as never),
		ctx,
	};
}

test("commands group tool edits, render recorded diffs, review on demand and restore across reload", async t => {
	const { cwd, agentDir } = setup(t);
	const doc = join(cwd, "existing.txt");
	writeFileSync(doc, "\ufeffdirty\r\n");
	const first = await commandHarness(cwd, agentDir);
	assert.match(await first.invoke("checkpoint", "start"), /@start/);
	first.start();
	await first.tool("edit", { path: doc, oldText: "dirty", newText: "changed" });
	await first.tool("write", { path: "fresh", content: "added\n" });
	assert.match(await first.invoke("changes"), /2 captured/);
	assert.match(await first.invoke("diff"), /\+added/);
	assert.equal(first.reviews(), 0);
	assert.match(await first.invoke("review"), /test finding/);
	assert.equal(first.reviews(), 1);
	first.start();
	await first.tool("write", { path: "fresh", content: "edited again" });
	const second = await commandHarness(cwd, agentDir);
	assert.match(await second.invoke("changes", "list"), /Turn 2/);
	assert.match(await second.invoke("undo", "1 existing.txt"), /Restored 1 file/);
	assert.equal(readFileSync(doc, "utf8"), "\ufeffdirty\r\n");
	assert.match(await second.invoke("undo", "@start"), /Restored 1 file/);
	assert.equal(existsSync(join(cwd, "fresh")), false);
	const other = await commandHarness(cwd, agentDir, "other");
	assert.match(await other.invoke("changes"), /No recorded turn/);
	const dir = join(agentDir, "changes");
	if (process.platform !== "win32") assert.equal(statSync(join(dir, readdirSync(dir)[0])).mode & 0o777, 0o600);
});

test("undo detects subsequent human changes and never writes a partial selection", async t => {
	const { cwd, agentDir } = setup(t);
	const h = await commandHarness(cwd, agentDir);
	h.start();
	await h.tool("write", { path: "a", content: "first" });
	await h.tool("write", { path: "b", content: "second" });
	writeFileSync(join(cwd, "b"), "human");
	assert.match(await h.invoke("changes"), /changed since/);
	assert.match(await h.invoke("undo"), /Conflict/);
	assert.equal(readFileSync(join(cwd, "a"), "utf8"), "first");
	assert.equal(readFileSync(join(cwd, "b"), "utf8"), "human");
	h.ctx.ui.confirm = async () => false;
	assert.match(await h.invoke("undo", "1 a"), /cancelled/);
	assert.equal(existsSync(join(cwd, "a")), true);
	h.ctx.hasUI = false;
	assert.match(await h.invoke("undo", "1 a"), /requires local confirmation/);
});

test("an edit arriving between tool execution and reporting is not attributed to the agent", async t => {
	const { cwd, agentDir } = setup(t);
	const h = await commandHarness(cwd, agentDir);
	h.start();
	await h.tool("write", { path: "a", content: "first" }, () => writeFileSync(join(cwd, "a"), "human"));
	assert.match(await h.invoke("changes"), /Skipped a/);
	assert.match(await h.invoke("undo"), /No captured changes/);
	assert.equal(readFileSync(join(cwd, "a"), "utf8"), "human");
});

test("production SDK emits actual tool receipts and updates /changes without a second model request for inspection", async t => {
	const { cwd, agentDir } = setup(t);
	const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
	const resourceLoader = new DefaultResourceLoader({
		cwd, agentDir, settingsManager, noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true,
		extensionFactories: [subagent], agentsFilesOverride: () => ({ agentsFiles: [] }),
	});
	await resourceLoader.reload();
	const authStorage = AuthStorage.create(join(agentDir, "auth.json"));
	authStorage.setRuntimeApiKey("test", "offline");
	const model: Model<"openai-completions"> = { id: "test", name: "Test", api: "openai-completions", provider: "test",
		baseUrl: "https://example.invalid", reasoning: false, input: ["text"], contextWindow: 32768, maxTokens: 1024,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };
	const { session } = await createAgentSession({ cwd, agentDir, sessionManager: SessionManager.create(cwd, agentDir),
		settingsManager, authStorage, resourceLoader, model, enableMCP: false });
	t.after(() => session.dispose());
	let lastNotice = "";
	await session.bindExtensions({ uiContext: { notify: text => { lastNotice = text; }, confirm: async () => true } as never });
	let count = 0;
	session.agent.streamFn = () => {
		const first = count++ === 0;
		const message: AssistantMessage = {
			role: "assistant", model: "test", provider: "test", api: model.api, timestamp: Date.now(),
			stopReason: first ? "toolUse" : "stop",
			content: first ? [{ type: "toolCall", id: "write-1", name: "write", arguments: { path: "test.txt", content: "hello" } }]
				: [{ type: "text", text: "done" }],
			usage: { input: 1, output: 1, cacheRead: 0, cacheWrite: 0, totalTokens: 2,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } },
		};
		const stream = new EventStream<AssistantMessageEvent, AssistantMessage>(
			event => event.type === "done" || event.type === "error",
			event => event.type === "done" ? event.message : (event as { error: AssistantMessage }).error);
		queueMicrotask(() => stream.push({ type: "done", reason: message.stopReason as "stop", message }));
		return stream;
	};
	await session.prompt("make the file");
	assert.equal(readFileSync(join(cwd, "test.txt"), "utf8"), "hello");
	await session.prompt("/changes");
	assert.match(lastNotice, /1 captured/);
	assert.match(lastNotice, /test\.txt/);
	await session.prompt("/undo");
	assert.match(lastNotice, /Restored 1 file/);
	assert.equal(existsSync(join(cwd, "test.txt")), false);
	assert.equal(count, 2);
});

test("unverified Git, shell and MCP effects are identified without inclusion in review or undo", async t => {
	const { cwd, agentDir } = setup(t);
	execFileSync("git", ["init", "-q"], { cwd });
	const h = await commandHarness(cwd, agentDir);
	h.start();
	await h.record("bash", { command: "npm test" }, true);
	await h.record("mcp_service_write", {});
	writeFileSync(join(cwd, "external.txt"), "external");
	const list = await h.invoke("changes");
	assert.match(list, /origin unknown.*external.txt/s);
	assert.match(list, /Shell check \(test\) failed/);
	assert.match(list, /MCP effects are untracked/);
	assert.doesNotMatch(await h.invoke("review"), /external.txt/);
	assert.equal(h.reviews(), 0);
	assert.match(await h.invoke("undo"), /No captured changes/);
	assert.equal(readFileSync(join(cwd, "external.txt"), "utf8"), "external");
});

test("binary receipts stay local, and an intervening edit in one turn prevents restoration", async t => {
	const { cwd, agentDir } = setup(t);
	const h = await commandHarness(cwd, agentDir);
	h.start();
	writeFileSync(join(cwd, "binary"), Buffer.from([0, 1, 2, 3]));
	await h.tool("write", { path: "binary", content: "text" });
	assert.match(await h.invoke("review"), /binary data/);
	assert.equal(h.reviews(), 0);
	assert.match(await h.invoke("undo"), /Restored 1/);
	assert.deepEqual(readFileSync(join(cwd, "binary")), Buffer.from([0, 1, 2, 3]));
	h.start();
	await h.tool("write", { path: "file", content: "one" });
	writeFileSync(join(cwd, "file"), "human");
	await createReadTool(cwd).execute("refresh", { path: "file" });
	await h.tool("write", { path: "file", content: "two" });
	assert.match(await h.invoke("changes"), /intervening changes/);
	assert.match(await h.invoke("undo"), /No captured changes/);
});

test("isolated command owner offers task diff, selective apply and explicit merge preview", async t => {
	const { cwd, agentDir } = setup(t);
	const h = await commandHarness(cwd, agentDir);
	const base = "one\n2\n3\n4\n5\nlast\n";
	writeFileSync(join(cwd, "a.txt"), base);
	t.mock.method(SubAgentRuntime.prototype, "spawn", async ({ cwd: work }: { cwd: string }) => {
		assert.notEqual(work, cwd);
		t.after(() => rmSync(work, { recursive: true, force: true }));
		writeFileSync(join(work, "a.txt"), base.replace("last", "agent"));
		writeFileSync(join(work, "b.txt"), "B");
		return { id: "1", result: async () => ({ success: true, response: "Done" }) };
	});
	assert.match(await h.invoke("subagent:run", "test --write"), /Review the patch/);
	const [row] = await h.tasks();
	assert.match(row.id, /^subagent\//);
	assert.equal(row.status, "awaiting apply");
	assert.ok(row.actions?.diff);
	assert.match(await h.invoke("subagent:apply", "b.txt"), /Pending files:\na.txt/);
	assert.equal(readFileSync(join(cwd, "b.txt"), "utf8"), "B");
	writeFileSync(join(cwd, "a.txt"), base.replace("one", "human"));
	assert.match(await h.invoke("subagent:apply"), /Conflict/);
	assert.match(await h.invoke("subagent:merge"), /No project files changed/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), base.replace("one", "human"));
	assert.match(await h.invoke("subagent:apply"), /Applied isolated/);
	assert.equal(readFileSync(join(cwd, "a.txt"), "utf8"), base.replace("one", "human").replace("last", "agent"));
	assert.equal((await h.tasks())[0].status, "done");
});

for (const persistent of [true, false]) {
	test(`undo rejects a workspace swapped during confirmation (persistent = ${persistent})`, async t => {
		const { cwd, agentDir } = setup(t);
		const old = cwd + "-original";
		t.after(() => rmSync(old, { recursive: true, force: true }));
		const h = await commandHarness(cwd, agentDir);
		if (!persistent) h.ctx.sessionManager.getSessionFile = () => "";
		h.start();
		await h.tool("write", { path: "name.txt", content: "same" });
		h.ctx.ui.confirm = async () => {
			renameSync(cwd, old);
			mkdirSync(cwd);
			writeFileSync(join(cwd, "name.txt"), "same");
			return true;
		};
		assert.match(await h.invoke("undo"), /target differs/);
		for (const root of [cwd, old]) assert.equal(readFileSync(join(root, "name.txt"), "utf8"), "same");
		const reopened = await commandHarness(cwd, agentDir);
		assert.match(await reopened.invoke("changes"), /No recorded turn/);
		assert.match(await reopened.invoke("undo", "1"), /No captured changes/);
		assert.equal(readFileSync(join(cwd, "name.txt"), "utf8"), "same");
	});
}
