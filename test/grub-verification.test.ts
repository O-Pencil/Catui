/**
 * [WHO]: Tests Grub contracts, checklist progress, project specs, manual review, persistence and task controls
 * [FROM]: Grub parser, commands and events, workspace revisions, verifier runners, real Bash and temporary projects
 * [TO]: Critical harness tests
 * [HERE]: test/grub-verification.test.ts - no model, credentials or network
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { appendFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import type { ExtensionAPI, ExtensionCommandContext, RegisteredCommand } from "../core/extensions-host/types.js";
import { createBashTool } from "../core/tools/bash.js";
import { validReport, verificationCommand } from "../extensions/builtin/grub/verification/verification.js";
import grubExtension from "../extensions/builtin/grub/index.js";
import { GrubController } from "../extensions/builtin/grub/grub-controller.js";
import { getGrubArgumentCompletions, parseGrubCommand } from "../extensions/builtin/grub/grub-parser.js";
import { discoverActiveTasks, loadState } from "../extensions/builtin/grub/grub-persistence.js";
import { readFeatureList, writeFeatureList } from "../extensions/builtin/grub/grub-feature-list.js";
import { CheckRecorder, currentReceipt, workspaceRevision } from "../extensions/shared/check-receipt.js";

function workspace(t: test.TestContext) {
	const cwd = mkdtempSync(join(tmpdir(), "catui-checks-"));
	t.after(() => rmSync(cwd, { force: true, recursive: true }));
	return cwd;
}

const success = { details: { exitCode: 0 } };
test("only a matched, successful foreground test can verify work", t => {
	const cwd = workspace(t);
	const checks = new CheckRecorder(cwd);
	for (const args of [
		{ command: "node --test", run_in_background: true },
		{ command: "node --test", task_id: "old" },
		{ command: "echo passed" }, { command: "npm test || true" }, { command: "node --test --help" },
		{ command: "npm run test --if-present" },
	]) {
		checks.start("bad", args);
		checks.finish("bad", success, false);
		assert.equal(checks.receipt, undefined);
	}
	checks.start("a", { command: "npm test" });
	checks.finish("other", success, false);
	assert.equal(checks.receipt, undefined);
	checks.start("b", { command: "node --test" });
	checks.finish("a", success, true);
	checks.finish("b", success, false);
	assert.equal(checks.receipt, undefined);
	checks.start("c", { command: "npm test" });
	checks.finish("c", { content: "passed" }, false);
	assert.equal(checks.receipt, undefined);
	checks.start("d", { command: "npm test" });
	writeFileSync(join(cwd, "app.js"), "changed during test");
	checks.finish("d", success, false);
	assert.equal(checks.receipt, undefined);
	checks.start("e", { command: "npm test" });
	checks.finish("e", success, false);
	assert.ok(currentReceipt(checks.receipt, cwd));
	writeFileSync(join(cwd, "app.js"), "changed after test");
	assert.ok(!currentReceipt(checks.receipt, cwd));
});

test("revision includes untracked, staged, dirty and deleted source, excluding Grub bookkeeping", t => {
	const cwd = workspace(t);
	const git = (...args: string[]) => execFileSync("git", args, { cwd, stdio: "ignore" });
	git("init");
	const seen = new Set([workspaceRevision(cwd)]);
	const assertChanged = () => {
		const revision = workspaceRevision(cwd);
		assert.ok(revision && !seen.has(revision));
		seen.add(revision);
	};
	mkdirSync(join(cwd, "src"));
	const src = join(cwd, "src", "a.js");
	writeFileSync(src, "before");
	assertChanged();
	git("add", "src");
	writeFileSync(src, "new");
	git("add", "src");
	assertChanged();
	writeFileSync(src, "dirty");
	assertChanged();
	mkdirSync(join(cwd, ".grub"));
	writeFileSync(join(cwd, ".grub", "state.json"), "meta");
	assert.ok(seen.has(workspaceRevision(cwd)));
	rmSync(join(cwd, "src"), { recursive: true });
	writeFileSync(join(cwd, "extra"), "new");
	assertChanged();
});

async function host(cwd: string) {
	const supervision = new SessionSupervision();
	const queue: string[] = [];
	const display: string[] = [];
	const hooks = new Map<string, Function>();
	let command!: RegisteredCommand;
	const api = {
		cwd, events: {}, supervision, isIdle: () => true,
		registerCommand: (name: string, cmd: RegisteredCommand) => { if (name === "grub") command = cmd; },
		on: (name: string, hook: Function) => hooks.set(name, hook),
		sendUserMessage: (text: string) => queue.push(text),
		registerMessageRenderer() {}, sendMessage({ content }: { content: string }) { display.push(content); }, appendEntry() {},
	} as unknown as ExtensionAPI;
	const ctx = {
		cwd, hasUI: true, getSettings: () => ({ locale: "en" }), ui: { notify() {}, confirm: async () => true },
		isIdle: () => true, hasPendingMessages: () => queue.length > 0,
	} as unknown as ExtensionCommandContext;
	await grubExtension(api);
	const emit = async (event: string, data: unknown) => hooks.get(event)!(data, ctx);
	const begin = async () => emit("before_agent_start", { prompt: queue.shift() });
	const end = async (status = "complete") => emit("agent_end", { messages: [{ role: "assistant", content: [
		{ type: "text", text: `<loop-state>{"status":"${status}","summary":"All good","nextStep":"Run tests"}</loop-state>` },
	] }] });
	const row = async () => (await supervision.localTasks(ctx))[0];
	const tool = createBashTool(cwd, { spawnHook: context => {
		delete context.env.NODE_TEST_CONTEXT;
		return context;
	} });
	async function bash(toolCallId: string, command: string, effective: string | null = command) {
		const event = { toolName: "bash", toolCallId };
		await emit("tool_execution_start", { ...event, args: { command } });
		const result = await tool.execute(toolCallId, { command });
		assert.equal((result.details as { exitCode?: number }).exitCode, 0);
		if (effective !== null) {
			await emit("tool_result", { ...event, input: { command: effective }, ...result, isError: false });
		}
		await emit("tool_execution_end", { ...event, result, isError: false });
	}
	return { api, cwd, ctx, queue, display, row, command, emit, begin, end, bash, tool };
}

function checklist(goal: string) {
	return {
		goal, version: 1 as const,
		features: Array.from({ length: 15 }, (_, i) => ({
			id: `step-${i}`, description: `Feature ${i}`, category: "functional" as const, steps: ["check output"], passes: false,
		})),
	};
}

async function fixture(t: test.TestContext, manual = false) {
	const h = await host(workspace(t));
	const { command, ctx, cwd, begin, end } = h;
	await command.handler("Build a module" + (manual ? " --manual" : ""), ctx);
	await begin();
	const task = discoverActiveTasks(cwd)[0].task;
	const list = checklist(task.goal);
	writeFeatureList(task.featureListPath, list);
	await end("continue");
	const initialized = loadState(task.stateFilePath)!.task;
	assert.equal(initialized.phase, "execution", initialized.lastError);
	await begin();
	const passing = { ...list, features: list.features.map(f => ({ ...f, passes: true, evidence: `Observed ${f.id} output` })) };
	writeFeatureList(task.featureListPath, passing);
	const state = () => loadState(task.stateFilePath)!.task;
	return { ...h, task, passing, state };
}

test("Grub only finishes with a real current test result from its own dispatch", async t => {
	const h = await fixture(t);
	const testPath = join(h.cwd, "hello.test.js");
	const args = { command: "node --test" };
	writeFileSync(testPath, "throw Error('broken')");
	await assert.rejects(h.tool.execute("failed", args), /code 1/);
	writeFileSync(testPath, "require('node:test')('works', () => {})");
	const run = (toolCallId: string) => h.bash(toolCallId, args.command);
	await h.end();
	assert.equal(h.state().status, "running");
	assert.deepEqual(readFeatureList(h.task.featureListPath), checklist(h.task.goal));
	await h.begin();
	await h.end("continue");
	await run("unowned");
	await h.begin();
	writeFeatureList(h.task.featureListPath, h.passing);
	await h.end();
	assert.equal(h.state().status, "running");
	assert.deepEqual(readFeatureList(h.task.featureListPath), checklist(h.task.goal));
	await h.begin();
	writeFeatureList(h.task.featureListPath, h.passing);
	await run("stale");
	writeFileSync(join(h.cwd, "main.js"), "changed");
	await h.end();
	assert.equal(h.state().status, "running");
	assert.deepEqual(readFeatureList(h.task.featureListPath), checklist(h.task.goal));
	await h.begin();
	writeFeatureList(h.task.featureListPath, h.passing);
	await run("fresh");
	await h.end();
	assert.equal(h.queue.length, 0);
	assert.equal(h.state().status, "complete");
	assert.equal(h.state().contract, undefined);
	assert.equal(h.state().verification?.toolCallId, "fresh");
	assert.equal((await h.row()).status, "complete");
});

test("manual acceptance requires a local confirmation and expires on workspace or evidence changes", async t => {
	const h = await fixture(t, true);
	await h.end();
	assert.equal(h.queue.length, 0);
	assert.equal((await h.row()).status, "review");
	assert.throws(() => h.command.supervision!.validate!("verify"), /locally/);
	await h.command.handler("verify", { ...h.ctx, supervised: true });
	assert.equal(h.state().status, "running");
	h.ctx.ui.confirm = async () => false;
	await (await h.row()).actions!.verify!();
	assert.equal(h.state().status, "running");
	h.ctx.ui.confirm = async () => {
		writeFileSync(join(h.cwd, "app"), "different");
		return true;
	};
	await h.command.handler("verify", h.ctx);
	assert.equal(h.state().status, "running");
	await (await h.row()).actions!.resume!();
	await h.begin();
	await h.end();
	h.ctx.ui.confirm = async () => true;
	writeFeatureList(h.task.featureListPath, {
		...h.passing, features: h.passing.features.map(f => ({ ...f, evidence: "different" })),
	});
	await h.command.handler("verify", h.ctx);
	assert.equal(h.state().status, "running");
	writeFeatureList(h.task.featureListPath, h.passing);
	await (await h.row()).actions!.verify!();
	assert.equal(h.state().verification?.kind, "manual");
	assert.equal(h.state().status, "complete");
});

test("task center can resume the selected stopped Grub run after restart", async t => {
	const h = await fixture(t);
	await (await h.row()).actions!.pause!();
	assert.equal(h.state().status, "stopped");
	await h.emit("session_shutdown", {});
	const supervision = new SessionSupervision();
	await grubExtension({ ...h.api, events: {} as ExtensionAPI["events"], supervision });
	await h.emit("session_start", {});
	const [paused] = await supervision.localTasks(h.ctx);
	assert.equal(paused.id, `grub/${h.task.id}`);
	await paused.actions!.resume!();
	assert.equal(h.state().status, "running");
	assert.equal(h.queue.length, 1);
	assert.equal(h.state().verification, undefined);
});

async function repairFixture(t: test.TestContext, cwd = workspace(t)) {
	const h = await host(cwd);
	const source = join(cwd, "limit.mjs");
	writeFileSync(source, "export const full = n => n > 10;");
	writeFileSync(join(cwd, "empty.test.mjs"), "import test from 'node:test'; test('works', () => {});");
	await h.command.handler("--bugfix Fix capacity at equality", h.ctx);
	const task = discoverActiveTasks(cwd)[0].task;
	assert.match(h.queue[0], /mutants/);
	assert.doesNotMatch(h.queue[0], /15-40/);
	const state = () => loadState(task.stateFilePath)!.task;
	const spec = join(task.harnessDirectory, "spec.mjs");
	writeFileSync(spec, `
import {full} from "../../limit.mjs";
export const count = 16;
export const generate = (i, random) => i < 2 ? 10 + i : random() * 100;
export const expected = n => n >= 10;
export const actual = full;
export const mutants = [n => n > 10, n => n < 10];
`);
	const baseline = verificationCommand(task.id, "baseline");
	const candidate = verificationCommand(task.id, "candidate");
	const fix = () => {
		writeFileSync(source, "export const full = n => n >= 10;");
		const list = task.featureListBaseline!;
		writeFeatureList(task.featureListPath, { ...list,
			features: list.features.map(item => ({ ...item, passes: true, evidence: "At capacity, full(10) is true." })) });
	};
	return { ...h, task, state, source, spec, baseline, candidate, fix };
}

test("repeated blocked reports can stop setup without advancing an unverified repair", async t => {
	const h = await repairFixture(t);
	for (let attempt = 1; attempt <= 3; attempt++) {
		await h.begin();
		await h.end("blocked");
		assert.equal(h.state().phase, "initializer");
		assert.equal(h.state().contract?.baseline, undefined);
		assert.equal(h.state().status, attempt === 3 ? "blocked" : "running");
	}
	assert.equal(h.queue.length, 0);
});

test("a repair in a Git subdirectory ignores only root and working directory metadata", async t => {
	const root = workspace(t);
	const git = (...args: string[]) => execFileSync("git", args, { cwd: root, stdio: "ignore" });
	git("init");
	const cwd = join(root, "packages", "app");
	mkdirSync(cwd, { recursive: true });
	const h = await repairFixture(t, cwd);
	const initial = h.task.contract!.initial;
	for (const dir of [join(root, ".grub"), join(cwd, ".catui", "traces"), join(cwd, ".catui-harness")]) {
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "meta"), "ignored");
	}
	git("add", "-f", ".grub", "packages/app/.grub", "packages/app/.catui", "packages/app/.catui-harness");
	assert.equal(workspaceRevision(cwd), initial);
	await h.begin();
	await h.bash("baseline", h.baseline);
	await h.end("continue");
	assert.equal(h.state().phase, "execution", h.state().lastError);
	const sibling = join(root, "packages", "app-two", ".grub");
	mkdirSync(sibling, { recursive: true });
	writeFileSync(join(sibling, "meta"), "included");
	git("add", "-f", "packages/app-two/.grub");
	const changed = workspaceRevision(cwd);
	assert.ok(changed && changed !== initial);
	appendFileSync(h.source, "\n");
	assert.notEqual(workspaceRevision(cwd), changed);
});

test("explicit bugfix goals cannot be mistaken for Grub controls", async t => {
	for (const goal of ["stop duplicating messages", "status reports stale data", "resume fails", "list", "verify", "help"]) {
		const parsed = parseGrubCommand(`--bugfix ${goal}`);
		assert.equal(parsed.type, "start");
		assert.equal(parsed.goal, goal);
		assert.equal(parsed.kind, "bugfix");
	}
	const h = await repairFixture(t);
	await h.command.handler("--bugfix stop duplicating messages", h.ctx);
	assert.match(h.display.at(-1)!, /already running/);
	assert.equal(h.state().status, "running");
	assert.equal(h.queue.length, 1);
	await h.command.handler("stop", h.ctx);
	assert.equal(h.state().status, "stopped");
});

test("failed verifier installation releases the task so a new repair can start", async t => {
	const h = await host(workspace(t));
	const start = GrubController.prototype.start;
	t.mock.method(GrubController.prototype, "start", function (this: GrubController, ...args: Parameters<typeof start>) {
		const task = start.apply(this, args);
		writeFileSync(join(task.harnessDirectory, "baseline.mjs"), "changed");
		return task;
	}, { times: 1 });
	await h.command.handler("--bugfix Fix capacity", h.ctx);
	assert.equal(h.queue.length, 0);
	assert.match(h.display.at(-1)!, /runner changed/);
	assert.equal(discoverActiveTasks(h.cwd, true)[0].task.status, "failed");
	await h.command.handler("--bugfix Retry capacity", h.ctx);
	assert.equal(h.queue.length, 1);
	assert.equal(discoverActiveTasks(h.cwd)[0].task.goal, "Retry capacity");
});

test("resuming a changed verifier reports failure and permits a new repair", async t => {
	const h = await repairFixture(t);
	await h.command.handler("stop", h.ctx);
	appendFileSync(join(h.task.harnessDirectory, "baseline.mjs"), "\n");
	const fresh = await host(h.cwd);
	await fresh.command.handler("resume", fresh.ctx);
	assert.match(fresh.display.at(-1)!, /runner changed/);
	assert.equal(h.state().status, "failed");
	assert.equal(fresh.queue.length, 0);
	await fresh.command.handler("--bugfix Retry capacity", fresh.ctx);
	assert.equal(fresh.queue.length, 1);
	assert.equal(discoverActiveTasks(h.cwd)[0].task.goal, "Retry capacity");
});

test("bug repair freezes the observed baseline, rejects unrelated successes and checks the final revision", async t => {
	const h = await repairFixture(t);
	assert.match((await h.begin()).appendSystemPrompt, /verifier author/);
	await h.bash("absent", h.baseline, null);
	await h.end("continue");
	assert.equal(h.state().phase, "initializer");
	await h.begin();
	await h.bash("rewritten", h.baseline, "node --test empty.test.mjs");
	await h.end("continue");
	assert.equal(h.state().phase, "initializer");
	await h.begin();
	await h.bash("original", h.baseline);
	await h.end("continue");
	assert.equal(h.state().phase, "execution", h.state().lastError);
	assert.equal(h.state().contract?.baseline?.failed, 1);
	await h.command.handler("status --json", h.ctx);
	const { active } = JSON.parse(h.display.at(-1)!);
	assert.deepEqual(active.bugfix, active.contract);
	assert.equal(active.bugfix.baseline.failed, 1);
	assert.match((await h.begin()).appendSystemPrompt, /repairer/);
	h.fix();
	await h.bash("irrelevant", "node --test empty.test.mjs");
	await h.end();
	assert.equal(h.state().status, "running");
	await h.begin();
	await h.bash("stale", h.candidate);
	appendFileSync(h.source, "\n");
	await h.end();
	assert.equal(h.state().status, "running");
	await h.begin();
	await h.bash("green", h.candidate);
	await h.end();
	assert.equal(h.state().status, "complete");
	assert.equal(h.state().contract?.candidate?.holdout, 4);
	assert.equal(h.state().contract?.candidate?.toolCallId, "green");
	await h.command.handler("status", h.ctx);
	assert.match(h.display.at(-1)!, /2 mutants detected.*4 fresh cases/);
});

test("bugfix refuses a changed baseline, changed spec and cross-dispatch proof after resume", async t => {
	const h = await repairFixture(t);
	const original = readFileSync(h.source);
	await h.begin();
	appendFileSync(h.source, "\n");
	await h.bash("edited", h.baseline);
	await h.end("continue");
	assert.equal(h.state().phase, "initializer");
	writeFileSync(h.source, original);
	await h.begin();
	await h.bash("base", h.baseline);
	await h.end("continue");
	const frozen = h.state().contract?.baseline;
	assert.ok(frozen);
	await h.begin();
	h.fix();
	const saved = readFileSync(h.spec);
	appendFileSync(h.spec, "\n");
	await h.bash("altered", h.candidate);
	await h.end();
	assert.equal(h.state().status, "running");
	writeFileSync(h.spec, saved);
	await h.begin();
	await h.bash("interrupted", h.candidate);
	await h.command.handler("stop", h.ctx);
	const fresh = await host(h.cwd);
	await fresh.command.handler("resume", fresh.ctx);
	assert.deepEqual(h.state().contract?.baseline, frozen);
	assert.equal(h.state().contract?.candidate, undefined);
	await fresh.begin();
	await fresh.end();
	assert.equal(h.state().status, "running");
	await fresh.begin();
	await fresh.bash("fresh", h.candidate);
	await fresh.end();
	assert.equal(h.state().status, "complete");
});

test("manual review cannot bypass a frozen verifier", async t => {
	const h = await host(workspace(t));
	await h.command.handler("--manual --bugfix Repair", h.ctx);
	assert.match(h.display.at(-1)!, /separately/);
	assert.equal(h.queue.length, 0);
});

test("contract modes are exclusive and preserve quoted paths and literal goal flags", () => {
	for (const kind of ["bugfix", "feature", "refactor", "checks"]) {
		const result = parseGrubCommand(`--${kind} --spec "tests/my spec.mjs" stop -- --manual`);
		assert.ok(result.type === "start");
		assert.equal(result.kind, kind);
		assert.equal(result.spec, "tests/my spec.mjs");
		assert.equal(result.goal, "stop --manual");
		assert.equal(getGrubArgumentCompletions("--" + kind)?.[0].value, "--" + kind);
	}
	for (const bad of ["--feature --manual", "--refactor --feature", "--bugfix --refactor",
		"--feature=x", "--feature --spec", "--manual --spec file.mjs", "--feature --spec '' other.mjs",
		"--checks --feature", "--manual --checks",
		"--refactor --spec foo.json", "--refactor --spec=a.mjs --spec=b.mjs"]) {
		assert.equal(parseGrubCommand(bad + " Build").type, "help", bad);
	}
	const report = { phase: "baseline", kind: "feature", corpus: "a".repeat(64), count: 8, failed: 8, holdout: 0, mutants: 2 } as const;
	assert.equal(validReport(report, "baseline", "feature"), true);
	assert.equal(validReport(report, "baseline", "refactor"), false);
	assert.equal(validReport(report, "baseline", "bugfix"), false);
	assert.equal(validReport({ ...report, kind: "bugfix" }, "baseline", "bugfix"), false);
});

test("--checks freezes the generated table only after a valid multi-item initializer", async t => {
	const h = await host(workspace(t));
	writeFileSync(join(h.cwd, "values.mjs"), "export const unique = xs => xs.length;");
	await h.command.handler("--checks Count distinct values", h.ctx);
	const task = discoverActiveTasks(h.cwd)[0].task;
	const state = () => loadState(task.stateFilePath)!.task;
	const command = verificationCommand(task.id, "baseline", false, "checks");
	assert.match(h.queue[0], /Write spec\.mjs/);
	assert.match(h.queue[0], /15-40/);
	assert.doesNotMatch(h.queue[0], /Do not edit project files or feature-list/);
	assert.match((await h.begin()).appendSystemPrompt, /INITIALIZER/);
	writeFileSync(join(task.harnessDirectory, "spec.mjs"), `export { unique as actual } from "../../values.mjs";
export const count = 8;
export const cases = [[["$id","$id"],1,2,1],[["$id","b"],2,2,1]];`);
	await h.bash("early", command);
	await h.end("continue");
	assert.equal(state().phase, "initializer");
	assert.match(state().lastError!, /15-40/);
	await h.begin();
	writeFeatureList(task.featureListPath, checklist(task.goal));
	await h.end("continue");
	assert.equal(state().phase, "initializer");
	assert.match(state().lastError!, /baseline/);
	await h.begin();
	await h.bash("fresh", command);
	await h.end("continue");
	assert.equal(state().phase, "execution");
	assert.equal(state().contract!.baseline!.toolCallId, "fresh");
	assert.ok(state().contract!.baseline!.failed > 0);
	const saved = JSON.parse(readFileSync(task.stateFilePath, "utf8"));
	delete saved.task.featureListBaseline;
	writeFileSync(task.stateFilePath, JSON.stringify(saved));
	assert.equal(loadState(task.stateFilePath), null);
});

test("a bare project spec verifies a multi-item task across retries, resume and the final revision", async t => {
	const cwd = workspace(t);
	const h = await host(cwd);
	const source = join(cwd, "values.mjs");
	writeFileSync(source, "export const unique = xs => new Set(xs).size;");
	writeFileSync(join(cwd, "value checks.mjs"), `export { unique as actual } from "./values.mjs";
export const count = 8;
export const cases = [[["$id","$id"],1,2,1],[["$id","b"],2,2,1]];`);
	writeFileSync(join(cwd, "values.test.mjs"), `import test from 'node:test';
import { equal } from 'node:assert/strict';
import { unique } from './values.mjs';
test('distinct values', () => equal(unique([1,1,2]), 2));`);
	await h.command.handler('--spec "value checks.mjs" stop exposing duplicate values', h.ctx);
	const task = discoverActiveTasks(cwd)[0].task;
	assert.equal(task.contract?.kind, "checks");
	assert.equal(task.featureListBaseline, undefined);
	assert.match(h.queue[0], /15-40/);
	const baseline = verificationCommand(task.id, "baseline", false, "checks");
	const candidate = verificationCommand(task.id, "candidate", false, "checks");
	assert.ok(h.queue[0].includes(baseline));
	const state = () => loadState(task.stateFilePath)!.task;
	const list = checklist(task.goal);
	const passing = list.features.map(item => ({ ...item, passes: true, evidence: `Observed ${item.id} output` }));
	const first = { ...list, features: [passing[0], ...list.features.slice(1)] };
	await h.begin();
	writeFeatureList(task.featureListPath, first);
	await h.end("continue");
	assert.equal(state().phase, "initializer");
	assert.match(state().lastError!, /baseline/);
	await h.begin();
	await h.bash("original", baseline);
	await h.end("continue");
	assert.equal(state().phase, "execution");
	assert.deepEqual(readFeatureList(task.featureListPath), list);
	const frozen = state().contract!.baseline!;
	assert.equal(frozen.failed, 0);
	assert.ok(h.queue[0].includes(candidate));
	assert.doesNotMatch(h.queue[0], /single item/);

	assert.match((await h.begin()).appendSystemPrompt, /CODING AGENT/);
	writeFileSync(source, "export const unique = xs => Array.from(new Set(xs)).length;");
	await h.bash("first", "node --test values.test.mjs");
	writeFeatureList(task.featureListPath, first);
	await h.end("continue");
	assert.deepEqual(state().featureListBaseline, first);
	await h.begin();
	writeFeatureList(task.featureListPath, { ...list, features: passing });
	await h.end("continue");
	assert.deepEqual(readFeatureList(task.featureListPath), first);
	await h.command.handler("stop", h.ctx);
	const resumed = await host(cwd);
	await resumed.command.handler("resume", resumed.ctx);
	assert.deepEqual(state().contract?.baseline, frozen);
	assert.deepEqual(state().featureListBaseline, first);
	await resumed.begin();
	writeFeatureList(task.featureListPath, { ...list, features: passing });
	await resumed.bash("suite", "node --test values.test.mjs");
	await resumed.end();
	assert.equal(state().status, "running");
	assert.match(state().lastDecision!.nextStep!, /candidate/);
	await resumed.begin();
	await resumed.bash("stale", candidate);
	appendFileSync(source, "\n");
	await resumed.end();
	assert.equal(state().status, "running");
	await resumed.begin();
	await resumed.bash("superseded", candidate);
	await resumed.bash("unrelated", "node --test values.test.mjs");
	await resumed.end();
	assert.equal(state().status, "running");
	await resumed.begin();
	await resumed.bash("final", candidate);
	await resumed.end();
	assert.equal(state().status, "complete");
	assert.equal(state().contract?.candidate?.toolCallId, "final");
	assert.equal(state().contract?.candidate?.corpus, frozen.corpus);
	assert.equal(state().featureListBaseline?.features.length, 15);
});

test("project feature spec is pinned before edits, remains private to its path and requires a fresh proof", async t => {
	const cwd = workspace(t);
	const h = await host(cwd);
	const file = join(cwd, "values.mjs");
	const path = join(cwd, "my #spec.mjs");
	writeFileSync(file, "export const version = 1;");
	const spec = `import * as api from "./values.mjs";
export const actual = xs => api.unique?.(xs) ?? null;
export const count = 8;
export const cases = [[["$id","$id"],1,2,1],[["$id","b"],2,2,1]];`;
	writeFileSync(path, spec);
	await h.command.handler('--feature --spec "./my #spec.mjs" Count unique values', h.ctx);
	const task = discoverActiveTasks(cwd)[0].task;
	const state = () => loadState(task.stateFilePath)!.task;
	assert.match(h.queue[0], /pinned project spec/);
	assert.doesNotMatch(h.queue[0], /Write only spec/);
	appendFileSync(path, "\n");
	await h.begin();
	await h.bash("altered-source", verificationCommand(task.id, "baseline", false, "feature"));
	await h.end("continue");
	assert.equal(state().phase, "initializer");
	assert.match(state().lastError!, /Verifier files changed/);
	writeFileSync(path, spec);
	await h.begin();
	await h.bash("baseline", verificationCommand(task.id, "baseline", false, "feature"));
	await h.end("continue");
	assert.equal(state().contract?.baseline?.failed, 8);
	assert.equal(state().contract?.source?.path, "my #spec.mjs");
	await h.begin();
	writeFileSync(file, "export const unique = xs => new Set(xs).size;");
	const list = task.featureListBaseline!;
	writeFeatureList(task.featureListPath, { ...list, features: list.features.map(item => ({
		...item, passes: true, evidence: "Repeated values count only once.",
	})) });
	const candidate = verificationCommand(task.id, "candidate", false, "feature");
	appendFileSync(path, "\n");
	await h.bash("changed-spec", candidate);
	await h.end();
	assert.equal(state().status, "running");
	writeFileSync(path, spec);
	await h.begin();
	await h.bash("final", candidate);
	await h.end();
	assert.equal(state().status, "complete");
	assert.equal(state().contract?.candidate?.toolCallId, "final");
	await h.command.handler("status --json", h.ctx);
	const { lastTerminal } = JSON.parse(h.display.at(-1)!);
	assert.equal(lastTerminal.contract.kind, "feature");
	assert.equal(lastTerminal.bugfix, undefined);
});

test("a resumed refactor compares actual behavior on both samples and rejects a regression", async t => {
	const cwd = workspace(t);
	const initial = await host(cwd);
	const file = join(cwd, "count.mjs");
	writeFileSync(file, "export const count = xs => new Set(xs).size;");
	await initial.command.handler("--refactor Simplify counting", initial.ctx);
	const task = discoverActiveTasks(cwd)[0].task;
	const state = () => loadState(task.stateFilePath)!.task;
	assert.match(initial.queue[0], /original outputs/);
	await initial.begin();
	writeFileSync(join(task.harnessDirectory, "spec.mjs"), `
export { count as actual } from "../../count.mjs";
export const count = 8;
export const inputs = [["$id","$id"],["$id","b"]];`);
	await initial.bash("record", verificationCommand(task.id, "baseline", false, "refactor"));
	await initial.end("continue");
	assert.equal(state().contract?.baseline?.holdout, 2);
	await initial.command.handler("stop", initial.ctx);
	const h = await host(cwd);
	await h.command.handler("resume", h.ctx);
	await h.begin();
	const cmd = verificationCommand(task.id, "candidate", false, "refactor");
	writeFileSync(file, "export const count = xs => xs[0] === xs[1] ? 2 : 1;");
	await assert.rejects(h.tool.execute("drift", { command: cmd }), /behavior or specification changed/);
	await h.end();
	assert.equal(state().status, "running");
	await h.begin();
	writeFileSync(file, "export function count(xs) { return new Set(xs).size; }");
	const list = task.featureListBaseline!;
	writeFeatureList(task.featureListPath, { ...list, features: list.features.map(item => ({
		...item, passes: true, evidence: "Duplicate and distinct inputs match the original behavior.",
	})) });
	await h.bash("equivalent", cmd);
	await h.end();
	assert.equal(state().status, "complete");
	const { baseline, candidate } = state().contract!;
	assert.equal(candidate?.corpus, baseline?.corpus);
	assert.equal(candidate?.kind, "refactor");
	assert.notEqual(candidate?.revision, baseline?.revision);
	await h.command.handler("status", h.ctx);
	assert.match(h.display.at(-1)!, /10 observations matched/);
});

test("invalid, linked and out-of-project specs do not start a task or execute code", async t => {
	const cwd = workspace(t);
	const h = await host(cwd);
	const outside = workspace(t);
	writeFileSync(join(outside, "spec.mjs"), 'throw Error("never import on setup");');
	symlinkSync(outside, join(cwd, "linked"), "junction");
	for (const path of ["../spec.mjs", "/tmp/spec.mjs", ".grub/spec.mjs", "linked/spec.mjs", "missing.mjs"]) {
		await h.command.handler(`--feature --spec ${path} Add a feature`, h.ctx);
		assert.equal(h.queue.length, 0, path);
		assert.equal(discoverActiveTasks(cwd).length, 0);
	}
});

test("older bugfix records migrate, but conflicting contracts or mismatched policies are invalid", async t => {
	const h = await repairFixture(t);
	await h.begin();
	await h.bash("record", h.baseline);
	await h.end("continue");
	const path = h.task.stateFilePath;
	const data = JSON.parse(readFileSync(path, "utf8"));
	const { contract } = data.task;
	data.task.bugfix = { initial: contract.initial, baseline: contract.baseline };
	delete data.task.bugfix.baseline.kind;
	writeFileSync(path, JSON.stringify(data));
	assert.equal(loadState(path), null);
	delete data.task.contract;
	writeFileSync(path, JSON.stringify(data));
	assert.equal(loadState(path)?.task.contract?.kind, "bugfix");
	delete data.task.bugfix;
	data.task.contract = { ...contract, kind: "feature" };
	writeFileSync(path, JSON.stringify(data));
	assert.equal(loadState(path), null);
});
