/**
 * [WHO]: Runs the heuristic learning experiment and writes redacted reports
 * [FROM]: Node process, file, crypto and argument APIs and the experiment modules
 * [TO]: Developers invoking offline, learn, replay or compare
 * [HERE]: scripts/heuristic-learning-e2e.ts
 */

import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { compare, compareBudget, evaluate } from "./heuristic-learning/compare.js";
import { invalidInputs, publicCases, reservedCases, validSnapshot } from "./heuristic-learning/feed-cases.js";
import { budget, generate, type History, parseSource, totals } from "./heuristic-learning/generate.js";
import { acceptInput, decode, judge, type Score } from "./heuristic-learning/judge.js";
import {
	digest,
	frozenId,
	loadCandidate,
	redactText,
	runBatch,
	runs,
	Stop,
	saveSource,
	verify,
	versions,
} from "./heuristic-learning/runner.js";

const wrong = `function decide(snapshot) {
  return {wakeAgent: snapshot.items.some(item => !snapshot.seen.some(old =>
    old.id === item.id && old.rev >= item.rev))};
}`;
const corrected = wrong.replace("old.id === item.id", "old.source === item.source && old.id === item.id");
const controller = new AbortController();
const { signal } = controller;
process.once("SIGINT", () => controller.abort());
process.once("SIGTERM", () => controller.abort());

function check(ok: unknown, reason: string): asserts ok {
	if (!ok) throw new Stop(reason);
}

function checkCases() {
	check(
		publicCases.length === 12 &&
			reservedCases.length === 40 &&
			reservedCases.filter((test) => test.expected).length === 20,
		"case_count",
	);
	const all = [...publicCases, ...reservedCases];
	check(
		all.every((test) => validSnapshot(test.input)) && new Set(all.map((test) => test.id)).size === all.length,
		"invalid_cases",
	);
}

const faults: string[] = [];
async function expectStop(reason: string, run: () => unknown) {
	try {
		await run();
	} catch (error) {
		if (error instanceof Stop && error.message === reason) {
			faults.push(reason);
			return;
		}
		throw error;
	}
	throw new Stop(`missing_${reason}`);
}

async function selfTest() {
	check(
		invalidInputs.every((input) => acceptInput(input).wakeAgent === true),
		"input_accepted",
	);
	faults.push("invalid_input");
	for (const invalid of ["{}", '{"source":"   "}', JSON.stringify({ source: wrong, extra: true })]) {
		await expectStop("invalid_source", () => parseSource(invalid));
	}
	await expectStop("invalid_json", () => parseSource("plain text"));
	await expectStop("source_limit", () => parseSource(JSON.stringify({ source: "猫".repeat(3000) })));
	await expectStop("forbidden_source", () =>
		parseSource(JSON.stringify({ source: "function decide(snapshot){return Date.now()}" })),
	);
	await expectStop("secret_detected", () =>
		parseSource(JSON.stringify({ source: "function decide(snapshot){const password='example'}" })),
	);
	const snapshot = { seen: [], items: [] };
	for (const [body, expected] of [
		["for (;;) {}", "timeout"],
		["return {wakeAgent:'x'.repeat(1025)}", "output_limit"],
		["return {wakeAgent:true,extra:1}", "invalid_output"],
		["return {wakeAgent:1}", "invalid_output"],
		["return {wakeAgent:true", "invalid_source"],
		["return process.env", "runtime_error"],
		[
			"return {wakeAgent: typeof Date + typeof Math.random + typeof performance + typeof fetch + typeof process + typeof require + typeof Bun + typeof console + typeof eval + typeof Function === 'undefined'.repeat(10)}",
			true,
		],
	] as const) {
		const [output] = await runBatch(`function decide(snapshot){${body}}`, [snapshot], signal);
		check(output !== undefined && decode(output) === expected, `fault_${expected}`);
		faults.push(expected === true ? "host_unavailable" : expected);
	}
	await expectStop("child_exit", () => runBatch(wrong, [], signal));
	const cancellation = new AbortController();
	await expectStop("cancelled", () => {
		const batch = runBatch(wrong, [snapshot], cancellation.signal);
		cancellation.abort();
		return batch;
	});
	await expectStop("batch_timeout", () =>
		runBatch(
			"function decide(snapshot){for (;;) {}}",
			Array.from({ length: 60 }, () => snapshot),
			signal,
		),
	);
	const reply = JSON.stringify({ source: wrong });
	await expectStop("duplicate_source", () => generate({ rounds: [] }, signal, () => reply));
	const exhausted: History = { rounds: [] };
	await expectStop("budget_exhausted", () =>
		generate(exhausted, signal, (_, i) => JSON.stringify({ source: wrong.replaceAll("old", `old${i}`) })),
	);
	check(exhausted.rounds.length === 3, "wrong_call_limit");
	const id = frozenId(randomUUID(), corrected);
	const metadata = JSON.stringify({ ...versions, sourceDigest: digest(corrected) });
	await expectStop("version_mismatch", () => verify(id, wrong, metadata));
	await expectStop("version_mismatch", () =>
		verify(id, wrong, JSON.stringify({ ...versions, sourceDigest: digest(wrong) })),
	);
	await checkComparison();
}

async function checkComparison() {
	const answers = [
		' { "wakeAgent": false } ',
		'{"wakeAgent":false}',
		'{"wakeAgent":true}',
		'{"wakeAgent":true,"wakeAgent":true}',
		'{"wakeAgent":false} extra',
		'{"wakeAgent":1}',
		'{"wakeAgent":true,"extra":false}',
		'["wakeAgent",false]',
	];
	let calls = 0;
	const comparison = await evaluate(
		{ source: corrected, draft: wrong, estimatedUsd: 0.25 },
		publicCases,
		async (prompt, measurement) => {
			const test = publicCases[calls];
			check(test && prompt.split("\n").at(-2) === JSON.stringify(test.input), "wrong_prompt");
			check(!/expected|examples|feedback|previous|"case"/u.test(prompt), "prompt_leak");
			measurement.usage = { input: 10, cachedInput: 2, output: 1 };
			measurement.estimatedUsd = compareBudget.maxEstimatedUsd / answers.length;
			const answer = answers[calls++];
			return answer ?? "";
		},
		signal,
	);
	const { A: baseline, B, manual, draftComparison, costs } = comparison;
	check(B.orderConsistent && B.passed === publicCases.length && B.requests === 0, "replay_failed");
	check(manual.passed === manual.total, "manual_failed");
	check(draftComparison?.fixed === 3 && draftComparison.newErrors === 0, "draft_comparison_failed");
	check(costs?.modelOnly.breakEvenRuns === 2, "break_even_failed");
	check(
		comparison.reason === "budget_exhausted" &&
			baseline &&
			calls === answers.length &&
			baseline.passed === 1 &&
			baseline.misses === 1 &&
			baseline.falseAlarms === 1 &&
			baseline.counts.invalid_output === 5 &&
			baseline.counts.missing_budget === publicCases.length - calls,
		"baseline_failed",
	);
	faults.push("missing_budget");
}

async function offline(history: History) {
	checkCases();
	const source = await generate(history, signal, (prompt, index) => {
		if (index === 0) return JSON.stringify({ source: wrong });
		const feedback = history.rounds[0]?.score?.feedback;
		check(
			index === 1 &&
				feedback?.length === 2 &&
				feedback[0]?.case === "p04" &&
				prompt.includes(JSON.stringify(wrong)) &&
				prompt.includes(JSON.stringify(feedback)),
			"missing_feedback",
		);
		return JSON.stringify({ source: corrected });
	});
	check(source === corrected && history.rounds.length === 2, "correction_failed");
	await selfTest();
	return source;
}

async function replay(source: string) {
	const first = await judge(source, signal);
	const second = await judge(source, signal, [...publicCases].reverse());
	check(JSON.stringify(first.results) === JSON.stringify(second.results.reverse()), "replay_inconsistent");
	check(first.passed === publicCases.length, "replay_failed");
	return first;
}

const start = performance.now();
const history: History = { rounds: [] };
let mode: string | undefined;
let original: string | undefined;
let sourceDigest: string | undefined;
let candidate: string | undefined;
let score: Score | undefined;
let comparison: Awaited<ReturnType<typeof compare>> | undefined;
let reason = "passed";
let exitCode = 0;

function options() {
	try {
		const { values, tokens } = parseArgs({
			options: { mode: { type: "string" }, run: { type: "string" }, provider: { type: "string" } },
			tokens: true,
		});
		if (tokens.length !== Object.keys(values).length) throw new Stop("invalid_options");
		return values;
	} catch {
		throw new Stop("invalid_options");
	}
}

try {
	const values = options();
	mode = values.mode;
	if (mode === "offline" && values.provider === undefined && values.run === undefined) {
		candidate = await offline(history);
	} else if (mode === "learn" && values.provider === "codex" && values.run === undefined) {
		candidate = await generate(history, signal);
	} else if (mode === "replay" && values.provider === undefined && values.run) {
		const source = loadCandidate(values.run);
		original = values.run;
		sourceDigest = digest(source);
		score = await replay(source);
	} else if (mode === "compare" && values.provider === undefined && values.run) {
		checkCases();
		comparison = await compare(values.run, signal);
		original = values.run;
		reason = comparison.reason;
		exitCode = reason === "passed" ? 0 : 1;
	} else throw new Stop("invalid_options");
	if (signal.aborted) throw new Stop("cancelled");
} catch (error) {
	reason = signal.aborted ? "cancelled" : error instanceof Stop ? error.message : "run_failed";
	const configurationError =
		reason === "invalid_options" ||
		reason.startsWith("codex_") ||
		(mode === "compare" && (reason === "version_mismatch" || reason === "usage_missing"));
	exitCode = reason === "cancelled" ? 130 : configurationError ? 2 : 1;
	candidate = undefined;
}
const id = randomUUID();
const runId = candidate ? frozenId(id, candidate) : id;
const directory = join(runs, runId);
mkdirSync(directory, { recursive: true });
if (history.draft) saveSource(directory, "draft", history.draft);
if (candidate) saveSource(directory, "candidate", candidate);
score ??= history.rounds.at(-1)?.score;
const common = {
	runId,
	mode,
	original,
	reason,
	exitCode,
	elapsedMs: Math.round(performance.now() - start),
};
const summary =
	mode === "compare"
		? {
				...common,
				aPassed: comparison?.A?.passed ?? null,
				bPassed: comparison?.B.passed ?? null,
				requests: comparison?.A?.requests ?? 0,
				estimatedUsd: comparison?.A ? comparison.A.estimatedUsd : null,
				breakEvenRuns: comparison?.costs?.modelOnly.breakEvenRuns ?? null,
			}
		: {
				...common,
				sourceDigest: candidate ? digest(candidate) : sourceDigest,
				scores: history.rounds.map((round) => round.score?.passed ?? null),
				passed: score?.passed ?? null,
				total: publicCases.length,
				...totals(history.rounds),
			};
const report = {
	...summary,
	commit: execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim(),
	...versions,
	...(mode === "compare"
		? comparison
		: {
				provider: mode === "learn" ? "codex" : null,
				model: history.model ?? null,
				budget,
				rounds: history.rounds,
				score,
				orderConsistent: mode === "replay" && score ? true : undefined,
				faults,
			}),
};
writeFileSync(join(directory, "report.json"), `${redactText(JSON.stringify(report, null, 2))}\n`, { flag: "wx" });
process.stdout.write(`${redactText(JSON.stringify(summary))}\n`);
process.exitCode = exitCode;
