/**
 * [WHO]: Checks a complete trial log and prints first, final and fixed-code comparisons
 * [FROM]: Sanitized JSON produced by run.ts and Node built-ins
 * [TO]: Benchmark reviewers reproducing the aggregate results offline
 * [HERE]: scripts/benchmarks/polyglot/summarize.mjs - no runner or API access
 */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const { cells, maxTokens } = JSON.parse(readFileSync(process.argv[2], "utf8"));
const arms = ["chat-off", "chat-on", "grub-off", "grub-on"];
const ids = ["bowling", "forth", "react"];
const fields = ["input", "read", "write", "output"];
assert.equal(cells.length, arms.length * ids.length);
assert(cells.flatMap(c => c.calls).length <= 16);
for (const arm of arms) {
	assert.deepEqual(cells.filter(c => c.arm === arm).map(c => c.id).sort(), ids);
}
for (const { attempts, calls, arm } of cells) {
	assert.equal(calls.length, attempts?.length);
	assert([1, 2].includes(calls.length));
	for (const [i, call] of calls.entries()) {
		const a = attempts[i];
		assert.equal(call.repair, i === 1);
		assert.equal(call.status, 200);
		assert(fields.every(k => Number.isSafeInteger(call[k]) && call[k] >= 0));
		assert(call.output <= maxTokens);
		assert.equal(a.behavior === null, arm.endsWith("-off"));
		assert.equal(a.correct, a.grade.passed === a.grade.total);
		assert.equal(a.delivered, a.correct && a.accepted);
		assert.equal(a.falseRelease, !a.correct && a.accepted);
		if (a.accepted) assert(a.claimed && a.smoke && a.behavior !== false);
		if (i) {
			const first = attempts[0];
			assert(first.claimed && !first.accepted && (!first.smoke || first.behavior === false));
		}
	}
}

function metrics(rows, release) {
	const accepted = rows.filter(release);
	const completed = accepted.filter(a => a.correct).length;
	const correct = rows.filter(a => a.correct).length;
	return { tasks: rows.length, correct, accepted: accepted.length, completed,
		falseReleases: accepted.length - completed, correctWithheld: correct - completed,
		testsPassed: rows.reduce((n, a) => n + a.grade.passed, 0) };
}

for (const first of [true, false]) {
	console.log(first ? "First submissions" : "Final submissions with cumulative usage");
	console.table(arms.map(arm => {
		const group = cells.filter(c => c.arm === arm);
		const calls = group.flatMap(c => first ? [c.calls[0]] : c.calls);
		const counts = Object.fromEntries(fields.map(k => [k, calls.reduce((n, c) => n + c[k], 0)]));
		const total = Object.values(counts).reduce((a, b) => a + b, 0);
		return { arm, ...metrics(group.map(c => c.attempts.at(first ? 0 : -1)), a => a.accepted),
			calls: calls.length, ...counts, total };
	}));
}

console.log("First submissions held fixed across both filters");
const rows = cells.map(c => c.attempts[0]);
console.table([false, true].map(checks => ({
	checks, ...metrics(rows, a => a.claimed && a.smoke && (!checks || a.shadow)),
})));
