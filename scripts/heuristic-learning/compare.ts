/**
 * [WHO]: Compares direct decisions with frozen, handwritten and draft programs
 * [FROM]: Node file APIs, feed cases, guards, generation, judge, manual baseline and runner
 * [TO]: Experiment entry point
 * [HERE]: scripts/heuristic-learning/compare.ts
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { isDynamicRecord, isValueArray } from "./values.js";
import { type FeedCase, reservedCases, type Snapshot } from "./feed-cases.js";
import { codex, feedRules, type History, type Measurement, totals, zeroUsage } from "./generate.js";
import { decode } from "./judge.js";
import { manualSource } from "./manual.js";
import { containsSecret, digest, loadCandidate, runBatch, runs, Stop } from "./runner.js";

export const compareBudget = { maxCalls: 40, maxEstimatedUsd: 1, timeoutMs: 120_000 };
const costSource = "estimateUsageCost (USD estimate, not a bill)";
const local = { request: 0, usage: zeroUsage, estimatedUsd: 0 };
type Failure = "invalid_output" | "error" | "timeout" | "missing_budget";
type Decision = boolean | Failure;
type Kind = "pass" | "miss" | "false_positive" | Failure;

function loadLearn(id: string) {
	const directory = join(runs, id);
	try {
		const source = loadCandidate(id);
		const report = JSON.parse(readFileSync(join(directory, "report.json"), "utf8"));
		if (
			!isDynamicRecord(report) ||
			report.runId !== id ||
			report.mode !== "learn" ||
			report.reason !== "passed" ||
			report.sourceDigest !== digest(source) ||
			report.provider !== "codex" ||
			!isDynamicRecord(report.model) ||
			typeof report.model.id !== "string" ||
			typeof report.model.effort !== "string" ||
			!isValueArray(report.rounds) ||
			!report.rounds.length ||
			report.requests !== report.rounds.length
		)
			throw new Stop("version_mismatch");
		let estimatedUsd = 0;
		for (const round of report.rounds) {
			if (
				!isDynamicRecord(round) ||
				round.request !== 1 ||
				typeof round.estimatedUsd !== "number" ||
				!Number.isFinite(round.estimatedUsd) ||
				round.estimatedUsd < 0
			)
				throw new Stop("usage_missing");
			estimatedUsd += round.estimatedUsd;
		}
		if (estimatedUsd !== report.estimatedUsd) throw new Stop("usage_missing");
		const draftPath = join(directory, "draft.js");
		const draft = existsSync(draftPath) ? readFileSync(draftPath, "utf8") : null;
		const first = report.rounds[0];
		if (draft !== null && (!isDynamicRecord(first) || digest(draft) !== first.sourceDigest || containsSecret(draft)))
			throw new Stop("version_mismatch");
		const model = { id: report.model.id, effort: report.model.effort };
		return { source, draft, model, requests: report.requests, estimatedUsd };
	} catch (error) {
		if (error instanceof Stop && error.message === "usage_missing") throw error;
		throw new Stop("version_mismatch");
	}
}

function classify(expected: boolean, decision: Decision): Kind {
	if (typeof decision !== "boolean") return decision;
	if (decision === expected) return "pass";
	return expected ? "miss" : "false_positive";
}

function result(test: FeedCase, decision: Decision, elapsedMs: number, measurement: Measurement) {
	return {
		case: test.id,
		expected: test.expected,
		actual: typeof decision === "boolean" ? decision : null,
		kind: classify(test.expected, decision),
		...measurement,
		elapsedMs,
	};
}

type CaseResult = ReturnType<typeof result> & { error?: string };

function summarize(results: CaseResult[], start: number, source: string) {
	const counts: Record<Kind, number> = {
		pass: 0,
		miss: 0,
		false_positive: 0,
		invalid_output: 0,
		error: 0,
		timeout: 0,
		missing_budget: 0,
	};
	for (const row of results) counts[row.kind]++;
	const measured = results.filter((row) => row.kind !== "missing_budget");
	const times = measured.map((row) => row.elapsedMs).sort((a, b) => a - b);
	return {
		passed: counts.pass,
		total: results.length,
		accuracy: counts.pass / results.length,
		misses: counts.miss,
		falseAlarms: counts.false_positive,
		counts,
		...totals(measured),
		costSource: source,
		elapsedMs: Math.round(performance.now() - start),
		p95Ms: times[Math.ceil(times.length * 0.95) - 1] ?? null,
		results,
	};
}

type Group = ReturnType<typeof summarize>;

async function replay(source: string, cases: readonly FeedCase[], signal: AbortSignal) {
	const start = performance.now();
	const results: CaseResult[] = [];
	for (const test of cases) {
		const before = performance.now();
		const [output] = await runBatch(source, [test.input], signal);
		const value = decode(output ?? "");
		const decision = typeof value === "boolean" || value === "timeout" || value === "invalid_output" ? value : "error";
		results.push({
			...result(test, decision, Math.round(performance.now() - before), local),
			...(typeof value === "string" ? { error: value } : {}),
		});
	}
	return summarize(results, start, "No model requests");
}

function promptFor(input: Snapshot) {
	const prompt = [
		feedRules,
		JSON.stringify(input),
		'Return only one JSON object, either {"wakeAgent":true} or {"wakeAgent":false}.',
	].join("\n");
	if (containsSecret(prompt)) throw new Stop("secret_detected");
	return prompt;
}

function parseDecision(answer: string): Decision {
	if (answer.includes(",")) return "invalid_output";
	try {
		const value = decode(JSON.stringify(JSON.parse(answer)));
		return typeof value === "boolean" ? value : "invalid_output";
	} catch {
		return "invalid_output";
	}
}

type Request = Awaited<ReturnType<typeof codex>>;

async function direct(cases: readonly FeedCase[], request: Request, signal: AbortSignal) {
	const start = performance.now();
	const results: CaseResult[] = [];
	for (const test of cases) {
		if (signal.aborted) throw new Stop("cancelled");
		const spent = totals(results);
		if (
			spent.requests >= compareBudget.maxCalls ||
			spent.estimatedUsd === null ||
			spent.estimatedUsd >= compareBudget.maxEstimatedUsd
		) {
			results.push(result(test, "missing_budget", 0, { request: 0, usage: null, estimatedUsd: null }));
			continue;
		}
		const prompt = promptFor(test.input);
		const before = performance.now();
		const measurement: Measurement = { request: 1, usage: null, estimatedUsd: null };
		const timeout = AbortSignal.timeout(compareBudget.timeoutMs);
		const turn = AbortSignal.any([signal, timeout]);
		let decision: Decision;
		try {
			decision = parseDecision(await request(prompt, measurement, turn));
		} catch (error) {
			if (error instanceof Stop) throw error;
			decision = "error";
		}
		if (signal.aborted) throw new Stop("cancelled");
		if (timeout.aborted) decision = "timeout";
		results.push(result(test, decision, Math.round(performance.now() - before), measurement));
	}
	return summarize(results, start, costSource);
}

function changes(draft: Group, final: Group) {
	if (draft.results.some((row) => row.error === "invalid_source")) return { reason: "generation_failed" };
	const results = draft.results.map((row, index) => {
		const last = final.results[index];
		if (!last || row.case !== last.case) throw new Stop("version_mismatch");
		return {
			case: row.case,
			draft: row.kind,
			final: last.kind,
			fixed: row.kind !== "pass" && last.kind === "pass",
			newError: row.kind === "pass" && last.kind !== "pass",
		};
	});
	return {
		fixed: results.filter((row) => row.fixed).length,
		newErrors: results.filter((row) => row.newError).length,
		results,
	};
}

function economics(G: number, directGroup: Group, frozen: Group) {
	const A =
		directGroup.estimatedUsd === null || !directGroup.requests ? null : directGroup.estimatedUsd / directGroup.requests;
	const B = 0;
	const skips = frozen.results.filter((row) => !row.expected);
	const correctSkipRate = skips.filter((row) => row.kind === "pass").length / skips.length;
	return {
		modelOnly: {
			costSource,
			G,
			A,
			B,
			sampledRequests: directGroup.requests,
			basis: "G includes all learn rounds. A includes all attempted cases, including failures. B uses zero tokens.",
			breakEvenRuns: A !== null && A > B ? Math.ceil(G / (A - B)) : null,
			netSavingsUsdAt30: A === null ? null : 30 * (A - B) - G,
		},
		fullCost: {
			status: "uncertain",
			machineUsdPerSecond: null,
			laborUsdPerHour: null,
			developmentHours: null,
			generation: "G + machine cost + (verification and review minutes / 60) * hourly rate",
			direct: "A + machine and labor cost per direct decision",
			replay: "B + machine and labor cost per replay",
			manual: {
				status: "uncertain",
				assumedMinutes: { writing: 10, verification: 10, review: 5 },
				generation: "25 / 60 * hourly rate + machine cost",
				replay: "Machine and labor cost per manual rule execution",
				breakEvenRuns: null,
				netSavingsUsdAt30: null,
			},
			breakEvenRuns: "ceil(generation / (direct - replay)) only if direct > replay",
			netSavingsUsdAt30: "30 * (direct - replay) - generation",
		},
		routine: {
			status: "uncertain",
			basis:
				"Hypothetical idle rates. The balanced sample does not measure production frequency. Work after wake still costs money.",
			averageIdleUsd: null,
			precheckUsd: null,
			formula: "correctSkipShare * averageIdleUsd - precheckUsd",
			scenarios: [0.1, 0.5, 0.9].map((assumedIdleRate) => ({
				assumedIdleRate,
				correctSkipShare: assumedIdleRate * correctSkipRate,
				netSavingsUsdPerRun: null,
			})),
		},
	};
}

function verdict(A: Group | null, orderConsistent: boolean, manual: Group) {
	if (!orderConsistent) return "replay_inconsistent";
	if (!A) return "replay_failed";
	if (A.estimatedUsd === null) return "usage_missing";
	if (A.counts.missing_budget || A.estimatedUsd > compareBudget.maxEstimatedUsd) return "budget_exhausted";
	if (A.results.some((row) => row.actual === null)) return "incomplete_baseline";
	if (manual.passed !== manual.total) return "manual_failed";
	return "passed";
}

export async function evaluate(
	learn: { source: string; draft: string | null; estimatedUsd: number },
	cases: readonly FeedCase[],
	request: Request,
	signal: AbortSignal,
) {
	const first = await replay(learn.source, cases, signal);
	const second = await replay(learn.source, [...cases].reverse(), signal);
	const orderConsistent = first.results.every((row, index) => {
		const other = second.results.at(-index - 1);
		return (
			other?.case === row.case && other.actual === row.actual && other.kind === row.kind && other.error === row.error
		);
	});
	const B = { ...first, second, orderConsistent, totalElapsedMs: first.elapsedMs + second.elapsedMs };
	const manual = {
		...(await replay(manualSource, cases, signal)),
		bytes: Buffer.byteLength(manualSource),
		lines: manualSource.split("\n").length,
		sourceDigest: digest(manualSource),
	};
	const draft = learn.draft === null ? null : await replay(learn.draft, cases, signal);
	const replayPassed =
		orderConsistent &&
		B.passed === cases.length &&
		second.passed === cases.length &&
		B.misses === 0 &&
		B.requests + second.requests === 0;
	const A = replayPassed ? await direct(cases, request, signal) : null;
	return {
		reason: verdict(A, orderConsistent, manual),
		A,
		B,
		manual,
		draft,
		draftComparison: draft ? changes(draft, B) : null,
		costs: A ? economics(learn.estimatedUsd, A, B) : null,
	};
}

export async function compare(id: string, signal: AbortSignal) {
	const learn = loadLearn(id);
	const history: History = { rounds: [] };
	const request = await codex(history, signal).catch((error) => {
		throw error instanceof Stop ? error : new Stop("codex_unavailable");
	});
	if (history.model?.id !== learn.model.id || history.model.effort !== learn.model.effort)
		throw new Stop("codex_model_unavailable");

	const evaluation = await evaluate(learn, reservedCases, request, signal);
	return {
		...evaluation,
		sourceDigest: digest(learn.source),
		reservedDigest: digest(JSON.stringify(reservedCases)),
		provider: "codex",
		model: learn.model,
		budget: compareBudget,
		learn: { requests: learn.requests, estimatedUsd: learn.estimatedUsd, costSource },
		totalModelRequests: learn.requests + (evaluation.A?.requests ?? 0),
	};
}
