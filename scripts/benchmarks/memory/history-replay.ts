/**
 * [WHO]: Paired historical memory probes with an optional test-then-learn arm
 * [FROM]: Frozen Git history, local SAL terrain and isolated NanoMem extension adapters
 * [TO]: history.ts and longitudinal.ts
 * [HERE]: scripts/benchmarks/memory/history-replay.ts - shared corpus, ranking and grading rules
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";
import { locateTask } from "../../../extensions/builtin/sal/anchors.js";
import { buildTerrainIndex, type TerrainSnapshot } from "../../../extensions/builtin/sal/terrain.js";
import { SAL_DEFAULT_WEIGHTS } from "../../../extensions/builtin/sal/weights.js";
import { mapEpisodeToV2 } from "../../../packages/mem-core/src/engine-episode-sync.js";
import { extractTags } from "../../../packages/mem-core/src/scoring.js";
import { setTurnContext } from "../../../packages/mem-core/src/turn-context.js";
import { baselineRevision as rev, eventPatchDigest, loadMemory } from "./load-memory.js";

const project = "example/Catui";
type Label = { signal: string; passed: boolean };
type Learn = (memoryDir: string, root: string, prompt: string, labels: Label[]) => Promise<void>;

function corpus(root: string, snapshot: TerrainSnapshot) {
	const log = execFileSync("git", [
		"log", "--reverse", "--topo-order", "--no-merges", "--abbrev=8", "--format=%x1e%h %ct %s", "--name-only", rev, "--", "*.ts",
	], {encoding: "utf8", maxBuffer: 32 * 1024 * 1024});
	return log.split("\x1e").filter(x => x.trim()).map(line => {
		const [header, ...paths] = line.trim().split(/\n+/);
		const [id, seconds, ...subject] = header.split(" ");
		const files = paths.filter(path => path.endsWith(".ts"));
		return {id, time: Number(seconds) * 1000, title: subject.join(" "), files};
	}).filter(entry => entry.files.length >= 1 && entry.files.length <= 10).map(({id, time, title, files}, index) => {
		const prompt = title.replace(/^[a-z]+(?:\([^)]*\))?!?:\s*/i, "");
		const location = locateTask({prompt, cwd: root, snapshot, weights: SAL_DEFAULT_WEIGHTS});
		const candidatePaths = location.candidates.slice(0, 4).flatMap(c =>
			[c.anchor.modulePath, c.anchor.filePath].filter((p): p is string => !!p));
		const anchor = {modulePath: location.selected?.modulePath, filePath: location.selected?.filePath, candidatePaths};
		setTurnContext("structuralAnchor", anchor);
		const iso = new Date(time).toISOString();
		const {episode} = mapEpisodeToV2({
			sessionId: id, project, date: iso.slice(0, 10), startedAt: iso, endedAt: iso, summary: title, userGoal: title,
			filesModified: files, toolsUsed: {}, keyObservations: [], errors: [], importance: 6, consolidated: false,
			tags: [...extractTags(project), ...extractTags(files.join(" "))],
		}, iso);
		const visible = files[parseInt(id.slice(0, 6), 16) % files.length];
		return {index, time, prompt, anchor, episode, visible, hidden: files.filter(file => file !== visible)};
	});
}

async function trial(factory: ExtensionFactory, memoryDir: string, root: string, prompt: string, path: string) {
	process.env.NANOMEM_MEMORY_DIR = memoryDir;
	setTurnContext("memoryRecallSnapshot", undefined);
	const hooks = new Map<string, Function>();
	let explain: Function | undefined;
	let lines: string[] = [];
	const ctx = {cwd: root, ui: {notify(text: string) { lines = text.split("\n"); }}};
	factory({
		cwd: root, on: (name: string, handler: Function) => hooks.set(name, handler),
		registerCommand(name: string, cmd: { handler: Function }) { if (name === "memory") explain = cmd.handler; },
		registerTool() {},
	} as never);
	const start = performance.now();
	const injection = await hooks.get("before_agent_start")!({prompt}, ctx);
	const elapsed = performance.now() - start;
	const content = [{type: "text", text: "Read complete"}];
	await hooks.get("tool_result")?.({toolName: "read", toolCallId: "r", input: {path}, content, isError: false}, ctx);
	const added = await hooks.get("context")?.({messages: [{role: "toolResult", toolCallId: "r", content}]}, ctx);
	await explain!("explain", ctx);
	const ids = (kind: string) => lines.filter(line => line.startsWith(kind + " episode:")).map(line => ({
		id: line.split(" ")[1], signal: line.match(/ · via ([\w-]+)$/)?.[1],
	}));
	const before = ids("episode").slice(0, 5);
	const triggered = added ? ids("event") : [];
	const ranked = [...triggered, ...before];
	const after = ranked.filter((row, i) => ranked.findIndex(r => r.id === row.id) === i).slice(0, 5);
	const promptBytes = Buffer.byteLength(injection?.appendSystemPrompt ?? "");
	const hintBytes = (added?.messages[0].content.slice(1) ?? [])
		.reduce((size: number, block: {text: string}) => size + Buffer.byteLength(block.text), 0);
	return {before, after, elapsed, timedOut: !injection, triggered: triggered.length, promptBytes, hintBytes};
}

function grade(result: Awaited<ReturnType<typeof trial>>, relevant: Set<string>) {
	const {before, after, ...stats} = result;
	const first = after.findIndex(row => relevant.has(row.id));
	const labels = !relevant.size ? [] : after.flatMap(({signal, id}) => signal ? [{signal, passed: relevant.has(id)}] : []);
	return {
		...stats, before: Number(before.some(row => relevant.has(row.id))), hit: Number(first >= 0),
		rr: first >= 0 ? 1 / (first + 1) : 0, ids: after.map(row => row.id), labels,
	};
}

export type Result = ReturnType<typeof grade>;
type Round = {available: boolean; a: Result; b: Result; online?: Result};

/** Evaluate the original holdout. A third adapter receives feedback only after all arms have been scored. */
export async function replay(learn?: Learn) {
	const {values} = parseArgs({options: {limit: {type: "string"}}});
	const limit = Number(values.limit ?? Number.MAX_SAFE_INTEGER);
	assert.ok(Number.isSafeInteger(limit) && limit > 0, "--limit must be a positive integer");
	const dir = mkdtempSync(join(tmpdir(), "memory-history-"));
	const clock = Date.now;
	try {
		const control = await loadMemory(dir, "A");
		const candidate = await loadMemory(dir, "B");
		const root = join(dir, project);
		const archive = join(dir, "terrain.tar");
		mkdirSync(root, {recursive: true});
		execFileSync("git", ["archive", "-o", archive, rev]);
		execFileSync("tar", ["xf", archive, "-C", root]);
		const snapshot = await buildTerrainIndex(root, {maxDurationMs: 20_000, maxCandidateFiles: 20_000});
		assert.equal(snapshot.scan?.truncated, false);
		Object.assign(process.env, {CATUI_MEMORY_MODE: "read-only", CATUI_MEMORY_SCOPE: "agent",
			NANOMEM_TOKEN_BUDGET: "6000", NANOMEM_LOCALE: "en", NANOMEM_TRANSFER: "0", NANOMEM_EXPERIMENT: "0"});
		delete process.env.NANOSOUL_MEMORY_STYLE;
		const history = corpus(root, snapshot);
		const tasks = history.slice(Math.floor(history.length / 2)).filter(t => t.hidden.length)
			.sort((a, b) => a.time - b.time || a.index - b.index).slice(0, limit);
		assert.ok(tasks.length, "Full repository history is required");
		const arms = learn ? [control, candidate, candidate] : [control, candidate];
		const stores = arms.map((_, index) => join(dir, "store-" + index));
		for (const store of stores) mkdirSync(join(store, "v2"), {recursive: true});
		const rounds: Round[] = [];
		const pending: {index: number; prompt: string; labels: Label[]}[] = [];
		for (const [i, task] of tasks.entries()) {
			Date.now = () => task.time;
			// Preserve the original topological split and exclude concurrent or later timestamps.
			const eligible = history.slice(0, task.index).filter(e => e.time < task.time).map(e => e.episode);
			const json = JSON.stringify(eligible);
			const outputs: Awaited<ReturnType<typeof trial>>[] = [];
			for (let j = 0; j < arms.length; j++) {
				const arm = (i + j) % arms.length;
				setTurnContext("structuralAnchor", task.anchor);
				writeFileSync(join(stores[arm], "v2/episodes.json"), json);
				outputs[arm] = await trial(arms[arm], stores[arm], root, task.prompt, task.visible);
			}
			const relevant = new Set(eligible.filter(e => e.filesModified.some(file => task.hidden.includes(file))).map(e => e.id));
			const [a, b, online] = outputs.map(output => grade(output, relevant));
			rounds.push({available: relevant.size > 0, a, b, online});
			if (!learn) continue;
			if (online.labels.length) pending.push({index: task.index, prompt: task.prompt, labels: online.labels});
			// Hold ties and out-of-order branches until every remaining task is later in both orders.
			if (tasks[i + 1]?.time === task.time) continue;
			const nextIndex = Math.min(...tasks.slice(i + 1).map(t => t.index));
			while (pending.length && pending[0].index < nextIndex) {
				const label = pending.shift()!;
				await learn(stores[2], root, label.prompt, label.labels);
			}
		}
		assert.equal(pending.length, 0);
		const patch = process.env.CATUI_MEMORY_BASELINE_PATCH ? eventPatchDigest : null;
		return {rev, patch, history: history.length, rounds};
	} finally {
		Date.now = clock;
		rmSync(dir, {recursive: true, force: true});
	}
}

/** Metrics include every case, including those without a relevant prior episode. */
export function summarize(rows: Result[]) {
	const times = rows.map(r => r.elapsed).sort((a, b) => a - b);
	const sum = (measure: (r: Result) => number) => rows.reduce((n, r) => n + measure(r), 0);
	return {
		before: sum(r => r.before), after: sum(r => r.hit), mrr5: sum(r => r.rr) / rows.length,
		p95Ms: times[Math.ceil(times.length * 0.95) - 1], timeouts: sum(r => Number(r.timedOut)), hints: sum(r => r.triggered),
		meanPromptBytes: sum(r => r.promptBytes) / rows.length, meanHintBytes: sum(r => r.hintBytes) / rows.length,
	};
}

/** Count paired hit changes independently from rank shifts. */
export function compare(control: Result[], candidate: Result[]) {
	assert.equal(control.length, candidate.length);
	return {
		won: candidate.filter((r, i) => r.hit > control[i].hit).length,
		lost: candidate.filter((r, i) => r.hit < control[i].hit).length,
		changedLists: candidate.filter((r, i) => r.ids.join(",") !== control[i].ids.join(",")).length,
	};
}
