/**
 * [WHO]: Approve, revoke and evaluate a frozen feed check for one durable task
 * [FROM]: Local agent and experiment files, cron storage and check-runtime
 * [TO]: Loop commands, scheduler precheck and offline routine driver
 * [HERE]: extensions/builtin/loop/cron/approved-check.ts
 */

import { randomUUID } from "node:crypto";
import { mkdir, readFile, realpath, rm, stat, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { childDigest, childFile, createCheckRunner, decode, digest, runner, schema, validRunId, validSnapshot } from "./check-runtime.js";
import type { Precheck } from "./cron-scheduler.js";
import { type CronTask, nextCronRunMs, readCronTasks, serializeCronWrite } from "./cron-tasks.js";

function directory(dir: string, id: string) {
	if (!/^[a-f0-9]{8}$/u.test(id)) throw new Error("Invalid durable task ID.");
	return join(dir, "cron", "checks", id);
}

function taskDigest(t: CronTask) {
	return digest(JSON.stringify([t.createdAt, t.cron, t.prompt, t.recurring, t.permanent]));
}

async function candidate(path: string, runId: string) {
	if (!validRunId(runId)) throw new Error("Expected a full frozen run ID.");
	const [source, manifest, child] = await Promise.all([
		readFile(join(path, "candidate.js"), "utf8"),
		readFile(join(path, "manifest.json"), "utf8"),
		readFile(childFile, "utf8"),
	]);
	const versions = {
		schema, runner, childDigest: childDigest(child),
		// Pin the feed-v1 public suite without shipping examples or labels.
		publicDigest: "6b636f4a416a332f76342ad058fc9eccee5006bb1419fa798f33826a5a41cc95",
		sourceDigest: digest(source),
	};
	if (manifest !== JSON.stringify(versions) || !runId.endsWith("-" + digest(manifest))) {
		throw new Error("Frozen candidate or runtime version mismatch.");
	}
	return { source, manifest, versions };
}

export async function revokeCheck(dir: string, id: string) {
	const file = join(directory(dir, id), "approval.json");
	await serializeCronWrite(dir, () => rm(file, { force: true }));
}

export async function approveCheck(
	dir: string, cwd: string, id: string, runId: string,
	confirm: (title: string, message: string) => Promise<boolean>,
) {
	const path = directory(dir, id);
	const agent = await realpath(dir);
	const task = (await readCronTasks(dir)).find((t) => t.id === id);
	if (!task?.recurring) throw new Error("Expected a durable recurring task.");
	const run = join(cwd, ".catui-build", "heuristic-learning", runId);
	const { source, manifest, versions } = await candidate(run, runId);
	const report = JSON.parse(await readFile(join(run, "report.json"), "utf8"));
	if (report.runId !== runId || report.reason !== "passed" || !["offline", "learn"].includes(report.mode) ||
		report.passed !== 12 || report.total !== 12 || report.sourceDigest !== versions.sourceDigest ||
		report.publicDigest !== versions.publicDigest) throw new Error("Expected a passing frozen run.");

	const taskHash = taskDigest(task);
	const allowed = await confirm("Allow this check to skip scheduled prompts?", [
		agent, id + " " + task.cron, JSON.stringify(task.prompt), runId,
		schema + " (seen, items), " + runner, "Source SHA-256 " + versions.sourceDigest,
	].join("\n"));
	if (!allowed) {
		await revokeCheck(dir, id);
		return false;
	}
	await serializeCronWrite(dir, async () => {
		const current = (await readCronTasks(dir)).find((t) => t.id === id);
		if (!current || taskDigest(current) !== taskHash || await realpath(dir) !== agent) {
			throw new Error("Task changed during confirmation.");
		}
		await mkdir(path, { recursive: true });
		const approval = { agent, id, taskHash, runId, ...versions, grant: randomUUID() };
		const file = join(path, "approval.json");
		await rm(file, { force: true });
		await writeFile(join(path, "candidate.js"), source);
		await writeFile(join(path, "manifest.json"), manifest);
		await writeFile(file, JSON.stringify(approval), { flag: "wx" });
	});
	return true;
}

async function readCheck(dir: string, task: CronTask) {
	const path = directory(dir, task.id);
	const approval = await readFile(join(path, "approval.json"), "utf8");
	const { runId, grant } = JSON.parse(approval);
	const file = join(path, "snapshot.json");
	const [agent, { source, versions }, raw, info] = await Promise.all([
		realpath(dir), candidate(path, runId), readFile(file, "utf8"), stat(file),
	]);
	const expected = { agent, id: task.id, taskHash: taskDigest(task), runId, ...versions, grant };
	if (typeof grant !== "string" || approval !== JSON.stringify(expected)) throw new Error("Invalid approval.");
	// A collector must publish a new snapshot after each consumed occurrence.
	const published = Math.floor(info.mtimeMs);
	const firstDue = nextCronRunMs(task.cron, published);
	const now = Date.now();
	if (published <= (task.lastFiredAt ?? task.createdAt) || published > now || !firstDue ||
		(firstDue < now && (nextCronRunMs(task.cron, firstDue) ?? Infinity) <= now)) {
		throw new Error("Stale snapshot.");
	}
	return { source, approval, raw, version: versions.childDigest };
}

export function approvedCheck(dir: string) {
	const batch = createCheckRunner();
	const check: Precheck = async (task, signal, beforeSkip) => {
		if (!task.recurring || task.durable === false || signal.aborted) return true;
		try {
			const initial = await readCheck(dir, task);
			const input: unknown = JSON.parse(initial.raw);
			if (!validSnapshot(input)) return true;
			const [output] = await batch.run(initial.source, [input], signal, initial.version);
			if (signal.aborted || decode(output) !== false) return true;
			// Validate inside the scheduler's write transaction to catch revocation
			// or a replacement snapshot even while waiting behind another writer.
			const unchanged = async () => {
				const current = await readCheck(dir, task);
				return !signal.aborted && current.approval === initial.approval && current.raw === initial.raw;
			};
			if (!beforeSkip) return !(await unchanged());
			beforeSkip(unchanged);
			return false;
		} catch {
			return true;
		}
	};
	return Object.assign(check, { close: batch.close });
}
