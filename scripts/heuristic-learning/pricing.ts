/**
 * [WHO]: Estimates USD for a single gpt-6.3-astra request
 * [FROM]: Catnip Codex rates and the experiment measurement type
 * [TO]: Local Codex client
 * [HERE]: scripts/heuristic-learning/pricing.ts
 */

import type { Measurement } from "./generate.js";

const short = { input: 8, cached: 0.4, output: 40 };
const long = { from: 272_001, input: 16, cached: 0.8, output: 60 };

export function estimateUsageCost({ input, cachedInput, output }: NonNullable<Measurement["usage"]>): number {
	const rates = input >= long.from ? long : short;
	return ((input - cachedInput) * rates.input + cachedInput * rates.cached + output * rates.output) / 1_000_000;
}
