/**
 * [WHO]: Narrows unknown records and arrays
 * [FROM]: JavaScript runtime checks
 * [TO]: Feed validation, source parsing, comparison and Codex messages
 * [HERE]: scripts/heuristic-learning/values.ts
 */

export function isDynamicRecord(value: unknown): value is Readonly<Record<string, unknown>> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isValueArray(value: unknown): value is unknown[] {
	return Array.isArray(value);
}
