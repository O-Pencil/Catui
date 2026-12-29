/**
 * [WHO]: Cross-request ranking, intervention, transfer and advisory regression checks
 * [FROM]: NanoMem lifecycle hooks, a temporary store and controlled tool evidence
 * [TO]: NanoMem package test suite
 * [HERE]: packages/mem-core/test/adaptive-memory.test.ts
 */
import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import extension from "../src/extension.js";
import { Experiment } from "../src/adaptive/experiment.js";
import { learningReport, loadLearning, recordOutcomes, transferred, weightFor } from "../src/adaptive/learning.js";
import { AdaptiveRanking } from "../src/adaptive/ranking.js";

const path = "internal.ts";
const fix = { path, oldText: "raw", newText: "normalizeInput(raw).trim()" };
const undo = { path, oldText: fix.newText, newText: fix.oldText };
const command = { command: "npm test -- private-option" };
const diagnostic = "internal.ts error TS2322 normalizeInput private-output";
const issue = "Investigate incompatible types";
const project = "group/sample";

async function fixture(t: TestContext) {
	const dir = await mkdtemp(join(tmpdir(), "adaptive-memory-"));
	const root = join(dir, project), peer = join(dir, "group/second"), store = join(dir, "mem");
	for (const folder of [root, peer, join(store, "v2")]) await mkdir(folder, {recursive: true});
	await writeFile(join(root, path), fix.newText);
	const env = { NANOMEM_MEMORY_DIR: store, CATUI_MEMORY_MODE: "auto", CATUI_MEMORY_SCOPE: "agent",
		NANOMEM_TOKEN_BUDGET: "6000", NANOMEM_EMBEDDINGS_ENABLED: "false", NANOMEM_TRANSFER: "1", NANOMEM_EXPERIMENT: "0" };
	const saved = {...process.env};
	Object.assign(process.env, env);
	t.after(async () => {
		for (const key of Object.keys(env)) {
			if (saved[key] === undefined) delete process.env[key];
			else process.env[key] = saved[key];
		}
		await rm(dir, { force: true, recursive: true });
	});
	const start = (cwd = root) => {
		const hooks: Record<string, Function> = {};
		let memory: Function;
		extension({
			cwd, on(name: string, fn: Function) { hooks[name] = fn; }, registerTool() {},
			registerCommand(name: string, cmd: {handler: Function}) { if (name === "memory") memory = cmd.handler; },
		} as never);
		let notice = "";
		const ctx = {cwd, hasUI: true, ui: {setStatus() {}, confirm: async () => true, notify(text: string) { notice = text; }}};
		const action = async (args: string) => { await memory(args, ctx); return notice; };
		const invoke = (name: string, event: unknown) => hooks[name]?.(event, ctx);
		const prompt = async (prompt: string) => (await invoke("before_agent_start", {prompt}))?.appendSystemPrompt ?? "";
		const warn = async (toolName: string, input: object) => {
			notice = "";
			assert.equal(await invoke("tool_call", {toolName, input}), undefined);
			return notice;
		};
		let seq = 0;
		const tool = async (toolName: string, input: object, text = "", isError = false) => {
			const toolCallId = String(++seq);
			const content = [{type: "text", text}];
			await invoke("tool_result", {toolName, input, isError, toolCallId, content, details: {exitCode: Number(isError)}});
			const result = await invoke("context", {messages: [{role: "toolResult", toolCallId, content}]});
			assert.equal(content.length, 1);
			return result?.messages[0].content[1]?.text ?? "";
		};
		const end = async (stopReason = "stop") => {
			await invoke("agent_result", {stopReason});
			await invoke("agent_end", {messages: []});
		};
		return {action, prompt, warn, tool, end};
	};
	async function learn(stop = "stop") {
		const turn = start();
		await turn.prompt("Fix the broken build");
		await turn.tool("bash", command, diagnostic, true);
		await turn.tool("read", {path}, "private-source");
		await turn.tool("edit", fix);
		await turn.tool("bash", command, "1 passed");
		await turn.end(stop);
	}
	return {store, root, peer, learn, start};
}

test("restarted hooks predict exact reversals, advance steps, and honor pause and stale sources", async t => {
	const f = await fixture(t);
	await f.learn("aborted");
	assert.deepEqual((await loadLearning(f.store, f.root)).solved, []);
	await f.learn();
	const saved = await loadLearning(f.store, f.root);
	assert.equal(saved.solved.length, 1);
	assert.doesNotMatch(JSON.stringify(saved), /private-|\.trim\(/);
	const turn = f.start();
	assert.match(await turn.prompt(issue), /Possible cause type-mismatch.*Next 1\/3/);
	assert.equal(await turn.tool("grep", {pattern: "other"}), "");
	assert.match(await turn.tool("read", {path}), /Next 2\/3.*edit/);
	assert.equal(await turn.warn("edit", fix), "");
	assert.match(await turn.warn("edit", undo), /reverses/);
	assert.equal(await turn.warn("edit", undo), "");
	await writeFile(join(f.root, path), "revision changed by the observed edit");
	assert.match(await turn.tool("edit", fix), /Next 3\/3.*rerun/);
	await turn.tool("bash", command, "1 passed");
	await turn.end();
	assert.match(await turn.action("learning"), /inspect\/repair · 1 passed/);
	assert.doesNotMatch(await turn.prompt(issue), /Prior repair/);
	assert.equal(await turn.warn("edit", undo), "");
	await turn.action("pause");
	assert.equal(await turn.prompt(issue), "");
	assert.equal(await turn.tool("bash", command, diagnostic, true), "");
});

test("only repeated opt-in successes transfer a fixed diagnosis and forgetting retracts it", async t => {
	const f = await fixture(t);
	await f.learn();
	assert.equal((await transferred(f.store, f.peer)).size, 0);
	await f.learn();
	assert.deepEqual([...await transferred(f.store, f.peer)], ["type-mismatch"]);
	assert.equal((await transferred(f.store, f.root)).size, 0);
	const shared = join(f.store, "adaptive/shared");
	const files = await readdir(shared);
	assert.equal(files.length, 1);
	const projection = JSON.parse(await readFile(join(shared, files[0]!), "utf8"));
	assert.deepEqual(Object.keys(projection[0]).sort(), ["concept", "time"]);
	const peer = f.start(f.peer);
	const hint = await peer.prompt(issue);
	assert.match(hint, /Cross-project hypothesis.*Compare supplied/);
	assert.doesNotMatch(hint, /internal|private|TS2322|normalizeInput|sample|repair:/);
	assert.doesNotMatch(await peer.prompt("An unrelated failure in JSON parsing"), /Cross-project/);
	process.env.CATUI_MEMORY_SCOPE = "project";
	assert.doesNotMatch(await f.start(f.peer).prompt(issue), /Cross-project/);
	process.env.CATUI_MEMORY_SCOPE = "agent";
	process.env.NANOMEM_TRANSFER = "0";
	assert.doesNotMatch(await f.start(f.peer).prompt(issue), /Cross-project/);
	const id = (await loadLearning(f.store, f.root)).solved[0]!.record.id;
	assert.match(await f.start().action("forget " + id), /Forgot/);
	assert.equal((await transferred(f.store, f.peer)).size, 0);
	assert.equal((await loadLearning(f.store, f.root)).solved.length, 0);
});

test("read-only never trains, transfers unapproved evidence or assigns an experiment", async t => {
	const f = await fixture(t);
	process.env.NANOMEM_TRANSFER = "0";
	await f.learn();
	await f.learn();
	assert.equal((await transferred(f.store, f.peer)).size, 0);
	process.env.NANOMEM_EXPERIMENT = "1";
	process.env.CATUI_MEMORY_MODE = "read-only";
	const turn = f.start();
	const before = await loadLearning(f.store, f.root);
	assert.match(await turn.prompt(issue), /Prior repair/);
	assert.match(await turn.warn("edit", undo), /reverses/);
	await turn.tool("edit", fix);
	await turn.tool("bash", command, "1 passed");
	await turn.end();
	assert.deepEqual(await loadLearning(f.store, f.root), before);
});

test("late diagnostic advice cannot use a preceding failure as its trial result", async t => {
	const f = await fixture(t);
	await f.learn();
	process.env.NANOMEM_EXPERIMENT = "1";
	const turn = f.start();
	assert.doesNotMatch(await turn.prompt("Look at this"), /Prior repair/);
	await turn.tool("bash", command, diagnostic, true);
	await turn.end();
	const saved = await loadLearning(f.store, f.root);
	const sample = saved.comparisons[0]!;
	assert.equal(sample.id, saved.solved[0]!.record.id);
	assert.equal(sample.shown.unknown + sample.withheld.unknown, 1);
	assert.equal(sample.shown.failed + sample.withheld.failed, 0);
	assert.deepEqual(saved.weights, []);
});

test("paraphrased tool failures find matching lessons and report the next match without a provider", async t => {
	const f = await fixture(t);
	process.env.CATUI_MEMORY_MODE = "read-only";
	process.env.NANOMEM_TOKEN_BUDGET = "2000";
	const now = new Date().toISOString();
	const rows = Array.from({length: 24}, (_, index) => ({
		id: "case-" + index, name: "Record " + index, kind: "semantic", tags: [],
		summary: index < 22 ? "Layout of the composer window" : "TS2322 review the expected type",
		semanticType: "lesson", retention: "key-event", stability: "stable", accessCount: 0, createdAt: now,
		updatedAt: now, importance: 5, salience: index < 22 ? 10 : 4, confidence: 0.8, scope: {project},
	}));
	await writeFile(join(f.store, "v2/semantic.json"), JSON.stringify(rows));
	const turn = f.start();
	assert.doesNotMatch(await turn.prompt("Look at this"), /TS2322/);
	assert.match(await turn.tool("bash", command, "incompatible types", true), /semantic match.*TS2322/);
	assert.match(await turn.action("explain"), /Without case-22 · next ranked match case-23/);
	assert.match(await turn.prompt("Fix the type mismatch"), /TS2322/);
});

test("concurrent feedback changes only the relevant task weights and is bounded", async t => {
	const f = await fixture(t);
	const update = (passed: boolean) => recordOutcomes(f.store, f.root, "fix the crash", [{signal: "semantic", passed}]);
	await Promise.all(Array.from({length: 8}, () => update(true)));
	const state = await loadLearning(f.store, f.root);
	assert.equal(state.weights[0]?.passed, 8);
	assert.equal(weightFor(state, "inspect", "semantic"), 0);
	const score = (prompt: string, saved = state) => {
		const rank = new AdaptiveRanking(prompt, saved);
		rank.indexEntry("cause", "TS2322 occurred");
		return rank.boost("cause");
	};
	const initial = score("Investigate incompatible types");
	assert.ok(score("Fix incompatible types") > initial);
	await recordOutcomes(f.store, f.root, "fix this", Array(150).fill({signal: "semantic", passed: false}));
	const changed = await loadLearning(f.store, f.root);
	assert.ok(score("Fix incompatible types", changed) < initial);
	assert.ok(changed.weights[0]!.failed <= 64);
	assert.equal(score("Investigate incompatible types", changed), initial);
});

test("random withholding changes real injection, records both arms and excludes ungraded outcomes", async t => {
	const f = await fixture(t);
	const now = new Date().toISOString();
	const id = "controlled";
	const entry = {id, name: "Type check", summary: "TS2322 prior lesson marker", kind: "semantic", tags: [],
		semanticType: "lesson", retention: "key-event", stability: "stable", accessCount: 0,
		createdAt: now, updatedAt: now, importance: 7, salience: 7, confidence: 0.8, scope: {project}};
	await writeFile(join(f.store, "v2/semantic.json"), JSON.stringify([entry]));
	process.env.NANOMEM_EXPERIMENT = "1";
	const turn = f.start();
	const rendered = await turn.prompt(issue);
	const shown = rendered.includes("prior lesson marker");
	assert.match(await turn.action("explain"), new RegExp("Trial " + (shown ? "shown" : "withheld") + " controlled"));
	assert.doesNotMatch(await turn.tool("bash", command, diagnostic, true), /prior lesson marker/);
	await turn.end();
	const state = await loadLearning(f.store, f.root);
	assert.equal(state.comparisons[0]?.[shown ? "shown" : "withheld"].failed, 1);
	for (const value of [0, 1]) {
		const trial = new Experiment(true, () => value);
		assert.equal(trial.include(id), !!value);
		assert.ok(trial.include("other"));
		assert.equal(trial.include(id), !!value);
		for (const passed of [true, undefined]) {
			await recordOutcomes(f.store, f.root, issue, [], {share: false, cases: [], sample: trial.result(passed)});
		}
	}
	const report = learningReport(await loadLearning(f.store, f.root), id);
	assert.match(report, /1 ungraded.*1 ungraded.*small sample/);
	await turn.action("forget " + id);
	assert.deepEqual((await loadLearning(f.store, f.root)).comparisons, []);
});
