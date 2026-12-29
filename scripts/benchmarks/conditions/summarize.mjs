/**
 * [WHO]: Validates paired attempt outcomes and calculates standalone and deduplicated usage
 * [FROM]: The sanitized comparison log and Node built-ins
 * [TO]: Local reviewers and benchmark reports
 * [HERE]: scripts/benchmarks/conditions/summarize.mjs - offline only
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { pairs } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const arms = ["baseline", "automatic"];
const tasks = ["tournament", "meetup", "book-store", "ledger", "api-card", "parts-label", "forth", "bowling", "react"];
assert.deepEqual(pairs.map(p => p.id), tasks);
const all = pairs.flatMap(p => p.calls);
assert(all.length <= 19 && all.filter(c => c.stage === "repair").length <= 4);
for (const call of all) {
	assert.equal(call.status, 200);
	assert(call.arms.length && call.arms.every(a => arms.includes(a)));
	assert.equal(new Set(call.arms).size, call.arms.length);
	assert(["write", "choose", "repair"].includes(call.stage));
	assert([call.input, call.read, call.write, call.output].every(n => Number.isSafeInteger(n) && n >= 0));
	assert.equal(call.tokens, call.input + call.read + call.write + call.output);
	assert(call.output <= call.limit);
}
for (const [i, pair] of pairs.entries()) {
	assert.equal(pair.category, i < 6 ? "ordinary" : "coding");
	assert.equal(pair.calls.filter(c => c.stage === "write").length, 1);
	assert.equal(pair.calls[0].arms.length, 2);
	assert.equal(pair.baseline[0].passed, pair.automatic[0].passed);
	for (const arm of arms) {
		const calls = pair.calls.filter(c => c.arms.includes(arm));
		assert.equal(calls[0].stage, "write");
		assert.equal(pair[arm].length, calls.filter(c => c.stage !== "choose").length);
		assert([1, 2].includes(pair[arm].length));
		const first = pair[arm][0];
		assert.equal(calls.filter(c => c.stage === "choose").length, Number(first.selection !== "none"));
		if (pair[arm].length === 2) assert(!first.accepted && !first.truncated);
		for (const a of pair[arm]) {
			assert(a.passed >= 0 && a.passed <= a.total && a.total > 0);
			assert.equal(a.correct, a.passed === a.total);
			if (a.accepted) assert(!a.warning && !a.truncated && a.selection !== "invalid");
			assert.equal(a.delivered, a.accepted && a.correct);
			assert.equal(a.falseRelease, a.accepted && !a.correct);
		}
	}
}

function usage(calls) {
	const keys = ["input", "read", "write", "output", "tokens"];
	return { calls: calls.length, ...Object.fromEntries(keys.map(k => [k, calls.reduce((n, c) => n + c[k], 0)])) };
}

for (const first of [true, false]) {
	console.log(first ? "First responses with test selection" : "Final responses with cumulative usage");
	console.table(["ordinary", "coding", "combined"].flatMap(group => arms.map(arm => {
		const rows = pairs.filter(p => group === "combined" || p.category === group);
		const attempts = rows.map(p => p[arm].at(first ? 0 : -1));
		const count = key => attempts.filter(a => a[key]).length;
		const calls = rows.flatMap(p => p.calls).filter(c => c.arms.includes(arm) && (!first || c.stage !== "repair"));
		return { group, arm, tasks: rows.length, detected: count("recognized"), complete: count("delivered"),
			released: count("accepted"), wrongReleased: count("falseRelease"), withheldCorrect: count("correct") - count("delivered"),
			...usage(calls) };
	})));
}
console.log("Actual provider usage", usage(all));
console.log("Shared usage", usage(all.filter(c => c.arms.length === 2)));
