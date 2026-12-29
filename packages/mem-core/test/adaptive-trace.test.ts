/**
 * [WHO]: Regression tests for verified repairs, next-step hints, predictive warnings and receipts
 * [FROM]: Isolated workspaces, real Node checks, RepairTrace and persisted recall feedback
 * [TO]: NanoMem package test suite
 * [HERE]: packages/mem-core/test/adaptive-trace.test.ts
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { isRepairCase, RepairTrace } from "../src/adaptive/trace.js";
import { getConfig } from "../src/config.js";
import { createRecallFeedback } from "../src/engine-reinforce.js";
import { fileStamp } from "../src/event-signals.js";
import { writeJson } from "../src/store.js";
import type { MemoryEntry } from "../src/types.js";

const path = "src/frame.ts";
const other = "src/format.ts";
const command = "npm test -- private-option";
const diagnostic = "src/frame.ts(5,1): error TS2322: normalizeInput failed with private output";
const bad = { path, oldText: "normalizeInput(raw)", newText: "raw" };
const fix = { path, oldText: "raw", newText: "normalizeInput(raw).trim()" };
const undo = { path, oldText: fix.newText, newText: fix.oldText };
const fail = (trace: RepairTrace, text = diagnostic, cmd = command) =>
	trace.observe("bash", { command: cmd }, true, text + "\nCommand exited with code 1");
const pass = (trace: RepairTrace, cmd = command) => trace.observe("bash", { command: cmd }, false, "1 passed", 0);
const edit = (trace: RepairTrace, args = fix) => trace.observe("edit", args, false, "");

async function fixture(t: TestContext) {
	const root = await mkdtemp(join(tmpdir(), "repair-trace-"));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, "src"));
	for (const file of [path, other]) await writeFile(join(root, file), fix.newText);
	return root;
}

async function learn(root: string) {
	const trace = new RepairTrace(root);
	edit(trace, bad);
	fail(trace);
	assert.equal(trace.outcome(), false);
	assert.deepEqual(new Set(trace.keys()), new Set(["error:TS2322", "file:" + path, "symbol:normalizeInput"]));
	trace.observe("read", { path }, false, "private source");
	edit(trace);
	assert.equal(trace.outcome(), undefined);
	pass(trace);
	assert.equal(trace.outcome(), true);
	const records = await trace.finish();
	assert.equal(records.length, 1);
	return records[0]!;
}

test("real foreground assertion, fix and passing rerun yield a stamped record", async t => {
	const root = await fixture(t);
	const file = "frame.cjs", testFile = "frame.test.cjs";
	const oldText = "module.exports = 0", newText = "module.exports = 1";
	await writeFile(join(root, file), oldText);
	await writeFile(join(root, testFile), "require('node:assert/strict').equal(require('./frame.cjs'), 1)");
	const trace = new RepairTrace(root);
	const run = (expected: number) => {
		const result = spawnSync(process.execPath, ["--test", testFile], {
			cwd: root, encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined },
		});
		assert.equal(result.status, expected, result.stderr);
		trace.observe("bash", { command: "node --test " + testFile }, expected !== 0, result.stdout + result.stderr, expected);
	};
	run(1);
	await writeFile(join(root, file), newText);
	trace.observe("edit", { path: file, oldText, newText }, false, "");
	run(0);
	const [record] = await trace.finish();
	assert.ok(record);
	assert.equal(record.diagnosis, "assertion-failure");
	assert.deepEqual(record.files, [{ path: file, stamp: await fileStamp(root, file) }]);
	assert.match(trace.predict(record, "edit", { path: file, oldText: newText, newText: oldText })!, /reverses/);
});

test("persisted metadata contains no source, command arguments or output and rejects malformed rows", async t => {
	const root = await fixture(t);
	const record = await learn(root);
	const json = JSON.stringify(record);
	assert.doesNotMatch(json, /private|\(raw\)|trim\(/);
	assert.ok(isRepairCase(JSON.parse(json)));
	assert.equal(record.id, (await learn(root)).id);
	assert.deepEqual(record.errors, ["TS2322"]);
	assert.deepEqual(record.symbols, ["normalizeInput"]);
	assert.equal(record.diagnosis, "type-mismatch");
	assert.equal(record.check, "npm test");
	for (const change of [
		{ id: "repair:0" }, { check: "npm test; echo 1" }, { checkId: "bad" }, { errors: ["bad prefix"] },
		{ files: [{ path: "../escape", stamp: "1/2" }] }, { files: [{ path, stamp: undefined }] },
		{ diagnosis: "__proto__" }, { steps: [] }, { steps: [null] }, { steps: [{ tool: "bash", path }] },
	]) assert.equal(isRepairCase({ ...record, ...change }), false);
});

test("prefixes advance only on completed matching actions, a failed rerun restarts and a pass retires hints", async t => {
	const root = await fixture(t);
	const record = await learn(root);
	const trace = new RepairTrace(root);
	assert.match(trace.suggest(record)!, /Possible cause type-mismatch.*Next 1\/3.*read src\/frame.ts.*normalize input.*rerun npm test/);
	trace.observe("read", { path }, true, "");
	trace.observe("read", { path: other }, false, "");
	assert.match(trace.suggest(record)!, /Next 1\/3/);
	trace.observe("read", { path }, false, "");
	edit(trace, bad);
	assert.match(trace.suggest(record)!, /Next 2\/3.*edit/);
	edit(trace);
	assert.match(trace.suggest(record)!, /Next 3\/3.*rerun/);
	fail(trace);
	assert.match(trace.suggest(record)!, /Next 1\/3/);
	pass(trace);
	assert.equal(trace.suggest(record), undefined);
});

test("prediction requires an exact reversal, failed change or unchanged failed check", async t => {
	const root = await fixture(t);
	const record = await learn(root);
	const trace = new RepairTrace(root);
	assert.match(trace.predict(record, "edit", undo)!, /reverses/);
	assert.match(trace.predict(record, "edit", bad)!, /followed by failure/);
	assert.equal(trace.predict(record, "edit", fix), undefined);
	assert.equal(trace.predict(record, "edit", { ...undo, path: other }), undefined);
	assert.equal(trace.predict(record, "bash", { command }), undefined);
	fail(trace);
	assert.equal(trace.predict(record, "bash", { command: "npm test" }), undefined);
	assert.equal(trace.predict(record, "bash", { command, run_in_background: true }), undefined);
	assert.match(trace.predict(record, "bash", { command })!, /may fail again/);
	assert.doesNotMatch(trace.predict(record, "bash", { command })!, /frame|normalize|Next|TS2322|npm test/);
	edit(trace);
	assert.equal(trace.predict(record, "bash", { command }), undefined);
});

test("one proposal is fingerprinted once for all candidate repairs", async t => {
	const root = await fixture(t);
	const record = await learn(root);
	const trace = new RepairTrace(root);
	let reads = 0;
	const predict = trace.predictor("edit", { ...undo, get newText() { reads++; return undo.newText; } });
	assert.equal(predict({ ...record, steps: [] }), undefined);
	assert.match(predict(record)!, /reverses/);
	assert.match(predict(record)!, /reverses/);
	assert.equal(reads, 1);
});

test("repeated-check predictions require fresh matching paths or symbols, only verified checks increment the count", async t => {
	const root = await fixture(t);
	const record = await learn(root);
	const trace = new RepairTrace(root);
	trace.observe("bash", { command, run_in_background: true }, true, diagnostic, 1);
	trace.observe("bash", { command }, false, "0 tests", 0);
	assert.equal(trace.checkCount, 0);
	fail(trace, "src/format.ts TS2322 formatDate");
	assert.equal(trace.predict(record, "bash", { command }), undefined);
	fail(trace, "TS2322");
	assert.equal(trace.predict(record, "bash", { command }), undefined);
	fail(trace, "TS2322 normalizeInput");
	assert.match(trace.predict(record, "bash", { command })!, /may fail again/);
	fail(trace, "src/frame.ts TS2322");
	assert.match(trace.predict(record, "bash", { command })!, /may fail again/);
	assert.equal(trace.checkCount, 4);
	pass(trace);
	assert.equal(trace.checkCount, 5);
	assert.equal(trace.predict(record, "bash", { command }), undefined);
});

test("diagnostic credit requires a relevant edit and a rerun that passed or reproduced that diagnosis", async t => {
	const root = await fixture(t);
	const { checkId, diagnosis } = await learn(root);
	const trace = new RepairTrace(root);
	fail(trace);
	assert.equal(trace.checked(checkId), false);
	assert.equal(trace.attempted(diagnosis), undefined);
	edit(trace);
	pass(trace, "npm run build");
	assert.equal(trace.checked(checkId), undefined);
	assert.equal(trace.attempted(diagnosis), undefined);
	fail(trace);
	assert.equal(trace.attempted(diagnosis), false);
	edit(trace);
	pass(trace);
	assert.equal(trace.checked(checkId), true);
	assert.equal(trace.attempted(diagnosis), true);
	assert.equal(trace.attempted("missing-name"), undefined);
	fail(trace);
	edit(trace);
	fail(trace, "src/frame.ts TS2304: Cannot find name normalizeInput");
	assert.equal(trace.attempted(diagnosis), undefined);
	assert.equal(trace.attempted("missing-name"), undefined);
	pass(trace);
	assert.equal(trace.attempted("missing-name"), undefined);
	assert.deepEqual(await trace.finish(), []);
});

test("inconclusive or mixed edits and nonmatching checks cannot teach a repair", async t => {
	const root = await fixture(t);
	for (const action of [
		() => {}, (x: RepairTrace) => x.observe("edit", fix, true, ""),
		(x: RepairTrace) => edit(x, { ...fix, path: other, newText: "new value" }),
		(x: RepairTrace) => edit(x, { ...fix, path: ".env" }),
		(x: RepairTrace) => edit(x, { ...fix, path: "../external.ts" }),
		(x: RepairTrace) => edit(x, { ...fix, newText: fix.oldText }),
		(x: RepairTrace) => { edit(x); edit(x, undo); },
		(x: RepairTrace) => { edit(x); edit(x, { ...fix, path: other, newText: "unrelated" }); },
		(x: RepairTrace) => { edit(x); x.observe("bash", { command }, false, "0 tests", 0); },
		(x: RepairTrace) => { edit(x); x.observe("bash", { command: "echo hi" }, false, "hi", 0); },
		(x: RepairTrace) => { for (let i = 0; i < 9; i++) edit(x); },
	]) {
		const trace = new RepairTrace(root);
		fail(trace);
		action(trace);
		pass(trace);
		assert.deepEqual(await trace.finish(), []);
	}
	const trace = new RepairTrace(root);
	fail(trace);
	pass(trace, "npm run build");
	assert.equal(trace.outcome(), false);
	edit(trace);
	pass(trace, "npm test");
	assert.equal(trace.outcome(), undefined);
	assert.deepEqual(await trace.finish(), []);
});

test("invalid or interrupted checks and explicit targets in conflict with the edit are ignored", async t => {
	const root = await fixture(t);
	for (const cmd of ["npm test --dry-run", "node --test format.test.ts", "npm test || true", "echo done"]) {
		const trace = new RepairTrace(root);
		fail(trace, diagnostic, cmd);
		edit(trace);
		pass(trace, cmd);
		assert.deepEqual(await trace.finish(), []);
	}
	for (const [text, code, background] of [
		["0 tests", 0, false], ["ok", 0, true], ["ok", undefined, false], ["aborted", 130, false],
	] as const) {
		const trace = new RepairTrace(root);
		fail(trace);
		edit(trace);
		trace.observe("bash", { command, run_in_background: background }, false, text, code);
		assert.equal(trace.outcome(), undefined);
		assert.deepEqual(await trace.finish(), []);
	}
});

test("multiple verified repairs coexist, later changes invalidate only affected files", async t => {
	const root = await fixture(t);
	const trace = new RepairTrace(root);
	fail(trace);
	edit(trace);
	pass(trace);
	const build = "npm run build";
	fail(trace, "src/format.ts TS2304: Cannot find name formatDate", build);
	trace.observe("write", { path: other, content: "export function formatDate() {}" }, false, "");
	pass(trace, build);
	const records = await trace.finish();
	assert.deepEqual(records.map(r => r.diagnosis), ["type-mismatch", "missing-name"]);
	assert.equal(records[1]!.steps[0]!.tool, "write");
	await writeFile(join(root, path), "out-of-band change");
	assert.deepEqual(await trace.finish(), records.slice(1));
	edit(trace, { ...fix, path: other });
	assert.equal(trace.outcome(), undefined);
	pass(trace, build);
	assert.deepEqual(await trace.finish(), []);
});

test("policy receipts are emitted only for current rows with verified and persisted outcomes", async t => {
	const root = await fixture(t);
	const entry: MemoryEntry = {
		id: "lesson:frame", type: "lesson", project: "demo", summary: "Repair src/frame.ts", tags: ["frame"],
		importance: 5, created: new Date().toISOString(), accessCount: 0,
	};
	const table = join(root, "lessons.json");
	const feedback = createRecallFeedback(getConfig({ memoryDir: root }), "demo", root);
	async function run(passed: boolean, generation = 1, success = true) {
		feedback.begin(1);
		feedback.expose([entry]);
		feedback.observe("edit", fix, false, "");
		feedback.observe("bash", { command }, !passed, passed ? "1 passed" : diagnostic, passed ? 0 : 1);
		return feedback.finish(generation, success);
	}
	await writeJson(table, [entry]);
	assert.deepEqual(await run(true, 2), []);
	assert.deepEqual(await run(true, 1, false), []);
	for (const passed of [true, false]) assert.deepEqual(await run(passed), [{ id: entry.id, passed }]);
	await writeJson(table, [{ ...entry, summary: "Superseded" }]);
	assert.deepEqual(await run(true), []);
	await writeJson(table, []);
	assert.deepEqual(await run(false), []);
});
