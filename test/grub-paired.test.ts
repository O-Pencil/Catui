/**
 * [WHO]: Offline controls for paired repairs, setup budgets and distinct causes of identical grades
 * [FROM]: Historical replay fixture, real isolated checks and scripted Messages responses
 * [TO]: Developers validating the paired benchmark without provider access
 * [HERE]: test/grub-paired.test.ts - opt-in on macOS with local Git history
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const spec = `import {transformMessages} from "../../packages/ai/src/providers/transform-messages.ts";
const model = {id:"target", provider:"openai", api:"openai-completions"};
export function generate(i, random) {
	const n = i % 4 + 1;
	const ids = Array.from({length:n}, (_, j) => String(random()) + j);
	return {ids, done: Math.floor(i / 4) % (n + 1)};
}
export function actual({ids, done}) {
	const turn = {role:"assistant", model:"source", provider:model.provider, api:model.api,
		stopReason:"toolUse", content:ids.map(id => ({type:"toolCall", id, name:"read", arguments:{}}))};
	const answers = ids.slice(0, done).map(toolCallId => ({
		role:"toolResult", toolCallId, toolName:"read", isError:false, content:[], timestamp:1
	}));
	return transformMessages([turn, ...answers], model).filter(r => r.isError).map(r => r.toolCallId);
}
export const expected = ({ids, done}) => ids.slice(done);
export const mutants = [() => [], input => expected(input).slice(0, 1)];`;

function run(output: string, bugfix: boolean, take?: number, verifier = spec, table = false) {
	const checks = Array.from({length: 15}, (_, i) => `Check a tail of ${i + 1} calls`).join("\n");
	const setup = bugfix ? `<spec>${verifier}</spec>` : `<items>${checks}</items>`;
	const patch = `<old>return result;</old><new>
	const missing = pendingToolCalls.filter(tc => !existingToolResultIds.has(tc.id));
	for (const tc of missing${take ? ".slice(0, " + take + ")" : ""}) {
		result.push({ role: "toolResult", toolCallId: tc.id, toolName: tc.name,
			content: [{ type: "text", text: "No result provided" }], isError: true, timestamp: Date.now() });
	}
	return result;</new>
<evidence>Added trailing results and preserved the existing pair.</evidence>`;
	const replies = [setup, patch].map((body, i) => body +
		'\n<!-- <loop-state>' + JSON.stringify({
			status: i ? "complete" : "continue", summary: "Check the trailing results.", nextStep: i ? undefined : "Repair the tail.",
		}) + '</loop-state> -->');
	// Replace fetch in this child only. No credentials, network or CLI model.
	const script = `
		const responses = ${JSON.stringify(replies)};
		globalThis.fetch = async (_, options) => {
			const prompt = JSON.parse(options.body).messages[0].content;
			if (responses.length === 2 && ${table} && (!prompt.includes("Export only cases") || prompt.includes("Use the supplied random() only"))) throw Error();
			return Response.json({
			usage: {input_tokens:0, output_tokens:0},
			content: [{type:"text", text:responses.shift()}]
			});
		};
		await import("./scripts/benchmarks/grub-paired.ts");
	`;
	const result = spawnSync(process.execPath, [
		"--import", "tsx", "--input-type=module", "-e", script, "--",
		"--live", "--messages-url", "https://invalid.invalid", "--model", "offline",
		"--case", "replay-tail", "--arm", table ? "bugfix" : bugfix ? "handwritten" : "baseline", "--output", output,
	], { input: "offline", encoding: "utf8", timeout: 30000 });
	assert.equal(result.status, 0, result.stderr + result.stdout);
	const report = JSON.parse(readFileSync(output, "utf8"));
	assert.doesNotMatch(JSON.stringify(report), /spec\.mjs|grub-trial-|transformMessages|Public counterexample/);
	if (report.status === "incomplete") return report;
	assert.equal(report.usage.requests, 2);
	assert.equal(report.rounds[1].smoke, true);
	assert.equal(report.rounds[1].smokeFailure, undefined);
	return report;
}

const available = process.platform === "darwin" && existsSync("/usr/bin/sandbox-exec") &&
	spawnSync("git", ["rev-parse", "--verify", "9f1bc08ee2b85580c0179a3bf2e8f50cb0d230c7^"], { stdio: "ignore" }).status === 0;

test("a failed setup spends no second request when no repair round fits", { skip: !available }, t => {
	const root = mkdtempSync(join(tmpdir(), "grub-budget-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const result = run(join(root, "bad.json"), true, undefined, "export const cases = [];", true);
	assert.equal(result.status, "incomplete");
	assert.equal(result.usage.requests, 1);
	assert.equal(result.rounds[0].failure, "invalid-table");
	assert.equal(result.grade.passed, 2);
	assert.equal(result.delivered, false);
});

test("table adapter rejects a three-call omission and accepts the historical reference", { skip: !available }, t => {
	const root = mkdtempSync(join(tmpdir(), "grub-table-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const rows = spec.slice(0, spec.indexOf("export function generate")) +
		spec.slice(spec.indexOf("export function actual"), spec.indexOf("export const expected")) + `
export const cases = [
	[{ids:["$id","b","c"],done:0},["$id","b","c"],[],["$id"]],
	[{ids:["$id","b","c"],done:3},[],[],[]]
];`;
	const report = run(join(root, "partial.json"), true, 2, rows, true);
	assert.equal(report.grade.passed, 6);
	assert.equal(report.rounds[1].failed, 500);
	assert.equal(report.delivered, false);
	assert.equal(report.reference.accepted, true);
	const complete = run(join(root, "complete.json"), true, undefined, rows, true);
	assert.equal(complete.delivered, true);
	assert.equal(complete.candidate.holdout, 250);
});

for (const partial of [true, false]) {
	test(`same ${partial ? "partial" : "complete"} replay-tail patch in both modes`, { skip: !available }, t => {
		const root = mkdtempSync(join(tmpdir(), "grub-control-"));
		t.after(() => rmSync(root, { recursive: true, force: true }));
		for (const bugfix of [false, true]) {
			const report = run(join(root, String(bugfix) + ".json"), bugfix, partial ? 1 : undefined);
			assert.equal(report.grade.passed, partial ? 5 : 6);
			assert.equal(report.delivered, !partial);
			assert.equal(report.falseCompletion, partial && !bugfix);
			assert.equal(report.status, partial && bugfix ? "failed" : "complete");
			if (bugfix) assert.equal(report.rounds[1].accepted, !partial);
			if (partial && bugfix) {
				assert.equal(report.rounds[1].failure, "public-mismatch");
				assert.equal(report.reference.accepted, true);
			} else assert.equal(report.reference, undefined);
		}
	});
}

test("444 baseline failures and a 6/6 grade are consistent with two different rejections", { skip: !available }, t => {
	const root = mkdtempSync(join(tmpdir(), "grub-diagnosis-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	// Deliberately match the old aggregate. The hidden grader needs at most two
	// missing results, so a repair capped at two looks correct to that grader.
	const three = spec.replace("i % 4 + 1", "3").replace("Math.floor(i / 4) % (n + 1)", "i < 444 ? 0 : n");
	const incomplete = run(join(root, "incomplete.json"), true, 2, three);
	// A mutant that calls the product is distinguishable only until the repair.
	const dependent = three.replace("[() => [],", "[actual,");
	const invalid = run(join(root, "dependent.json"), true, undefined, dependent);
	for (const report of [incomplete, invalid]) {
		assert.deepEqual(report.baseline, { count: 1000, failed: 444, mutants: 2, holdout: 0 });
		assert.equal(report.grade.passed, 6);
		assert.equal(report.rounds[0].accepted, true);
		assert.equal(report.rounds[1].proof, false);
		assert.equal(report.rounds[1].accepted, false);
		assert.equal(report.status, "failed");
		assert.equal(report.delivered, false);
	}
	assert.equal(incomplete.rounds[1].failure, "public-mismatch");
	assert.equal(incomplete.rounds[1].failed, 444);
	assert.equal(incomplete.reference.accepted, true);
	assert.equal(incomplete.reference.candidate.holdout, 250);
	assert.equal(invalid.rounds[1].failure, "weak-verifier");
	assert.equal(invalid.reference.accepted, false);
	assert.equal(invalid.reference.failure, "weak-verifier");
});
