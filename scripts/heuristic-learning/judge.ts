/**
 * [WHO]: Scores sandbox results and limits public counterexamples
 * [FROM]: Feed cases and the batch runner
 * [TO]: Generation, comparison and offline checks
 * [HERE]: scripts/heuristic-learning/judge.ts
 */

import { type FeedCase, publicCases, type Snapshot, validSnapshot } from "./feed-cases.js";
import { runBatch, Stop } from "./runner.js";

export function acceptInput(value: unknown) {
	return validSnapshot(value) ? { input: value } : ({ kind: "invalid_input", wakeAgent: true } as const);
}

const errors = new Set(["timeout", "invalid_source", "invalid_output", "runtime_error", "output_limit"]);

export function decode(output: string) {
	if (errors.has(output)) return output;
	if (output === '{"wakeAgent":true}') return true;
	if (output === '{"wakeAgent":false}') return false;
	return "invalid_output";
}

function compare(test: FeedCase, output: string) {
	const actual = decode(output);
	if (typeof actual === "string") return { kind: actual };
	if (actual !== test.expected) return { case: test.id, expected: test.expected, actual, kind: "wrong_answer" };
	return { case: test.id, actual, kind: "pass" };
}

export async function judge(source: string, signal: AbortSignal, cases: readonly FeedCase[] = publicCases) {
	const inputs: Snapshot[] = cases.map((test) => {
		const result = acceptInput(test.input);
		if (!result.input) throw new Stop("invalid_input");
		return result.input;
	});
	const outputs = await runBatch(source, inputs, signal);
	const results = cases.map((test, index) => compare(test, outputs[index] ?? ""));
	const failures = results.filter((result) => result.kind !== "pass");
	const feedback = failures
		.filter(
			(failure, i) =>
				failure.kind === "wrong_answer" || failures.findIndex((other) => other.kind === failure.kind) === i,
		)
		.slice(0, 2);
	return { passed: cases.length - failures.length, total: cases.length, results, feedback };
}

export type Score = Awaited<ReturnType<typeof judge>>;
