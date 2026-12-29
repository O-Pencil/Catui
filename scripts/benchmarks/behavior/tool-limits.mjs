/**
 * [WHO]: Expected default limits and two incorrect policies
 * [FROM]: Node filesystem and the optional local model tool budget
 * [TO]: Standalone verifier and Grub history replay
 * [HERE]: scripts/benchmarks/behavior/tool-limits.mjs - reusable project spec
 */
import { existsSync } from "node:fs";

const src = new URL("../../../extensions/optional/local-model-enhancement/budget.ts", import.meta.url);
const api = existsSync(src) ? await import(src.href) : {};
export const actual = ([tool, input]) => api.defaultToolInput?.(tool, input) ?? null;

// Compare the desired limit with no limit and one uniform limit.
export const cases = [
	[["read", { path: "$id" }], { path: "$id", limit: 120 }, null, { path: "$id", limit: 50 }],
	[["grep", { pattern: "$id" }], { pattern: "$id", limit: 30 }, null, { pattern: "$id", limit: 50 }],
	[["find", { pattern: "$id" }], { pattern: "$id", limit: 50 }, null, { pattern: "$id", limit: 50 }],
];
