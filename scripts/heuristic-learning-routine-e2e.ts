/**
 * [WHO]: Offline approval, delivery and timing probe for a frozen run
 * [FROM]: Real loop scheduler, temporary agent storage and QuickJS process
 * [TO]: Developers running source or built routine acceptance
 * [HERE]: scripts/heuristic-learning-routine-e2e.ts
 */

import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { mkdtemp, rm, utimes, writeFile } from "node:fs/promises";
import { syncBuiltinESMExports } from "node:module";
import { Socket } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { mock } from "node:test";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";

const { values: { run, dist, samples } } = parseArgs({ options: {
	run: { type: "string" }, dist: { type: "boolean" }, samples: { type: "string", default: "2" },
} });
assert.ok(run);
const count = Number(samples);
assert.ok(Number.isSafeInteger(count) && count >= 2);
process.env.CODEX_SANDBOX_NETWORK_DISABLED = "1";
const root = resolve(dist ? "dist" : ".", "extensions/builtin/loop/cron");
const moduleUrl = (name: string) => pathToFileURL(join(root, name + (dist ? ".js" : ".ts"))).href;

let requests = 0;
let codexAttempts = 0;
let children = 0;
function blockNetwork(): never {
	requests++;
	throw new Error("Offline routine attempted network access.");
}
function blockProcess(): never {
	codexAttempts++;
	throw new Error("Unexpected process in offline routine.");
}
mock.method(globalThis, "fetch", blockNetwork);
mock.method(Socket.prototype, "connect", blockNetwork);
const spawn = childProcess.spawn;
mock.method(childProcess, "spawn", (file: string, args: string[], options: childProcess.SpawnOptions) => {
	if (file !== process.execPath || args.length !== 1 || args[0] !== join(root, "quickjs-child.mjs")) blockProcess();
	children++;
	return spawn(file, args, options);
});
for (const method of ["spawnSync", "exec", "execSync", "execFile", "execFileSync", "fork"] as const) {
	mock.method(childProcess, method, blockProcess);
}
syncBuiltinESMExports();

const { addCronTask, readCronTasks, DEFAULT_CRON_JITTER_CONFIG }: typeof import("../extensions/builtin/loop/cron/cron-tasks.js") =
	await import(moduleUrl("cron-tasks"));
const { createCronScheduler }: typeof import("../extensions/builtin/loop/cron/cron-scheduler.js") =
	await import(moduleUrl("cron-scheduler"));
const { approvedCheck, approveCheck, revokeCheck }: typeof import("../extensions/builtin/loop/cron/approved-check.js") =
	await import(moduleUrl("approved-check"));

const dir = await mkdtemp(join(tmpdir(), "catui-routine-"));
const minute = 60_000;
let now = Math.floor(Date.now() / minute) * minute;
mock.method(Date, "now", () => now);
const prompt = "Check feed revisions";
const deliveries: string[] = [];
const check = approvedCheck(dir);
const prechecks: number[] = [];
const ticks: number[] = [];
const elapsed: number[] = [];
const scheduler = createCronScheduler({
	dir, isLoading: () => false,
	getJitterConfig: () => ({ ...DEFAULT_CRON_JITTER_CONFIG, recurringFrac: 0 }),
	onFire: () => assert.fail("Unexpected missed task"),
	onFireTask: (task) => deliveries.push(task.prompt),
	async precheck(task, signal, register) {
		const start = performance.now();
		const wake = await check(task, signal, register);
		prechecks.push(performance.now() - start);
		return wake;
	},
});

function timings(values: number[]) {
	const warm = values.slice(1, count).sort((a, b) => a - b);
	return { cold: values[0], warmMedian: warm[Math.floor(warm.length / 2)], warmP95: warm[Math.ceil(warm.length * 0.95) - 1] };
}

try {
	const id = await addCronTask("* * * * *", prompt, true, true, dir);
	assert.ok(await approveCheck(dir, process.cwd(), id, run, async (_, description) =>
		description.includes(id) && description.includes(run)));
	await scheduler.start();
	await scheduler.tick();
	const snapshot = join(dir, "cron", "checks", id, "snapshot.json");
	const item = { source: "feed", id: "story", rev: 1 };
	for (let i = 0; i <= count; i++) {
		const revoked = i === count;
		if (revoked) await revokeCheck(dir, id);
		const updated = i === 1;
		await writeFile(snapshot, JSON.stringify({ seen: [item], items: [{ ...item, rev: updated ? 2 : 1 }] }));
		const published = new Date(now + minute / 2);
		await utimes(snapshot, published, published);
		now += minute;
		const start = performance.now();
		const work = scheduler.tick();
		ticks.push(performance.now() - start);
		await scheduler.tick();
		await work;
		elapsed.push(performance.now() - start);
		assert.equal(prechecks.length, i + 1);
		assert.deepEqual(deliveries, revoked ? [prompt, prompt] : i === 0 ? [] : [prompt]);
		assert.equal((await readCronTasks(dir))[0].lastFiredAt, now);
		assert.equal(scheduler.getNextFireTime(), now + minute);
	}
	await scheduler.stop();
	await scheduler.start();
	await scheduler.tick();
	assert.equal(scheduler.getNextFireTime(), now + minute);
	assert.equal(prechecks.length, count + 1);
	assert.equal(requests + codexAttempts, 0);
	assert.equal(children, 1);
	const report = {
		run, dist: Boolean(dist), reason: "passed", requests, codexAttempts, children,
		prechecks: prechecks.length, deliveries: deliveries.length, unchanged: 0, updated: 1, revoked: 1,
		samples: count, precheckMs: timings(prechecks), tickSyncMs: timings(ticks), throughWriteMs: timings(elapsed),
	};
	await writeFile(join(".catui-build", "heuristic-learning", run, dist ? "routine-dist.json" : "routine.json"),
		JSON.stringify(report, null, 2) + "\n");
	console.log(JSON.stringify(report));
} finally {
	await scheduler.stop();
	await check.close();
	mock.restoreAll();
	syncBuiltinESMExports();
	await rm(dir, { recursive: true, force: true });
}
