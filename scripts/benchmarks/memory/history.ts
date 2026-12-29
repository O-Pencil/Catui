/**
 * [WHO]: Compare paired retrieval before and after a tool observation on real repository history
 * [FROM]: Git, SAL, baseline and candidate NanoMem adapters operating on isolated episode tables
 * [TO]: Run with node --import tsx scripts/benchmarks/memory/history.ts from the repo root
 * [HERE]: scripts/benchmarks/memory/history.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { baselineRevision as rev, loadMemory } from "./load-memory.js";
import { buildTerrainIndex } from "../../../extensions/builtin/sal/terrain.js";
import { locateTask } from "../../../extensions/builtin/sal/anchors.js";
import { SAL_DEFAULT_WEIGHTS } from "../../../extensions/builtin/sal/weights.js";
import { mapEpisodeToV2 } from "../../../packages/mem-core/src/engine-episode-sync.js";
import { extractTags } from "../../../packages/mem-core/src/scoring.js";
import { setTurnContext } from "../../../packages/mem-core/src/turn-context.js";
import type { EpisodeMemory } from "../../../packages/mem-core/src/types-v2.js";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";

const dir = mkdtempSync(join(tmpdir(), "memory-history-"));
const project = "example/Catui";
const root = join(dir, project);
const memory = join(dir, "store");
const clock = Date.now;
const history = execFileSync("git", [
	"log", "--reverse", "--topo-order", "--no-merges", "--abbrev=8", "--format=%x1e%h %ct %s", "--name-only", rev, "--", "*.ts"
], { encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }).split("\x1e").filter(x => x.trim()).map(line => {
	const [header, ...paths] = line.trim().split(/\n+/);
	const [id, seconds, ...subject] = header.split(" ");
	return { id, time: Number(seconds) * 1000, title: subject.join(" "), files: paths.filter(path => path.endsWith(".ts")) };
}).filter(entry => entry.files.length >= 1 && entry.files.length <= 10);

async function trial(factory: ExtensionFactory, prompt: string, path: string) {
	const hooks = new Map<string, Function>();
	let explain: Function | undefined;
	let lines: string[] = [];
	const ctx = { cwd: root, ui: { notify(text: string) { lines = text.split("\n"); } } };
	factory({
		cwd: root, on: (name: string, handler: Function) => hooks.set(name, handler),
		registerCommand(name: string, cmd: { handler: Function }) { if (name === "memory") explain = cmd.handler; },
		registerTool() {},
	} as never);
	const start = performance.now();
	const injection = await hooks.get("before_agent_start")!({ prompt }, ctx);
	const elapsed = performance.now() - start;
	const content = [{type: "text", text: "Read complete"}];
	await hooks.get("tool_result")?.({toolName: "read", toolCallId: "r", input: {path}, content, isError: false}, ctx);
	const added = await hooks.get("context")?.({messages: [{role: "toolResult", toolCallId: "r", content}]}, ctx);
	await explain!("explain", ctx);
	const ids = (kind: string) => lines.filter(x => x.startsWith(kind + " episode:")).map(line => line.split(" ")[1]);
	const before = ids("episode").slice(0, 5);
	const triggered = added ? ids("event") : [];
	const after = [...new Set([...triggered, ...before])].slice(0, 5);
	return {before, after, elapsed, timedOut: !injection, triggered: triggered.length};
}

try {
	const control = await loadMemory(dir, "A");
	const candidate = await loadMemory(dir, "B");
	// Freeze the identical structural context for both arms, independent of local changes.
	const archive = join(dir, "terrain.tar");
	mkdirSync(root, {recursive: true});
	execFileSync("git", ["archive", "-o", archive, rev]);
	execFileSync("tar", ["xf", archive, "-C", root]);
	const snapshot = await buildTerrainIndex(root, {maxDurationMs: 20_000, maxCandidateFiles: 20_000});
	assert.equal(snapshot.scan?.truncated, false);
	mkdirSync(join(memory, "v2"), {recursive: true});
	Object.assign(process.env, {CATUI_MEMORY_MODE: "read-only", CATUI_MEMORY_SCOPE: "agent",
		NANOMEM_MEMORY_DIR: memory, NANOMEM_TOKEN_BUDGET: "6000", NANOMEM_LOCALE: "en"});
	const prior: EpisodeMemory[] = [];
	const counts = {tasks: 0, available: 0, beforeA: 0, beforeB: 0, afterA: 0, afterB: 0,
		won: 0, lost: 0, fired: 0, toolWins: 0, toolLosses: 0, timeoutA: 0, timeoutB: 0};
	const timeA: number[] = [], timeB: number[] = [];
	for (const [i, entry] of history.entries()) {
		const {id, title, files, time} = entry;
		Date.now = () => time;
		const prompt = title.replace(/^[a-z]+(?:\([^)]*\))?!?:\s*/i, "");
		const location = locateTask({ prompt, cwd: root, snapshot, weights: SAL_DEFAULT_WEIGHTS });
		const candidatePaths = location.candidates.slice(0, 4).flatMap(c =>
			[c.anchor.modulePath, c.anchor.filePath].filter((p): p is string => !!p));
		setTurnContext("structuralAnchor", { modulePath: location.selected?.modulePath, filePath: location.selected?.filePath, candidatePaths });
		if (i >= Math.floor(history.length / 2) && files.length > 1) {
			const visible = files[parseInt(id.slice(0, 6), 16) % files.length];
			const hidden = files.filter(file => file !== visible);
			const eligible = prior.filter(e => Date.parse(e.createdAt) < time);
			const relevant = new Set(eligible.filter(e => e.filesModified.some(file => hidden.includes(file))).map(e => e.id));
			const hit = (ids: string[]) => Number(ids.some(id => relevant.has(id)));
			writeFileSync(join(memory, "v2/episodes.json"), JSON.stringify(eligible));
			const reverse = counts.tasks % 2 === 1;
			const first = await trial(reverse ? candidate : control, prompt, visible);
			const second = await trial(reverse ? control : candidate, prompt, visible);
			const [a, b] = reverse ? [second, first] : [first, second];
			counts.tasks++;
			counts.available += Number(relevant.size > 0);
			counts.beforeA += hit(a.before); counts.beforeB += hit(b.before);
			counts.afterA += hit(a.after); counts.afterB += hit(b.after);
			counts.won += Number(hit(b.after) > hit(a.after)); counts.lost += Number(hit(b.after) < hit(a.after));
			counts.fired += b.triggered;
			counts.toolWins += Number(hit(b.after) > hit(b.before));
			counts.toolLosses += Number(hit(b.after) < hit(b.before));
			counts.timeoutA += Number(a.timedOut); counts.timeoutB += Number(b.timedOut);
			timeA.push(a.elapsed); timeB.push(b.elapsed);
		}
		const iso = new Date(time).toISOString();
		prior.push(mapEpisodeToV2({
			sessionId: id, project, date: iso.slice(0, 10), startedAt: iso, endedAt: iso, summary: title, userGoal: title,
			filesModified: files, toolsUsed: {}, keyObservations: [], errors: [], importance: 6, consolidated: false,
			tags: [...extractTags(project), ...extractTags(files.join(" "))],
		}, iso).episode);
	}
	const p95 = (values: number[]) => values.sort((a,b) => a-b)[Math.ceil(values.length * 0.95) - 1];
	console.log(JSON.stringify({rev, history: history.length, counts, p95Ms: [p95(timeA), p95(timeB)]}));
} finally {
	Date.now = clock;
	rmSync(dir, {recursive: true, force: true});
}
