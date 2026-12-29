/**
 * [WHO]: Regression tests for source-aware attribution, promotion, revalidation and negative outcomes
 * [FROM]: NanoMemEngine, event recall, request feedback and disposable legacy and V2 stores
 * [TO]: NanoMem package test suite
 * [HERE]: packages/mem-core/test/recall-feedback.test.ts
 */
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { NanoMemEngine } from "../src/engine.js";
import { consolidateV2Memories } from "../src/consolidate-v2.js";
import { createRecallFeedback, type FeedbackEntry } from "../src/engine-reinforce.js";
import { EventRecall } from "../src/event-recall.js";
import { fileStamp } from "../src/event-signals.js";
import { reconsolidateV2Memories } from "../src/reconsolidate-v2.js";
import { loadEntries, writeJson } from "../src/store.js";
import { getV2Paths, loadV2Procedural, saveV2Procedural } from "../src/store-v2.js";
import type { Episode, MemoryEntry } from "../src/types.js";
import type { ProceduralMemory } from "../src/types-v2.js";

const project = "work/demo";
function transportEpisode(sessionId = "transport"): Episode {
	return {
		sessionId, project, date: new Date().toISOString().slice(0, 10), summary: "Fallback restored connectivity",
		userGoal: "Repair handshake", keyObservations: ["Use retryHandshake"], errors: [], filesModified: ["transport.ts"],
		toolsUsed: { edit: 1 }, tags: ["transport"], importance: 6, consolidated: false,
		triggers: { files: [{ path: "transport.ts" }], symbols: ["retryHandshake"], errors: [] },
	};
}

function procedure(id = "proc:transport"): ProceduralMemory {
	const now = new Date().toISOString();
	return {
		id, kind: "procedural", scope: { project }, createdAt: now, updatedAt: now,
		name: "Transport fallback", searchText: "MCP fallback", summary: "Retry a failed handshake",
		status: "draft", version: 1, steps: [{ id: "step", text: "Use retryHandshake" }],
		accessCount: 45, importance: 6, salience: 6, confidence: 0.7, retention: "ambient",
		stability: "situational", tags: ["transport"], triggers: { files: [{ path: "transport.ts" }], errors: [], symbols: [] },
	};
}

async function fixture(t: TestContext, entries = [procedure()]) {
	const root = await mkdtemp(join(tmpdir(), "catui-feedback-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	const engine = new NanoMemEngine({ memoryDir: root });
	const paths = getV2Paths(root);
	await saveV2Procedural(paths, entries);
	const feedback = createRecallFeedback(engine.cfg, project, root);
	function start(rows: FeedbackEntry[] = entries) {
		feedback.begin(0);
		feedback.expose(rows);
	}
	const edit = (path = "transport.ts") => feedback.observe("edit", { path, newText: "retryHandshake()" }, false, "");
	const check = (command = "npm test", result = "1 test passed", exitCode = 0) =>
		feedback.observe("bash", { command }, exitCode !== 0, result, exitCode);
	const read = () => loadV2Procedural(paths);
	return { root, engine, paths, feedback, start, edit, check, read };
}

test("passive recall never strengthens or promotes old records, even with high historical access", async t => {
	const { engine, read } = await fixture(t);
	const before = await read();
	assert.match(await engine.getMemoryInjection(project, ["transport"]), /Transport fallback/);
	assert.deepEqual(await read(), before);
	const result = reconsolidateV2Memories([], [], before, [], [], [before[0].id]);
	assert.equal(result.changes.promotedProcedures, 0);
	assert.equal(result.procedural[0].status, "draft");
});

test("no credit for exposure, reads, unrelated files, out-of-order checks, failed edits or an interrupted run", async t => {
	const { start, edit, check, feedback, read } = await fixture(t);
	const before = await read();
	start();
	feedback.observe("read", { path: "transport.ts" }, false, "");
	check();
	feedback.observe("edit", { path: "transport.ts" }, true, "");
	check();
	edit("other.ts");
	check();
	edit();
	await feedback.finish(0, true);
	for (const [generation, success] of [[1, true], [0, false]] as const) {
		start();
		edit();
		check();
		await feedback.finish(generation, success);
	}
	assert.deepEqual(await read(), before);
});

test("compound, empty, unrelated and non-executing checks are inconclusive", async t => {
	const { start, edit, check, feedback, read } = await fixture(t);
	const before = await read();
	start();
	edit();
	for (const cmd of [
		"echo npm test", "true", "npm test || true", "npm test && true", "npm test; true",
		"npm run test -- --help", "npm run build --dry-run", "node --test test/other.test.ts",
		"npm test -- --passWithNoTests", "npm run test --if-present",
		"tsc --noEmit --listFilesOnly", "make test -n", "pytest --co", "pytest --setup-plan",
	]) check(cmd);
	for (const text of ["0 tests", "No tests found", "# tests 0", "collected 0 items", "1..0", "# pass 0", "> true", "> echo ok"]) {
		check("npm test", text);
	}
	feedback.observe("bash", { command: "npm test", run_in_background: true }, false, "", 0);
	feedback.observe("bash", { command: "npm test" }, false, "ok");
	feedback.observe("bash", { command: "npm test" }, true, "Permission denied");
	await feedback.finish(0, true);
	assert.deepEqual(await read(), before);
});

test("one credit per completed request, two independent passes promote, and only the checked file stamp changes", async t => {
	const row = procedure();
	row.triggers!.files = [{ path: "transport.ts", stamp: "before" }, { path: "other.ts", stamp: "unchanged" }];
	const { root, paths, start, edit, check, feedback, read } = await fixture(t, [row]);
	await writeFile(join(root, "transport.ts"), "verified revision");
	for (let round = 1; round <= 2; round++) {
		start(await read());
		edit();
		check("node --test tests/transport.test.ts", "Private output 897117\n# tests 1\n# pass 1\n# fail 0\n# cancelled 0\n# skipped 0");
		if (round === 2) check("npm run build");
		await feedback.finish(0, true);
		await feedback.finish(0, true);
		const [stored] = await read();
		assert.equal(stored.verification?.passed, round);
		assert.equal(stored.accessCount, row.accessCount + round);
		assert.equal(stored.status, round === 1 ? "draft" : "active");
		assert.ok(stored.confidence > row.confidence);
		assert.equal(stored.triggers?.files[0].stamp, await fileStamp(root, "transport.ts"));
		assert.equal(stored.triggers?.files[1].stamp, "unchanged");
		assert.doesNotMatch(await readFile(paths.proceduralPath, "utf8"), /897117|npm run build/);
	}
});

test("a failing check demotes a used procedure, an unrelated success cannot hide it, a verified fix recovers", async t => {
	const row = procedure();
	row.status = "active";
	const { start, edit, check, feedback, read } = await fixture(t, [row]);
	start();
	edit();
	feedback.observe("bash", { command: "npm test" }, true, "Failed\nCommand exited with code 1");
	check("npm run build");
	await feedback.finish(0, true);
	const [failed] = await read();
	assert.equal(failed.verification?.failed, 1);
	assert.equal(failed.status, "draft");
	assert.ok(failed.confidence < row.confidence && failed.salience < row.salience);
	assert.equal(failed.accessCount, row.accessCount);
	start([failed]);
	edit();
	check("npm test", "failed", 1);
	edit();
	check("node --test tests/transport.test.ts");
	await feedback.finish(0, true);
	const [fixed] = await read();
	assert.equal(fixed.verification?.lastOutcome, "passed");
	assert.equal(fixed.verification?.failed, 1);
	assert.ok(fixed.confidence > failed.confidence);
});

test("abstain on ambiguous evidence and skip another project, obsolete versions and changed records", async t => {
	const first = procedure(), second = procedure("proc:other");
	const other = procedure("proc:remote");
	other.scope = { project: "remote" };
	const obsolete = procedure("proc:retired");
	obsolete.status = "superseded";
	const { paths, start, edit, check, feedback, read } = await fixture(t, [first, second, other, obsolete]);
	for (const candidates of [[first, second], [other], [obsolete]]) {
		start(candidates);
		edit();
		check();
		await feedback.finish(0, true);
	}
	assert.deepEqual(await read(), [first, second, other, obsolete]);
	start([first]);
	edit();
	check();
	const next = { ...first, summary: "Replaced while the test was running" };
	await saveV2Procedural(paths, [next]);
	await feedback.finish(0, true);
	assert.deepEqual(await read(), [next]);
});

test("legacy records earn strength for a verified write only", async t => {
	const { root, start, check, feedback } = await fixture(t);
	const path = join(root, "lessons.json");
	const lesson: MemoryEntry = {
		id: "l", type: "lesson", project, summary: "Check src/legacy.ts", tags: ["legacy"],
		created: new Date().toISOString(), importance: 5, strength: 30, accessCount: 0,
	};
	await writeJson(path, [lesson]);
	start([lesson]);
	feedback.observe("write", { path: "src/legacy.ts" }, false, "");
	check("npm run build");
	await feedback.finish(0, true);
	const [updated] = await loadEntries(path);
	assert.equal(updated.accessCount, 1);
	assert.ok(updated.strength! > 30);
});

test("one verified edit credits only the procedure when its source episode and facets are also recalled", async t => {
	const { root, engine, start, edit, check, feedback } = await fixture(t, []);
	await engine.saveEpisode(transportEpisode());
	const before = await engine.getV2Snapshot();
	const recall = new EventRecall(root, "Repair transport.ts retryHandshake", engine.cfg.tokenBudget);
	await engine.getMemoryInjection(project, recall.tags, engine.cfg.defaultScope, { eventRecall: recall });
	const exposed = recall.exposed();
	for (const kind of ["episode", "facet", "procedural"]) {
		assert.ok(exposed.some(row => "kind" in row && row.kind === kind), `Missing ${kind} from active recall`);
	}
	const consolidated = consolidateV2Memories(before.episodes, before.facets, before.procedural, engine.cfg);
	assert.ok(consolidated.semantic.length);
	assert.deepEqual(consolidated.semantic[0].triggers, before.episodes[0].triggers);
	assert.deepEqual(consolidated.semantic[0].scope, before.episodes[0].scope);
	start([...exposed, ...consolidated.semantic]);
	edit();
	check();
	await feedback.finish(0, true);
	const after = await engine.getV2Snapshot();
	assert.equal(after.procedural[0].verification?.passed, 1);
	assert.deepEqual(after.episodes, before.episodes);
	assert.deepEqual(after.facets, before.facets);
});

test("an independent episode or facet tied with a procedure and its sources prevents attribution", async t => {
	const { engine, start, edit, check, feedback } = await fixture(t, []);
	await engine.saveEpisode(transportEpisode());
	const source = await engine.getV2Snapshot();
	await engine.saveEpisode(transportEpisode("independent"));
	const before = await engine.getV2Snapshot();
	const other = before.episodes.find(row => row.sessionId === "independent")!;
	const facet = before.facets.find(row => row.episodeId === other.id)!;
	for (const independent of [other, facet]) {
		start([independent, ...source.procedural, ...source.episodes, ...source.facets]);
		edit();
		check();
		await feedback.finish(0, true);
	}
	assert.deepEqual(await engine.getV2Snapshot(), before);
});

test("episode re-sync preserves verified rows and retired procedures without crediting rewritten advice", async t => {
	const { engine, paths, start, edit, check, feedback } = await fixture(t, []);
	const episode = transportEpisode();
	await engine.saveEpisode(episode);
	const before = await engine.getV2Snapshot();
	const insight = before.facets.find(row => row.facetType === "insight")!;
	for (const entry of [before.episodes[0], insight, before.procedural[0]]) {
		start([entry]);
		edit();
		check();
		await feedback.finish(0, true);
	}
	await engine.saveEpisode(episode);
	const replay = await engine.getV2Snapshot();
	for (const entry of [replay.episodes[0], replay.facets.find(row => row.id === insight.id)!, replay.procedural[0]]) {
		assert.equal(entry.verification?.passed, 1);
		assert.equal(entry.accessCount, 1);
	}
	const retired: ProceduralMemory = { ...replay.procedural[0], status: "superseded", supersededById: "proc:replacement" };
	await saveV2Procedural(paths, [retired]);
	await engine.saveEpisode(episode);
	assert.deepEqual((await engine.getV2Snapshot()).procedural, [retired]);
	await engine.saveEpisode({ ...episode, keyObservations: ["Switch to an alternative protocol"] });
	const revised = await engine.getV2Snapshot();
	assert.equal(revised.facets.find(row => row.id === insight.id)?.verification, undefined);
	assert.equal(revised.episodes[0].verification, undefined);
	assert.equal(revised.procedural[0].verification, undefined);
});
