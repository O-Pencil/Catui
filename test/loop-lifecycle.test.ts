/**
 * [WHO]: Verifies loop scheduler lifecycle, local approvals and cleanup
 * [FROM]: Depends on node:test, node:assert, node:fs, node:os, node:path, extensions/builtin/loop
 * [TO]: Guards built-in extension metadata lifecycle contract for the default loop extension
 * [HERE]: test/loop-lifecycle.test.ts - focused session_start/session_shutdown coverage for loop timers
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import type { ExtensionAPI } from "../core/extensions-host/types.js";
import loopExtension from "../extensions/builtin/loop/index.js";
import { createCronScheduler } from "../extensions/builtin/loop/cron/cron-scheduler.js";
import { addCronTask } from "../extensions/builtin/loop/cron/cron-tasks.js";
import { frozenId, saveSource, versions, digest } from "../scripts/heuristic-learning/runner.js";
import { manualSource } from "../scripts/heuristic-learning/manual.js";

test("scheduler stays inactive without a directory, including assistant mode and restarts", t => {
	t.mock.timers.enable({ apis: ["setInterval"] });
	for (const assistantMode of [false, true]) {
		const scheduler = createCronScheduler({
			precheck: async () => assert.fail("inactive scheduler checked a task"),
			assistantMode,
			isLoading: () => assert.fail("inactive scheduler ticked"),
			onFire: () => assert.fail("inactive scheduler fired"),
		});
		for (let run = 0; run < 2; run++) {
			scheduler.start();
			t.mock.timers.tick(10000);
			assert.equal(scheduler.getNextFireTime(), null);
			scheduler.stop();
		}
	}
});

function createApiHarness(agentDir: string) {
	const commands = new Map<string, { handler: (args: string, ctx: unknown) => Promise<void> }>();
	const handlers = new Map<string, Array<(event?: unknown, ctx?: unknown) => unknown>>();
	const api = {
		cwd: agentDir,
		agentDir,
		events: {},
		registerTool: () => {},
		registerMessageRenderer: () => {},
		registerCommand: (name, command) => commands.set(name, command),
		appendEntry: () => {},
		sendMessage: () => {},
		executeCommand: async () => false,
		isIdle: () => true,
		on: (event: string, handler: (event?: unknown, ctx?: unknown) => unknown) => {
			const list = handlers.get(event) ?? [];
			list.push(handler);
			handlers.set(event, list);
		},
	} as unknown as ExtensionAPI;
	return { api, handlers, commands };
}

test("local confirmation binds the full run, refusal and revoke remove approval without a model turn", async t => {
	const dir = mkdtempSync(join(tmpdir(), "loop-command-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const { api, commands } = createApiHarness(dir);
	await loopExtension(api);
	const task = await addCronTask("* * * * *", "watch", true, true, dir);
	const runId = frozenId(randomUUID(), manualSource);
	const run = join(dir, ".catui-build", "heuristic-learning", runId);
	mkdirSync(run, { recursive: true });
	saveSource(run, "candidate", manualSource);
	writeFileSync(join(run, "report.json"), JSON.stringify({
		runId, mode: "offline", reason: "passed", passed: 12, total: 12, sourceDigest: digest(manualSource), ...versions,
	}));
	const approval = join(dir, "cron", "checks", task, "approval.json");
	let confirmations = 0;
	let allow = true;
	const ctx = { hasUI: true, ui: { confirm: async (_: string, detail: string) => {
		confirmations++;
		assert.ok(detail.includes(task) && detail.includes(runId) && detail.includes("feed-v1"));
		return allow;
	} } };
	const handle = commands.get("loop")!.handler;
	const approve = "approve " + task + " " + runId;
	await handle(approve, { ...ctx, supervised: true });
	await handle(approve, { ...ctx, hasUI: false });
	await handle("approve ../ invalid", ctx);
	assert.equal(confirmations, 0);
	await handle(approve, ctx);
	assert.ok(existsSync(approval));
	allow = false;
	await handle(approve, ctx);
	assert.ok(!existsSync(approval));
	allow = true;
	await handle(approve, ctx);
	await handle("revoke " + task, ctx);
	assert.equal(confirmations, 3);
	assert.ok(!existsSync(approval));
});

test("loop clears owned scheduler timers on session shutdown", async () => {
	const agentDir = mkdtempSync(join(tmpdir(), "catui-loop-lifecycle-"));
	mkdirSync(join(agentDir, ".catui"), { recursive: true });

	const originalSetInterval = globalThis.setInterval;
	const originalClearInterval = globalThis.clearInterval;
	const handles: unknown[] = [];
	const cleared = new Set<unknown>();

	globalThis.setInterval = ((handler: Parameters<typeof setInterval>[0], timeout?: number, ...args: unknown[]) => {
		const handle = { handler, timeout, args };
		handles.push(handle);
		return handle as unknown as ReturnType<typeof setInterval>;
	}) as typeof setInterval;
	globalThis.clearInterval = ((handle?: ReturnType<typeof setInterval>) => {
		cleared.add(handle);
	}) as typeof clearInterval;

	try {
		const { api, handlers } = createApiHarness(agentDir);
		await loopExtension(api);

		const start = handlers.get("session_start")?.[0];
		const shutdown = handlers.get("session_shutdown")?.[0];
		assert.ok(start, "Expected loop to register session_start.");
		assert.ok(shutdown, "Expected loop to register session_shutdown.");

		await start({ type: "session_start" }, {});
		assert.ok(handles.length >= 1, "Expected loop session_start to create at least one timer.");

		await shutdown({ type: "session_shutdown" }, {});
		for (const handle of handles) {
			assert.ok(cleared.has(handle), "Expected loop session_shutdown to clear every interval it created.");
		}
	} finally {
		globalThis.setInterval = originalSetInterval;
		globalThis.clearInterval = originalClearInterval;
		rmSync(agentDir, { recursive: true, force: true });
	}
});
