/**
 * [WHO]: Tests Grub verification, code changes, manual review and task controls
 * [FROM]: Owned extension events, real Bash tool and git or plain temporary projects
 * [TO]: Critical harness tests
 * [HERE]: test/grub-verification.test.ts - no model, credentials or network
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import type { ExtensionAPI, ExtensionCommandContext, RegisteredCommand } from "../core/extensions-host/types.js";
import { createBashTool } from "../core/tools/bash.js";
import grubExtension from "../extensions/builtin/grub/index.js";
import { discoverActiveTasks, loadState } from "../extensions/builtin/grub/grub-persistence.js";
import { writeFeatureList } from "../extensions/builtin/grub/grub-feature-list.js";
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

async function fixture(t: test.TestContext, manual = false) {
	const cwd = workspace(t);
	const supervision = new SessionSupervision();
	const queue: string[] = [];
	const hooks = new Map<string, Function>();
	let command!: RegisteredCommand;
	const api = {
		cwd, events: {}, supervision, isIdle: () => true,
		registerCommand: (_name: string, cmd: RegisteredCommand) => { command = cmd; },
		on: (name: string, hook: Function) => hooks.set(name, hook),
		sendUserMessage: (text: string) => queue.push(text),
		registerMessageRenderer() {}, sendMessage() {}, appendEntry() {},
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
	await command.handler("Build a module" + (manual ? " --manual" : ""), ctx);
	await begin();
	const task = discoverActiveTasks(cwd)[0].task;
	const list = {
		goal: task.goal, version: 1 as const,
		features: Array.from({ length: 15 }, (_, i) => ({
			id: `step-${i}`, description: `Feature ${i}`, category: "functional" as const, steps: ["check output"], passes: false,
		})),
	};
	writeFeatureList(task.featureListPath, list);
	await end("continue");
	const initialized = loadState(task.stateFilePath)!.task;
	assert.equal(initialized.phase, "execution", initialized.lastError);
	await begin();
	const passing = { ...list, features: list.features.map(f => ({ ...f, passes: true, evidence: `Observed ${f.id} output` })) };
	writeFeatureList(task.featureListPath, passing);
	const state = () => loadState(task.stateFilePath)!.task;
	const row = async () => (await supervision.localTasks(ctx))[0];
	return { api, cwd, ctx, task, queue, passing, state, row, command, emit, begin, end };
}

test("Grub only finishes with a real current test result from its own dispatch", async t => {
	const h = await fixture(t);
	const testPath = join(h.cwd, "hello.test.js");
	const tool = createBashTool(h.cwd, { spawnHook: context => {
		delete context.env.NODE_TEST_CONTEXT;
		return context;
	} });
	const args = { command: "node --test" };
	writeFileSync(testPath, "throw Error('broken')");
	await assert.rejects(tool.execute("failed", args), /code 1/);
	writeFileSync(testPath, "require('node:test')('works', () => {})");
	const run = async (toolCallId: string) => {
		await h.emit("tool_execution_start", { toolName: "bash", args, toolCallId });
		const result = await tool.execute(toolCallId, args);
		assert.equal((result.details as { exitCode?: number }).exitCode, 0);
		await h.emit("tool_execution_end", { toolName: "bash", toolCallId, result, isError: false });
	};
	await h.end();
	assert.equal(h.state().status, "running");
	await run("unowned");
	await h.begin();
	await h.end();
	assert.equal(h.state().status, "running");
	await h.begin();
	await run("stale");
	writeFileSync(join(h.cwd, "main.js"), "changed");
	await h.end();
	assert.equal(h.state().status, "running");
	await h.begin();
	await run("fresh");
	await h.end();
	assert.equal(h.queue.length, 0);
	assert.equal(h.state().status, "complete");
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
