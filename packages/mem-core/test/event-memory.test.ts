/**
 * [WHO]: Request isolation, contextual lookup, change detection and verified learning tests
 * [FROM]: Actual NanoMem extension hooks and isolated on-disk tables
 * [TO]: Memory regression suite
 * [HERE]: packages/mem-core/test/event-memory.test.ts
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import extension from "../src/extension.js";
import { upsertSemanticFromExtractedItem } from "../src/engine-v2-mapping.js";
import { fileStamp, taskTags, workspaceFile } from "../src/event-signals.js";
import type { SemanticMemory } from "../src/types-v2.js";

const project = "group/sample";
function item(id: string, summary: string, extra?: Partial<SemanticMemory>): SemanticMemory {
	const time = new Date().toISOString();
	return { id, name: id, summary, kind: "semantic", tags: [], semanticType: "lesson",
		retention: "key-event", stability: "stable", accessCount: 0, createdAt: time, updatedAt: time,
		importance: 5, salience: 5, confidence: 0.8, scope: { project }, ...extra };
}

function fixture(t: TestContext, mode = "read-only") {
	const dir = mkdtempSync(join(tmpdir(), "catui-memory-probe-"));
	const cwd = join(dir, project), store = join(dir, "mem"), file = join(store, "v2", "semantic.json");
	mkdirSync(cwd, { recursive: true });
	mkdirSync(join(store, "v2"), { recursive: true });
	const env = { NANOMEM_MEMORY_DIR: store, CATUI_MEMORY_MODE: mode, CATUI_MEMORY_SCOPE: "agent",
		NANOMEM_TOKEN_BUDGET: "2000", NANOMEM_EMBEDDINGS_ENABLED: "false" };
	const saved = { ...process.env };
	Object.assign(process.env, env);
	t.after(() => {
		for (const key of Object.keys(env)) {
			if (saved[key] === undefined) delete process.env[key];
			else process.env[key] = saved[key];
		}
		rmSync(dir, { force: true, recursive: true });
	});
	const noise = Array.from({ length: 24 }, (_, i) => item("noise" + i,
		"A realistic but irrelevant prior fact about the layout of the terminal window.", { salience: 10 }));
	const seed = (...items: SemanticMemory[]) => writeFileSync(file, JSON.stringify([...noise, ...items]));
	const rows = () => JSON.parse(readFileSync(file, "utf8")) as SemanticMemory[];
	const start = () => {
		const hooks: Record<string, Function> = {}, commands: Record<string, Function> = {}, tools: Record<string, Function> = {};
		extension({
			cwd, on: (name: string, fn: Function) => { hooks[name] = fn; },
			registerCommand: (name: string, cmd: any) => { commands[name] = cmd.handler; },
			registerTool: (tool: any) => { tools[tool.name] = tool.execute; },
		} as never);
		let notice = "";
		const ctx = { cwd, hasUI: true, ui: { setStatus() {}, notify(value: string) { notice = value; } } };
		const invoke = (name: string, event: unknown) => hooks[name]!(event, ctx);
		const prompt = async (prompt: string) => (await invoke("before_agent_start", { prompt }))?.appendSystemPrompt ?? "";
		const action = async (args: string) => { await commands.memory!(args, ctx); return notice; };
		const tool = (toolCallId: string, toolName: string, input: object, text = "", isError = false) =>
			invoke("tool_result", { toolCallId, toolName, input, content: [{ type: "text", text }], isError,
				details: toolName === "bash" ? { exitCode: Number(isError) } : undefined });
		const context = (...ids: string[]) => {
			const messages = ids.map(toolCallId => ({ role: "toolResult", toolCallId, content: [{ type: "text", text: "original" }] }));
			return invoke("context", { messages }).then((output: any) => {
				assert.ok(messages.every(m => m.content.length === 1));
				return JSON.stringify(output?.messages ?? messages);
			});
		};
		return { prompt, action, tool, context, invoke, tools };
	};
	return { cwd, seed, start, rows, file };
}

test("topic switches within 30 seconds re-rank by prompt, including identifiers next to Chinese", async t => {
	const f = fixture(t);
	f.seed(item("one", "ERR_FIRST: Retry with jitter"), item("two", "ERR_SECOND: use fallback"));
	const s = f.start();
	assert.equal((await s.prompt("请修复ERR_FIRST问题")).match(/\[ID: (\w+)\]/)?.[1], "one");
	assert.equal((await s.prompt("请修复ERR_SECOND问题")).match(/\[ID: (\w+)\]/)?.[1], "two");
	assert.match(await s.action("explain"), /two · task error/);
	assert.ok(taskTags("终端渲染卡顿").includes("渲染"));
});

test("parallel file, symbol and error hints are transient, deduplicated and budgeted", async t => {
	const f = fixture(t);
	f.seed(item("file", "Validate before converting", { structuralAnchor: { filePath: "src/cast.ts" } }),
		item("symbol", "processFrame should debounce"), item("error", "TS2999 means wrong target"),
		item("extra", "ERR_EXTRA fourth event"), item("foreign", "ERR_PRIVATE other project", { scope: { project: "other" } }),
		item("expired", "ERR_GONE expired target", { ttlDays: 0 }), item("obsolete", "ERR_OLD retired", { supersededById: "file" }));
	const before = readFileSync(f.file, "utf8");
	const s = f.start();
	assert.doesNotMatch(await s.prompt("Please investigate."), /Validate before converting|processFrame|wrong target/);
	await s.tool("foreign", "bash", {}, "ERR_PRIVATE TS0000 ERR_GONE ERR_OLD", true);
	assert.doesNotMatch(await s.context("foreign"), /Prior experience/);
	await s.tool("a", "read", { path: join(f.cwd, "src/cast.ts") });
	await s.tool("b", "grep", { pattern: "processFrame" });
	await s.tool("c", "bash", {}, "error TS2999", true);
	await s.tool("d", "bash", {}, "ERR_EXTRA", true);
	await s.tool("e", "read", { path: "src/cast.ts" });
	const result = await s.context("b", "a", "c", "d", "e");
	assert.match(result, /Validate before converting/);
	assert.match(result, /processFrame should debounce/);
	assert.match(result, /TS2999 means wrong target/);
	assert.doesNotMatch(result, /fourth event/);
	assert.equal(result.match(/Prior experience/g)?.length, 3);
	assert.equal(await s.context("b", "a", "c", "d", "e"), result);
	assert.equal((await s.action("explain")).match(/· tool/g)?.length, 3);
	await s.prompt("Switch topics.");
	assert.doesNotMatch(await s.context("a"), /Validate before converting/);
	assert.equal(readFileSync(f.file, "utf8"), before);
});

test("file stamp changes suppress stale details and queue entries, including after restart", async t => {
	const f = fixture(t);
	writeFileSync(join(f.cwd, "render.ts"), "first");
	const path = "render.ts";
	f.seed(item("rule", "Reuse cached frame", { triggers: { files: [{path, stamp: await fileStamp(f.cwd, path)}],
		errors: ["ERR_FRAME"], symbols: [] } }));
	assert.match(await f.start().prompt("Fix ERR_FRAME"), /Reuse cached frame/);
	writeFileSync(join(f.cwd, "render.ts"), "a different implementation");
	const s = f.start();
	assert.doesNotMatch(await s.prompt("Fix ERR_FRAME"), /Reuse cached frame/);
	await s.tool("read", "read", { path });
	assert.doesNotMatch(await s.context("read"), /Reuse cached frame/);
	assert.equal(workspaceFile(f.cwd, "../outside"), undefined);
	assert.equal(workspaceFile(f.cwd, ".env.local"), undefined);
});

test("pause and resume invalidate even already queued matches", async t => {
	const f = fixture(t, "auto");
	f.seed(item("error", "EACCES needs local review"));
	const s = f.start();
	await s.prompt("Investigate");
	await s.tool("a", "bash", {}, "EACCES", true);
	await s.action("pause");
	await s.action("resume");
	assert.doesNotMatch(await s.context("a"), /needs local review/);
});

test("explicit continuity requests and ID lookup exclude other owners, expired and invalid evidence", async t => {
	const f = fixture(t);
	const otherwiseFirst = { salience: 10, accessCount: 100 };
	const other = (name: string, extra: Partial<SemanticMemory>) =>
		item(name, "ERR_HIDDEN private content", { ...otherwiseFirst, ...extra });
	f.seed(other("foreign", { scope: { project, userId: "other" } }),
		other("agent", { scope: { project, agentId: "other" } }),
		other("expired", { ttlDays: 0 }), other("old", { supersededById: "new" }),
		other("invalid", { triggers: { files: [{ path: "gone.ts", stamp: "1/0" }], errors: [], symbols: [] } }),
		item("available", "ERR_LOCAL local content", { detail: "Extended resolution" }));
	const s = f.start();
	const text = await s.prompt("Do you remember me? ERR_LOCAL ERR_HIDDEN");
	assert.doesNotMatch(text, /private content/);
	assert.match(text, /Immediate Recall/);
	assert.match(text, /local content/);
	const lookup = async (id: string) => (await s.tools.nanomem_recall!("r", { id })).content[0].text;
	assert.match(await lookup("available"), /Extended resolution/);
	for (const id of ["foreign", "agent", "expired", "old", "invalid"]) assert.match(await lookup(id), /No memory/);
	await s.tool("a", "bash", {}, "ERR_HIDDEN", true);
	assert.doesNotMatch(await s.context("a"), /private content/);
});

test("same-turn remember invalidates the old rule without discarding other triggers or stopping capture", async t => {
	const f = fixture(t, "auto");
	f.seed(item("old", "ERR_OLD use the old formatter", {name: "Formatter policy", semanticType: "decision"}),
		item("unrelated", "ERR_UNRELATED fallback to buffered IO"));
	const s = f.start();
	await s.prompt("Investigate");
	await s.tool("a", "bash", {}, "ERR_OLD", true);
	await s.tools.nanomem_remember!("r", {type: "decision", name: "Formatter policy", summary: "Use standard formatting", detail: "Keep defaults"});
	await s.tool("b", "bash", {}, "ERR_UNRELATED", true);
	const text = await s.context("a", "b");
	assert.doesNotMatch(text, /old formatter/);
	assert.match(text, /buffered IO/);
	await s.tools.nanomem_remember!("s", {type: "lesson", name: "Buffer", summary: "Batch IO", detail: "Prefer chunks"});
	assert.ok(f.rows().find(e => e.name === "Buffer")?.triggers?.errors.includes("ERR_UNRELATED"));
});

test("re-extraction preserves failed evidence and a similar, different lesson has independent history", () => {
	const rows: SemanticMemory[] = [];
	const text = { type: "lesson" as const, name: "Rendering", summary: "Use batched frame rendering", detail: "Enable frame caching" };
	const triggers = { files: [{path: "render.ts", stamp: "123/456"}], symbols: [], errors: [] };
	const row = upsertSemanticFromExtractedItem(rows, text, project, undefined, triggers)!;
	row.verification = { passed: 0, failed: 1, lastOutcome: "failed", at: row.createdAt };
	row.salience = 3;
	upsertSemanticFromExtractedItem(rows, text, project, undefined, { files: [], errors: ["EACCES"], symbols: [] });
	assert.equal(row.salience, 3);
	assert.deepEqual(row.triggers, triggers);
	const other = upsertSemanticFromExtractedItem(rows, { ...text, detail: "Disable frame caching" }, project, undefined)!;
	assert.notEqual(other.id, row.id);
	assert.equal(other.verification, undefined);
	assert.equal(row.detail, text.detail);
});

test("actual tool observations persist bounded evidence for a new session without command text", async t => {
	const f = fixture(t, "auto");
	f.seed();
	const s = f.start();
	await s.prompt("Investigate");
	await s.tool("a", "read", { path: "src/frame.ts" }, "irrelevantSecret");
	await s.tool("b", "grep", { pattern: "processFrame" });
	await s.tool("c", "bash", { command: "private command" }, "ERR_RENDER private output", true);
	await s.tools.nanomem_remember!("m", { type: "lesson", name: "Throttle", summary: "Wait for next frame", detail: "Use the queue" });
	const rule = f.rows().find(e => e.name === "Throttle")!;
	assert.deepEqual(rule.triggers, { files: [{ path: "src/frame.ts" }], symbols: ["processFrame"], errors: ["ERR_RENDER"] });
	assert.match(await f.start().prompt("Investigate ERR_RENDER"), /Wait for next frame/);
});

test("session episodes retain earlier triggers across prompts without raw arguments or pasted credentials", async t => {
	const f = fixture(t, "auto");
	f.seed();
	const s = f.start();
	await s.prompt("Fix the parser with api_key=private_value_123");
	await s.tool("a", "read", {path: "parser.ts"});
	await s.tool("b", "bash", {}, "ERR_PARSE", true);
	await s.prompt("Check the result");
	for (const [toolName, args] of [
		["edit", {path: "parser.ts", old_string: "private_diff"}],
		["bash", {command: "npm test -- private_options"}],
		["bash", {command: "echo private_body"}],
	] as const) {
		await s.invoke("tool_execution_start", {toolCallId: "x", toolName, args});
		await s.invoke("tool_execution_end", {toolCallId: "x", toolName, result: "private_output", isError: false});
	}
	await s.invoke("session_shutdown", {});
	const file = readFileSync(join(f.file, "..", "episodes.json"), "utf8");
	assert.doesNotMatch(file, /private_/);
	const [stored] = JSON.parse(file);
	assert.deepEqual(stored.filesModified, ["parser.ts"]);
	assert.deepEqual(stored.triggers.errors, ["ERR_PARSE"]);
	assert.deepEqual(stored.triggers.files, [{ path: "parser.ts" }]);
	assert.match(stored.summary, /Run npm test/);
});

test("only a delivered hint followed by a matching edit and verified result receives credit", async t => {
	const f = fixture(t, "auto");
	f.seed(item("rule", "src/transport.ts retryHandshake recovers the link"));
	const s = f.start();
	await s.prompt("Investigate");
	await s.tool("a", "read", { path: "src/transport.ts" });
	assert.match(await s.context("a"), /recovers the link/);
	await s.tool("b", "edit", { path: "src/transport.ts", newText: "retryHandshake()" });
	await s.tool("c", "bash", { command: "npm test" }, "1 test passed");
	await s.invoke("agent_result", { stopReason: "stop" });
	await s.invoke("agent_end", { messages: [] });
	for (let i = 0; i < 100 && !f.rows().find(r => r.id === "rule")?.verification; i++) {
		await new Promise(resolve => setTimeout(resolve, 10));
	}
	assert.equal(f.rows().find(r => r.id === "rule")?.verification?.passed, 1);
	assert.equal(f.rows().find(r => r.id === "noise1")?.accessCount, 0);
});
