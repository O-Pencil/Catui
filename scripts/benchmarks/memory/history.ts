/**
 * [WHO]: Compare paired retrieval before and after a tool observation on real repository history
 * [FROM]: Shared historical replay, a pinned NanoMem adapter and working-tree NanoMem
 * [TO]: Run with node --import tsx scripts/benchmarks/memory/history.ts from the repo root
 * [HERE]: scripts/benchmarks/memory/history.ts
 */
import { compare, replay, summarize } from "./history-replay.js";

const {rev, patch, history, rounds} = await replay();
const a = rounds.map(r => r.a), b = rounds.map(r => r.b);
const baseline = summarize(a), candidate = summarize(b);
const {won, lost} = compare(a, b);
const counts = {
	tasks: rounds.length, available: rounds.filter(r => r.available).length,
	beforeA: baseline.before, beforeB: candidate.before, afterA: baseline.after, afterB: candidate.after,
	won, lost, fired: candidate.hints,
	toolWins: b.filter(r => r.hit > r.before).length, toolLosses: b.filter(r => r.hit < r.before).length,
	timeoutA: baseline.timeouts, timeoutB: candidate.timeouts,
};
console.log(JSON.stringify({
	rev, patch, history, counts, p95Ms: [baseline.p95Ms, candidate.p95Ms], baseline, candidate,
}));
