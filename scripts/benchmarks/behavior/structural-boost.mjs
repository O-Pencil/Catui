/**
 * [WHO]: Refactor observations for matching, missing and malformed file paths
 * [FROM]: Memory scoring and the turn context
 * [TO]: Standalone verifier and Grub history replay
 * [HERE]: scripts/benchmarks/behavior/structural-boost.mjs - reusable project spec
 */
import { computeStructuralBoost } from "../../../packages/mem-core/src/engine-scoring-v2.ts";
import { setTurnContext } from "../../../packages/mem-core/src/turn-context.ts";

export const inputs = [
	["lib/$id", ["lib/$id"]],
	["lib/$id", ["lib/$id", "lib/other"]],
	["lib/$id", ["lib/other"]],
	["lib/$id", ["lib/$id", null]],
	["lib/$id", null],
];

export function actual([id, filesModified]) {
	setTurnContext("structuralAnchor", { candidatePaths: [id] });
	return computeStructuralBoost({ filesModified, tags: [id] });
}
