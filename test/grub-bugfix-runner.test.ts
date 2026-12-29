/**
 * [WHO]: Exercises Grub repair, feature and refactor contracts in real Node processes.
 * [FROM]: Node test, temporary spec modules, local tsx and the packaged runner source.
 * [TO]: Harness and standalone regression checks for frozen behavior and additional samples.
 * [HERE]: test/grub-bugfix-runner.test.ts independent of controller and extension fixtures.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const runner = new URL("../extensions/builtin/grub/verification/runner.mjs", import.meta.url);
type Entry = `${"baseline" | "candidate"}${"" | "-refactor" | "-feature"}`;

function fixture(t: test.TestContext) {
	const cwd = mkdtempSync(join(tmpdir(), "grub-runner-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const dir = join(cwd, ".grub", "test");
	mkdirSync(dir, { recursive: true });
	function run(phase: Entry, spec: string, loader = false) {
		copyFileSync(runner, join(dir, phase + ".mjs"));
		writeFileSync(join(dir, "spec.mjs"), spec);
		const env = { ...process.env };
		delete env.NODE_TEST_CONTEXT;
		const args = ["--test", "--test-reporter=tap", ...(loader ? ["--import", "tsx"] : []), `.grub/test/${phase}.mjs`];
		const result = spawnSync(process.execPath, args, { cwd, env, encoding: "utf8", timeout: 40_000 });
		assert.ifError(result.error);
		const output = result.stdout + result.stderr;
		const matches = [...output.matchAll(/^# GRUB_PROOF (.+)$/gm)];
		if (result.status === 0) {
			assert.equal(matches.length, 1, output);
			return { proof: JSON.parse(matches[0][1]), output };
		}
		assert.equal(result.status, 1, output);
		assert.doesNotMatch(output, /GRUB_PROOF/);
		return { proof: undefined, output };
	}
	return { cwd, dir, run };
}

function spec(overrides: Record<string, string | undefined> = {}) {
	const values = {
		count: "9",
		generate: "(i, random) => i === 0 ? 0 : random()",
		expected: "x => x",
		actual: "x => x || -1",
		mutants: "[x => x + 1, x => x - 1]",
		...overrides,
	};
	return Object.entries(values).map(([key, expr]) => `export const ${key} = ${expr};`).join("\n");
}

test("new features can start entirely unmet, repairs still require a control", t => {
	const { cwd, run } = fixture(t);
	const frozen = `import * as api from "../../app.mjs";
export const cases = [[["$id","$id"],1,2,1],[["$id","b"],2,2,1]];
export const actual = xs => api.unique?.(xs) ?? null;`;
	const source = join(cwd, "app.mjs");
	writeFileSync(source, "export const version = 1;");
	const baseline = run("baseline-feature", frozen);
	assert.equal(baseline.proof?.failed, 1000, baseline.output);
	assert.equal(baseline.proof.kind, "feature");
	assert.equal(baseline.proof.holdout, 0);
	assert.match(run("baseline", frozen).output, /passing control/);
	assert.match(run("candidate-feature", frozen).output, /Candidate failed 1000/);
	writeFileSync(source, "export const unique = xs => new Set(xs).size;");
	const candidate = run("candidate-feature", frozen);
	assert.deepEqual(candidate.proof, { ...baseline.proof, phase: "candidate", failed: 0, holdout: 250 }, candidate.output);
	assert.match(run("baseline-feature", frozen).output, /unmet feature/);
	assert.match(run("baseline-feature", spec({ actual: "() => { throw Error() }" })).output, /actual threw/);
});

test("refactor snapshots preserve canonical observations, the spec and additional inputs", t => {
	const { cwd, dir, run } = fixture(t);
	const source = join(cwd, "app.mjs");
	const frozen = `export { read as actual } from "../../app.mjs";
export const count = 8;
export const inputs = [["$id","$n"],["other-$id",0]];`;
	writeFileSync(source, "export const read = ([key,value]) => ({key,value});");
	const before = run("baseline-refactor", frozen);
	assert.match(before.proof?.corpus, /^[a-f0-9]{64}$/, before.output);
	assert.deepEqual(before.proof, {
		kind: "refactor", phase: "baseline", failed: 0, mutants: 0, count: 8, holdout: 2, corpus: before.proof.corpus,
	});
	assert.match(run("candidate-refactor", frozen).output, /invalid refactor baseline/);
	const state = join(dir, "state.json");
	const payload = JSON.stringify({ task: { contract: { kind: "refactor", baseline: before.proof } } });
	writeFileSync(state, payload);
	writeFileSync(source, "export async function read([key,value]) { return {value,key}; }");
	const after = run("candidate-refactor", frozen);
	assert.deepEqual(after.proof, { ...before.proof, phase: "candidate" }, after.output);
	assert.match(run("candidate-refactor", frozen + "\n").output, /specification changed/);
	// The public eight are unchanged. Drift occurs only on the two extra draws in each observation.
	writeFileSync(source, `let i=0;
export const read = ([key,value]) => ({ key, value:i++ % 10 < 8 ? value : "private-regression" });`);
	const drift = run("candidate-refactor", frozen);
	assert.match(drift.output, /behavior or specification changed/);
	assert.doesNotMatch(drift.output, /private-regression/);
	for (const broken of [payload.replaceAll("refactor", "feature"), payload.replace("baseline\":", "invalid\":"), "x".repeat(131073)]) {
		writeFileSync(state, broken);
		assert.match(run("candidate-refactor", frozen).output, /invalid refactor baseline/);
	}
	rmSync(state);
	writeFileSync(join(cwd, "outside.json"), payload);
	symlinkSync(join(cwd, "outside.json"), state);
	assert.match(run("candidate-refactor", frozen).output, /invalid refactor baseline/);
});

test("refactors reject authored answers, unstable observations and trivial projections", t => {
	const { run } = fixture(t);
	const inputs = 'export const count = 8, inputs = ["$id", "$n"];';
	const actual = "export const actual = x => x;";
	for (const [source, error] of [
		[spec(), /authored oracle/],
		[inputs + actual + "export const cases=[];", /authored oracle/],
		[inputs + actual + "export const generate=()=>0;", /either inputs or generate/],
		[inputs + "export const actual=()=>0;", /distinct outputs/],
		[inputs + "let i=0; export const actual=()=>++i;", /deterministic/],
		[actual + 'export const inputs=["$id","$id"];', /Duplicate/],
		[actual + 'export const inputs=["$id"];', /2 to count/],
		[actual + "let i=0; export const generate=()=>++i;", /deterministic/],
	] as const) assert.match(run("baseline-refactor", source).output, error);
});

test("direct snapshot and compare bind the spec with a stable standalone seed and create no artifacts", t => {
	const { cwd } = fixture(t);
	const check = (...args: string[]) => {
		const child = spawnSync(process.execPath, [fileURLToPath(runner), ...args], { cwd, encoding: "utf8", timeout: 40000 });
		assert.ifError(child.error);
		return child;
	};
	const path = join(cwd, "sample.mjs");
	const snapshot = "export const generate = (i,random) => [i,random()], actual = x => x, count = 9;";
	writeFileSync(path, snapshot);
	const files = readdirSync(cwd);
	const result = check("--snapshot", "./sample.mjs");
	assert.equal(result.status, 0, result.stderr);
	const {corpus} = JSON.parse(result.stdout.match(/^GRUB_PROOF (.+)$/m)![1]);
	assert.equal(check("--compare", corpus, "sample.mjs").status, 0);
	assert.equal(check("--compare", corpus, path).status, 0);
	assert.match(check("missing.mjs").stderr, /Missing verifier file/);
	for (const args of [[], ["--compare","bad","sample.mjs"], ["--snapshot","extra","sample.mjs"],
		["--compare","a".repeat(64),"sample.mjs"], ["sample.mjs"]]) {
		const invalid = check(...args);
		assert.equal(invalid.status, 1);
		assert.doesNotMatch(invalid.stdout, /GRUB_PROOF/);
	}
	writeFileSync(path, snapshot + "\n");
	assert.equal(check("--compare", corpus, "sample.mjs").status, 1);
	writeFileSync(path, spec({ actual: "x => x" }));
	assert.equal(check("sample.mjs").status, 0);
	assert.deepEqual(readdirSync(cwd), files);
});

test("one frozen spec sees a deterministic baseline and a corrected implementation with extra inputs", t => {
	const { cwd, run } = fixture(t);
	symlinkSync(fileURLToPath(new URL("../node_modules/", import.meta.url)), join(cwd, "node_modules"), "junction");
	writeFileSync(join(cwd, "package.json"), '{"type":"module"}');
	const source = join(cwd, "app.ts");
	const frozen = `import { repair } from "../../app.ts";\n${spec({ actual: "repair" })}`;
	writeFileSync(source, "enum Fallback { Zero = -1 } export function repair(x: number) { return x || Fallback.Zero; }");
	const baseline = run("baseline", frozen, true);
	assert.ok(baseline.proof, baseline.output);
	assert.match(baseline.output, /Public counterexample: input=0 expected=0 actual=-1/);
	assert.match(baseline.proof.corpus, /^[a-f0-9]{64}$/);
	assert.deepEqual(baseline.proof, {
		phase: "baseline", count: 9, corpus: baseline.proof.corpus, failed: 1, mutants: 2, holdout: 0,
	});
	assert.deepEqual(run("baseline", frozen, true).proof, baseline.proof);
	writeFileSync(source, "export function repair(x: number) { return x; }");
	const candidate = run("candidate", frozen, true);
	assert.deepEqual(candidate.proof, { ...baseline.proof, phase: "candidate", failed: 0, holdout: 3 }, candidate.output);
	assert.deepEqual(run("candidate", frozen, true).proof, candidate.proof);
	const moved = run("candidate", "let n = 0;\n" + spec({
		expected: "x => ++n <= count ? x : x + 1", actual: "x => n <= count ? x : x + 1",
	}));
	assert.ok(moved.proof, moved.output);
	assert.notEqual(moved.proof.corpus, baseline.proof.corpus, "changing only the holdout oracle must change the digest");
	const changed = run("candidate", spec({ expected: "x => x + 2", actual: "x => x + 2" }));
	assert.ok(changed.proof, changed.output);
	assert.notEqual(changed.proof.corpus, baseline.proof.corpus);
});

test("tables expand values consistently, preserve keys and freeze the wrong outputs", t => {
	const { cwd, run } = fixture(t);
	const source = join(cwd, "lookup.mjs");
	const table = `import {lookup} from "../../lookup.mjs";
export const cases = [
  [{"$id": "row-$id", tag:"$id", n:"$n", keep:true}, ["row-$id","$n"], null, ["row-$id","$n"]],
  [{"$id": "row-$id", tag:"$id", n:"$n", keep:false}, null, null, ["row-$id","$n"]]
];
export const actual = x => {
  if (x["$id"] !== "row-" + x.tag || !Number.isInteger(x.n) || x.n <= 0) throw Error();
  return lookup(x);
};`;
	writeFileSync(source, "export const lookup = () => null;");
	const before = run("baseline", table);
	assert.equal(before.proof?.failed, 500, before.output);
	writeFileSync(source, 'export const lookup = x => x.keep ? [x["$id"],x.n] : null;');
	const after = run("candidate", table);
	assert.deepEqual(after.proof, { ...before.proof, phase: "candidate", failed: 0, holdout: 250 }, after.output);
	assert.deepEqual(run("candidate", table).proof, after.proof);
	const changed = run("candidate", table.replace("null, null,", "null, false,"));
	assert.ok(changed.proof, changed.output);
	assert.notEqual(changed.proof.corpus, before.proof.corpus);
	const overfit = run("candidate", table.replace("return lookup(x);", "return ++i <= 1000 ? lookup(x) : false;") + "\nlet i=0;");
	assert.match(overfit.output, /held-out input/);
});

test("tables reject conflicting, incomplete or weak examples", t => {
	const { run } = fixture(t);
	const rows = '[["$n",true,false,true],[0,false,false,true]]';
	for (const [value, error] of [
		['[["$id",1,0,1]]', /2 to count rows/],
		['[["$id",1,0],[1,1,0,1]]', /rows must be/],
		['[[{"a":1,"b":2},1,0,1],[{"b":2,"a":1},0,0,1]]', /duplicate input/],
		['[[1,"$id",0,1],["$id",1,0,1]]', /conflicting outputs/],
		['[[1,1,0,1],[0,0,0,1]]', /Too few distinct/],
		['[["$id",undefined,0,1],[0,0,0,1]]', /JSON value/],
		[rows + "; export const expected = () => true", /cannot be mixed/],
		[rows + "; export const inputs = []", /only with a refactor/],
		[rows.replace("true,false,true", "true,true,true"), /Mutant 0 survived/],
	] as const) {
		const bad = run("baseline", `export const actual = () => false; export const count=8; export const cases=${value};`);
		assert.equal(bad.proof, undefined);
		assert.match(bad.output, error);
	}
});

test("default corpus size, async callbacks, object key order and isolated arguments", t => {
	const { run } = fixture(t);
	const source = spec({
		count: "undefined",
		generate: "async (i, random) => ({ tag: i, value: [random()] })",
		expected: "async x => ({ ...x })",
		actual: "async x => ({ value: x.value, tag: x.tag })",
		mutants: "[async x => { x.tag++; return x }, x => { x.tag--; return x }]",
	});
	const result = run("candidate", source);
	assert.ok(result.proof, result.output);
	assert.equal(result.proof.count, 1000);
	assert.equal(result.proof.holdout, 250);
});

test("weak baselines and indistinguishable mutants receive no credit", t => {
	const { run } = fixture(t);
	for (const [overrides, reason] of [
		[{ actual: "x => x" }, /passing control/],
		[{ actual: "() => -1" }, /passing control/],
		[{ mutants: "[x => x, x => x + 1]" }, /Mutant 0 survived/],
		[{ mutants: "[() => ({ a: 1, b: 2 }), () => ({ b: 2, a: 1 })]" }, /distinct public output vectors/],
		[{ mutants: "[() => 1]" }, /2 to 5/],
		[{ generate: "() => 1" }, /Too few distinct inputs/],
		[{ generate: "i => i" }, /Too few distinct inputs/],
	] as const) {
		const result = run("baseline", spec(overrides));
		assert.equal(result.proof, undefined, result.output);
		assert.match(result.output, reason);
	}
});

test("report just the shortest public failure and never print fresh input or spec logs", t => {
	const { run } = fixture(t);
	const broken = run("candidate", spec({ generate: "i => i === 5 ? 7 : 1000 + i", actual: "x => -x" }));
	assert.match(broken.output, /input=7 expected=7 actual=-7/);
	assert.doesNotMatch(broken.output, /input=1001/);
	const fixedOnly = run("candidate", spec({ generate: "i => i", actual: "x => x" }));
	assert.match(fixedOnly.output, /Too few distinct inputs/);
	const hidden = run("candidate", "let n = 0;\n" + spec({
		generate: "(i, random) => ++n <= count ? i : 'hidden-value-' + random()",
		actual: "x => { console.log(x); return typeof x === 'string' ? null : x }",
	}));
	assert.match(hidden.output, /held-out input/);
	assert.doesNotMatch(hidden.output, /hidden-value/);
	const spoof = run("candidate", `import { parentPort } from "node:worker_threads";
		parentPort.postMessage({ proof: { phase: "candidate" } });
		${spec()}`);
	assert.match(spoof.output, /Candidate failed 1 public/);
});

test("spec load errors distinguish missing imports, syntax and unquoted placeholders without user text", t => {
	const { run } = fixture(t);
	for (const [source, message] of [
		['import "./private-detail.mjs"', /Missing spec dependency/],
		['export const cases = [private-detail,', /Invalid spec syntax/],
		['export const cases = [[$id,"private-detail"]]', /Undefined binding/],
		['throw Error("private-detail")', /Could not initialize/],
	] as const) {
		const failed = run("baseline", source);
		assert.equal(failed.proof, undefined);
		assert.match(failed.output, message);
		assert.doesNotMatch(failed.output, /private-detail/);
	}
});

test("reject unsafe JSON, invalid sizes, crashing checks and exits without proof", t => {
	const { run } = fixture(t);
	for (const overrides of [
		{ generate: "() => ({ value: undefined })" }, { expected: "() => NaN" },
		{ actual: "() => new Array(2)" }, { expected: "() => 'x'.repeat(16385)" },
		{ count: "7" }, { count: "1001" }, { count: "8.5" },
		{ actual: "() => { throw Error('private text') }" }, { actual: "() => process.exit(0)" },
	] as const) {
		const result = run("baseline", spec(overrides));
		assert.equal(result.proof, undefined, result.output);
		assert.doesNotMatch(result.output, /private text/);
	}
});
