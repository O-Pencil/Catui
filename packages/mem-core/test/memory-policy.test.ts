/**
 * [WHO]: Storage, prompt and lifecycle tests for user-controlled memory
 * [FROM]: NanoMem extension with disposable local stores
 * [TO]: Package and host regression suites
 * [HERE]: packages/mem-core/test/memory-policy.test.ts
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import extension from "../src/extension.js";

function fixture(t: TestContext) {
	const root = mkdtempSync(join(tmpdir(), "catui-memory-"));
	const dir = join(root, "agent", "memory");
	const original = { ...process.env };
	t.after(() => {
		for (const key of ["NANOMEM_MEMORY_DIR", "CATUI_MEMORY_MODE", "CATUI_MEMORY_SCOPE"]) {
			if (original[key] === undefined) delete process.env[key];
			else process.env[key] = original[key];
		}
		rmSync(root, { recursive: true, force: true });
	});
	const load = (mode = "auto", scope = "agent", subdir = ".") => {
		const cwd = join(root, subdir);
		mkdirSync(cwd, { recursive: true });
		Object.assign(process.env, { NANOMEM_MEMORY_DIR: dir, CATUI_MEMORY_MODE: mode, CATUI_MEMORY_SCOPE: scope });
		const hooks = new Map<string, any>(), commands = new Map<string, any>(), tools = new Map<string, any>();
		let complete: ((prefix: string) => {value: string}[] | null) | undefined;
		extension({ cwd,
			on: (name: string, handler: any) => hooks.set(name, handler),
			registerCommand: (name: string, command: any) => {
				commands.set(name, command.handler);
				if (name === "memory") complete = command.getArgumentCompletions;
			},
			registerTool: (tool: any) => tools.set(tool.name, tool.execute),
		} as never);
		const notices: string[] = [];
		const ctx = { cwd, hasUI: true, ui: {
			notify: (s: string) => notices.push(s), setStatus() {}, confirm: async () => true,
		} };
		return { hooks, tools, commands, notices, ctx, complete,
			recall: () => hooks.get("before_agent_start")({ prompt: "Do you remember me?" }, ctx),
			action: (arg: string) => commands.get("memory")(arg, ctx),
			remember: () => tools.get("nanomem_remember")("c", {
				type: "preference", name: "Answer style", summary: "Prefer concrete examples in technical answers",
				detail: "User always wants concrete examples.",
			}),
		};
	};
	const snapshot = () => readdirSync(dir, { recursive: true, encoding: "utf8" }).map(file => {
		const path = join(dir, file), stat = statSync(path);
		return [file, stat.mtimeMs, stat.isFile() ? readFileSync(path, "utf8") : ""];
	});
	return { load, root, dir, snapshot };
}

test("off registers only status and never creates storage", async t => {
	const f = fixture(t), s = f.load("off");
	await s.action("resume");
	assert.match(s.notices[0], /off/);
	assert.deepEqual([s.hooks.size, s.tools.size, s.commands.size], [0, 0, 1]);
	assert.equal(existsSync(f.dir), false);
});

test("read-only can recall and explain without creating an index, reinforcing or learning", async t => {
	const f = fixture(t);
	await f.load().remember();
	const before = f.snapshot();
	const s = f.load("read-only");
	assert.deepEqual(s.complete?.("exp")?.map(item => item.value), ["explain"]);
	assert.equal(s.complete?.("explain"), null);
	assert.equal(s.complete?.("pause"), null);
	assert.deepEqual([...s.hooks.keys()].sort(), ["before_agent_start", "context", "tool_call", "tool_result"]);
	assert.deepEqual([...s.tools.keys()], ["nanomem_recall", "nanomem_search"]);
	const { id } = JSON.parse(readFileSync(join(f.dir, "preferences.json"), "utf8"))[0];
	assert.match((await s.recall()).appendSystemPrompt, /concrete examples/);
	await s.action("explain");
	assert.match(s.notices.at(-1)!, /explicit recall/);
	await s.tools.get("nanomem_recall")("id", { id });
	await s.commands.get("mem-search")("examples", s.ctx);
	await s.commands.get("mem-stats")("", s.ctx);
	await s.action("forget " + id);
	assert.deepEqual(f.snapshot(), before);
});

test("pause stops capture and confirmed forget clears both copies and cached injection", async t => {
	const f = fixture(t), s = f.load();
	await s.remember();
	const { id } = JSON.parse(readFileSync(join(f.dir, "preferences.json"), "utf8"))[0];
	await s.action("pause");
	assert.equal(await s.recall(), undefined);
	await assert.rejects(s.remember(), /paused/);
	await s.action("resume");
	assert.match((await s.recall()).appendSystemPrompt, /examples/);
	s.ctx.ui.confirm = async () => false;
	await s.action("forget " + id);
	assert.equal(JSON.parse(readFileSync(join(f.dir, "preferences.json"), "utf8")).length, 1);
	s.ctx.ui.confirm = async () => true;
	await s.action("forget " + id);
	assert.match(s.notices.at(-1)!, /Forgot /);
	for (const file of ["preferences.json", "v2/semantic.json"]) {
		assert.deepEqual(JSON.parse(readFileSync(join(f.dir, file), "utf8")), []);
	}
	assert.doesNotMatch((await s.recall())?.appendSystemPrompt ?? "", /examples/);
});

test("canonical project roots separate identically named checkouts and share subdirectories", async t => {
	const f = fixture(t);
	mkdirSync(join(f.root, "a/repo/.git"), { recursive: true });
	await f.load("auto", "project", "a/repo/src").remember();
	const read = (path: string) => f.load("read-only", "project", path).recall();
	assert.match((await read("a/repo")).appendSystemPrompt, /examples/);
	assert.doesNotMatch((await read("b/repo"))?.appendSystemPrompt ?? "", /examples/);
	assert.doesNotMatch((await f.load("read-only").recall())?.appendSystemPrompt ?? "", /examples/);
});
