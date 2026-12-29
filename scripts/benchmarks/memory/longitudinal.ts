/**
 * [WHO]: Chronological A/B replay with an additional frozen-policy ablation
 * [FROM]: history-replay.ts for withheld paths and NanoMem's real signal policy for bounded feedback
 * [TO]: Run with the previous event-memory patch in CATUI_MEMORY_BASELINE_PATCH
 * [HERE]: scripts/benchmarks/memory/longitudinal.ts - retrieval feedback simulation, no provider calls
 */
import assert from "node:assert/strict";
import { contextFor, loadLearning, recordOutcomes } from "../../../packages/mem-core/src/adaptive/learning.js";
import { compare, replay, summarize } from "./history-replay.js";

assert.ok(process.env.CATUI_MEMORY_BASELINE_PATCH, "Set CATUI_MEMORY_BASELINE_PATCH to the frozen event-memory patch");
const {rev, patch, history, rounds} = await replay(async (memoryDir, root, prompt, labels) => {
	await recordOutcomes(memoryDir, root, prompt, labels);
	const {weights} = await loadLearning(memoryDir, root);
	const context = contextFor(prompt);
	for (const {signal} of labels) {
		assert.ok(weights.some(w => w.context === context && w.signal === signal), "Missing saved weight for " + signal);
	}
});
const baseline = rounds.map(row => row.a);
const frozen = rounds.map(row => row.b);
const online = rounds.map(row => row.online!);
const labels = online.flatMap(row => row.labels);
const learned = online.filter(row => row.labels.length).length;
for (const [i, row] of online.entries()) {
	assert.equal(row.labels.length, rounds[i].available ? row.ids.length : 0, "Missing signal attribution");
}
if (rounds.some(row => row.available)) assert.ok(learned, "No policy signal labels were delivered");
const bySignal: Record<string, {positive: number; negative: number}> = {};
for (const {signal, passed} of labels) {
	const entry = bySignal[signal] ??= {positive: 0, negative: 0};
	if (passed) entry.positive++;
	else entry.negative++;
}

// Quartiles are fixed before grading. Each counts misses on unanswerable cases too.
const width = Math.ceil(rounds.length / 4);
const windows = Array.from({length: Math.ceil(rounds.length / width)}, (_, i) => {
	const start = i * width;
	const end = Math.min(rounds.length, start + width);
	const a = baseline.slice(start, end), b = frozen.slice(start, end), c = online.slice(start, end);
	return {
		first: start + 1, last: end, answerable: rounds.slice(start, end).filter(r => r.available).length,
		baseline: summarize(a).after, frozen: summarize(b).after, online: summarize(c).after,
		onlineVsBaseline: compare(a, c), learningDelta: compare(b, c),
	};
});
console.log(JSON.stringify({
	rev, patch, history, tasks: rounds.length, available: rounds.filter(r => r.available).length,
	feedback: {tasks: learned, labels: labels.length, bySignal},
	baseline: summarize(baseline), frozen: summarize(frozen), online: summarize(online),
	frozenVsBaseline: compare(baseline, frozen), onlineVsBaseline: compare(baseline, online),
	onlineVsFrozen: compare(frozen, online), windows,
}));
