/**
 * [WHO]: Workspace-local learned weights, bounded verified repairs and anonymous opt-in transfer
 * [FROM]: Atomic file replacement, repair evidence, concept allowlist and controlled observations
 * [TO]: NanoMem advisor, ranker, local memory commands and chronological replay
 * [HERE]: packages/mem-core/src/adaptive/learning.ts
 */
import { createHash, randomUUID } from "node:crypto";
import { realpathSync } from "node:fs";
import { mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { addObservation, comparisonText, validComparison, type Comparison, type Observation } from "./experiment.js";
import { guidance } from "./semantics.js";
import { isRepairCase, type RepairCase } from "./trace.js";

const signals = ["error", "symbol", "file", "semantic", "rank", "repair", "transfer"] as const;
export type Signal = typeof signals[number];
const contexts = ["repair", "verify", "inspect", "build", "general"];
type Weight = { context: string; signal: string; passed: number; failed: number };
type Solved = { record: RepairCase; successes: number; last: number; shared: number };
export type Learning = { version: 1; weights: Weight[]; solved: Solved[]; comparisons: Comparison[] };
type Label = { signal: string; passed: boolean };
const ageLimit = 90 * 86400_000;

export function contextFor(prompt: string) {
	const text = prompt.slice(0, 4096);
	if (/\b(fix|bug|repair|error|regression|crash|fails?|failed|broken|debug|resolve)\b|修复|报错|失败|故障|异常|错误/i.test(text)) return "repair";
	if (/\b(tests?|check|verify|validate|spec)\b|测试|验证|检查/i.test(text)) return "verify";
	if (/\b(find|review|explain|locate|why|investigate|inspect)\b|分析|解释|查找|为什么|排查/i.test(text)) return "inspect";
	if (/\b(add|implement|support|build|create|extend|introduce)\b|实现|新增|创建|增加|支持/i.test(text)) return "build";
	return "general";
}

/** Shrink small samples towards neutral. Discount old evidence as the window fills. */
export function weightFor(state: Learning, context: string, signal: Signal) {
	const row = state.weights.find(w => w.context === context && w.signal === signal);
	return row ? (row.passed - row.failed) / (row.passed + row.failed + 6) : 0;
}

function learn(state: Learning, prompt: string, labels: Label[]) {
	const context = contextFor(prompt);
	for (const { signal, passed } of labels) {
		if (!signals.includes(signal as Signal)) continue;
		let row = state.weights.find(w => w.signal === signal && w.context === context);
		if (!row) {
			row = { context, signal, passed: 0, failed: 0 };
			state.weights.push(row);
		}
		if (row.passed + row.failed >= 64) {
			row.passed = Math.floor(row.passed * 0.75);
			row.failed = Math.floor(row.failed * 0.75);
		}
		row[passed ? "passed" : "failed"]++;
	}
}

export const emptyLearning = (): Learning => ({ version: 1, solved: [], weights: [], comparisons: [] });

function location(memoryDir: string, root: string) {
	let canonical: string;
	try { canonical = realpathSync(root); } catch { canonical = resolve(root); }
	const key = createHash("sha256").update(canonical).digest("hex") + ".json";
	const dir = join(memoryDir, "adaptive");
	return { key, local: join(dir, key), shared: join(dir, "shared", key) };
}

async function readLocal(path: string): Promise<Learning> {
	const text = await readFile(path, "utf8").catch(error => {
		if (error.code !== "ENOENT") throw error;
	});
	if (text === undefined) return emptyLearning();
	const data = JSON.parse(text) as Learning;
	if (data?.version !== 1 || !Array.isArray(data.solved) || !Array.isArray(data.weights) || !Array.isArray(data.comparisons)) {
		throw new Error("Unsupported adaptive memory format");
	}
	data.weights = data.weights.filter(w => w && contexts.includes(w.context) && signals.includes(w.signal as Signal)
		&& [w.passed, w.failed].every(x => Number.isInteger(x) && x >= 0 && x <= 64)).slice(0, contexts.length * signals.length);
	data.comparisons = data.comparisons.filter(validComparison).slice(0, 128);
	data.solved = data.solved.filter(s => s && isRepairCase(s.record) && Number.isSafeInteger(s.successes) && s.successes > 0
		&& Number.isSafeInteger(s.shared) && s.shared >= 0 && s.shared <= s.successes
		&& Number.isFinite(s.last) && Date.now() - s.last <= ageLimit).slice(0, 96);
	return data;
}

export function loadLearning(memoryDir: string, root: string) {
	return readLocal(location(memoryDir, root).local).catch(emptyLearning);
}

/** Only read reviewed concept IDs from opt-in projections. Never open a different workspace's local file. */
export async function transferred(memoryDir: string, root: string) {
	const { key, shared } = location(memoryDir, root);
	const files = await readdir(dirname(shared), { withFileTypes: true }).catch(() => []);
	const available = new Set<string>();
	const peers = files.filter(file => file.isFile() && file.name !== key && /^[0-9a-f]{64}\.json$/.test(file.name)).slice(0, 64);
	await Promise.all(peers.map(async file => {
		try {
			const data = JSON.parse(await readFile(join(dirname(shared), file.name), "utf8"));
			if (!Array.isArray(data)) return;
			for (const row of data.slice(0, 96)) {
				if (typeof row?.concept === "string" && guidance(row.concept) && Number.isFinite(row.time)
					&& Date.now() - row.time <= ageLimit) available.add(row.concept);
			}
		} catch { /* An unavailable projection cannot contribute advice. */ }
	}));
	return available;
}

async function replace(path: string, value: unknown) {
	await mkdir(dirname(path), { recursive: true, mode: 0o700 });
	const temp = path + "." + randomUUID();
	try {
		await writeFile(temp, JSON.stringify(value), { mode: 0o600, flag: "wx" });
		await rename(temp, path);
	} finally {
		await rm(temp, { force: true });
	}
}

async function update(memoryDir: string, root: string, mutate: (state: Learning) => boolean) {
	const { local, shared } = location(memoryDir, root);
	await mkdir(dirname(local), { recursive: true, mode: 0o700 });
	const lock = local + ".lock";
	for (let attempt = 0; ; attempt++) {
		try {
			await (await open(lock, "wx", 0o600)).close();
			break;
		} catch (error) {
			if ((error as NodeJS.ErrnoException).code !== "EEXIST" || attempt >= 40) throw error;
			const info = await stat(lock).catch(() => undefined);
			if (info && Date.now() - info.mtimeMs > 120_000) await rm(lock, { force: true });
			await delay(10);
		}
	}
	try {
		const data = await readLocal(local);
		if (!mutate(data)) return false;
		const publicRows = data.solved.filter(s => s.shared >= 2 && guidance(s.record.diagnosis))
			.map(s => ({ concept: s.record.diagnosis, time: s.last }));
		if (publicRows.length) await replace(shared, publicRows);
		else await rm(shared, { force: true });
		await replace(local, data);
		return true;
	} finally {
		await rm(lock, { force: true });
	}
}

export async function recordOutcomes(memoryDir: string, root: string, prompt: string, labels: Label[],
	evidence?: { cases: RepairCase[]; share: boolean; sample?: Observation }) {
	if (!labels.length && !evidence?.cases.length && !evidence?.sample) return;
	await update(memoryDir, root, data => {
		learn(data, prompt, labels);
		if (evidence?.sample) addObservation(data.comparisons, evidence.sample);
		for (const record of evidence?.cases ?? []) {
			const index = data.solved.findIndex(s => s.record.id === record.id);
			const previous = index < 0 ? undefined : data.solved.splice(index, 1)[0];
			data.solved.unshift({ record, successes: (previous?.successes ?? 0) + 1, last: Date.now(),
				shared: evidence?.share ? (previous?.shared ?? 0) + 1 : 0 });
		}
		data.solved.splice(96);
		return true;
	});
}

export async function forgetLearning(memoryDir: string, root: string, id: string) {
	const snapshot = await loadLearning(memoryDir, root);
	if (!snapshot.solved.some(s => s.record.id === id) && !snapshot.comparisons.some(c => c.id === id)) return false;
	return update(memoryDir, root, data => {
		data.solved = data.solved.filter(s => s.record.id !== id);
		data.comparisons = data.comparisons.filter(c => c.id !== id);
		return true;
	});
}

export function learningReport(state: Learning, id?: string) {
	const lines = ["Verified repairs " + state.solved.length + " · comparisons " + state.comparisons.length];
	if (!id) for (const w of state.weights) {
		lines.push(w.context + "/" + w.signal + " · " + w.passed + " passed, " + w.failed + " failed · weight "
			+ weightFor(state, w.context, w.signal as Signal).toFixed(2));
	}
	for (const { record, successes, shared } of state.solved.filter(s => !id || s.record.id === id).slice(0, 12)) {
		lines.push(record.id + " · " + record.diagnosis + " · " + successes + " verified" + (shared >= 2 && guidance(record.diagnosis) ? " · shared class" : ""));
	}
	for (const row of state.comparisons.filter(c => !id || c.id === id).slice(0, 12)) lines.push(comparisonText(row));
	if (id && lines.length === 1) lines.push("No local evidence for this ID.");
	return lines.join("\n");
}
