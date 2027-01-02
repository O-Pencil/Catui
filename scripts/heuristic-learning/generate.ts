/**
 * [WHO]: Generates and corrects bounded candidates and aggregates measurements
 * [FROM]: Public cases, judge, guards, runner and local Codex client
 * [TO]: Experiment entry point and comparison
 * [HERE]: scripts/heuristic-learning/generate.ts
 */

import { isDynamicRecord } from "./values.js";
import { codex } from "./codex-cli.js";
import { publicCases } from "./feed-cases.js";
import { judge, type Score } from "./judge.js";
import { containsSecret, digest, Stop } from "./runner.js";

export const feedRules = [
	"The seen and items arrays contain records with nonempty case-sensitive strings source and id and a nonnegative safe integer rev.",
	"Group each array by the pair (source,id) and take the maximum rev. Wake if any group in items is new or has a higher maximum than in seen. Ignore order, duplicates, older versions, empty items and deletions.",
].join("\n");

const rules = [
	'Return only a JSON object with one field "source". Write one synchronous JavaScript function decide(snapshot) of at most 8192 UTF-8 bytes. No tools, imports, clock, random values, global state or sample-specific constants.',
	`Return exactly {wakeAgent: boolean}. ${feedRules}`,
	"Use a general rule. Return the complete corrected function after a failure.",
].join("\n");

const examples = publicCases.map(({ id, input }) => ({ case: id, input }));
export const budget = { maxCalls: 3, maxEstimatedUsd: 0.25 };
export const zeroUsage = { input: 0, cachedInput: 0, output: 0 };
type Usage = typeof zeroUsage;
export type Measurement = {
	request: number;
	usage: Usage | null;
	estimatedUsd: number | null;
};
type Round = Measurement & {
	sourceDigest?: string;
	score?: Score;
	delta?: number;
	error?: string;
	elapsedMs: number;
};
export type History = {
	model?: { id: string; effort: string };
	rounds: Round[];
	draft?: string;
};
export function totals(rounds: Measurement[]) {
	const requests = rounds.reduce((sum, round) => sum + round.request, 0);
	const tokens = { ...zeroUsage };
	let estimatedUsd = 0;
	for (const round of rounds) {
		if (!round.usage || round.estimatedUsd === null) return { requests, usage: null, estimatedUsd: null };
		tokens.input += round.usage.input;
		tokens.cachedInput += round.usage.cachedInput;
		tokens.output += round.usage.output;
		estimatedUsd += round.estimatedUsd;
	}
	return { requests, usage: tokens, estimatedUsd };
}

export { codex };

export function parseSource(answer: string) {
	let value: unknown;
	try {
		value = JSON.parse(answer);
	} catch {
		throw new Stop("invalid_json");
	}
	if (
		!isDynamicRecord(value) ||
		Object.keys(value).length !== 1 ||
		typeof value.source !== "string" ||
		!value.source.trim()
	)
		throw new Stop("invalid_source");
	const source = value.source;
	if (Buffer.byteLength(source) > 8192) throw new Stop("source_limit");
	if (containsSecret(source)) throw new Stop("secret_detected");
	if (
		/\b(?:import|require|Date|performance|random|globalThis|process|eval|Function)\b|["'](?:p\d\d|A|a|B|7|8|X|x)["']/u.test(
			source,
		)
	)
		throw new Stop("forbidden_source");
	if (!/^\s*function\s+decide\s*\(\s*snapshot\s*\)\s*\{[\s\S]*\}\s*$/u.test(source)) throw new Stop("invalid_source");
	return source;
}

export async function generate(
	history: History,
	signal: AbortSignal,
	fixture?: (prompt: string, index: number) => string,
) {
	const request = fixture
		? (prompt: string) => fixture(prompt, history.rounds.length - 1)
		: await codex(history, signal);
	const submitted = new Set<string>();
	let previous: string | null = null;
	let feedback: Score["feedback"] = [];
	let lastScore: number | undefined;
	for (let index = 0; index < budget.maxCalls; index++) {
		if (signal.aborted) throw new Stop("cancelled");
		const spent = totals(history.rounds).estimatedUsd;
		if (spent === null || spent >= budget.maxEstimatedUsd) throw new Stop("budget_exhausted");
		const prompt = `${rules}\n${JSON.stringify({ previous, feedback, examples })}`;
		if (containsSecret(prompt)) throw new Stop("secret_detected");
		const start = performance.now();
		const round: Round = { request: 0, usage: zeroUsage, estimatedUsd: 0, elapsedMs: 0 };
		history.rounds.push(round);
		try {
			const answer = await request(prompt, round);
			if (signal.aborted) throw new Stop("cancelled");
			if (!round.usage || round.estimatedUsd === null) throw new Stop("usage_missing");
			if (spent + round.estimatedUsd > budget.maxEstimatedUsd) throw new Stop("budget_exhausted");
			let source: string;
			try {
				source = parseSource(answer);
			} catch (error) {
				if (!(error instanceof Stop) || !["invalid_json", "invalid_source", "source_limit"].includes(error.message))
					throw error;
				round.error = error.message;
				feedback = [{ kind: error.message }];
				previous = null;
				continue;
			}
			if (index === 0) history.draft = source;
			round.sourceDigest = digest(source);
			const trimmed = source.trim();
			if (submitted.has(trimmed)) throw new Stop("duplicate_source");
			submitted.add(trimmed);
			const score = await judge(source, signal);
			round.score = score;
			if (lastScore !== undefined) round.delta = score.passed - lastScore;
			if (score.passed === score.total) return source;
			if (score.results.some((result) => result.kind === "timeout" || result.kind === "output_limit"))
				throw new Stop("sandbox_limit");
			lastScore = score.passed;
			previous = source;
			feedback = score.feedback;
		} catch (error) {
			round.error = signal.aborted ? "cancelled" : error instanceof Stop ? error.message : "generation_failed";
			throw new Stop(round.error);
		} finally {
			round.elapsedMs = Math.round(performance.now() - start);
		}
	}
	throw new Stop("budget_exhausted");
}
