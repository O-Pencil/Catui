/**
 * [WHO]: One opt-in randomized hint intervention per request and per-record estimates
 * [FROM]: Node cryptographic random assignment and checked task results
 * [TO]: Adaptive advisor, retrieval and /memory learning
 * [HERE]: packages/mem-core/src/adaptive/experiment.ts
 */
import { randomInt } from "node:crypto";

type Arm = "shown" | "withheld";
type Counts = { passed: number; failed: number; unknown: number };
export type Comparison = { id: string; shown: Counts; withheld: Counts };
export type Observation = { id: string; arm: Arm; passed?: boolean };

const counts = (): Counts => ({ passed: 0, failed: 0, unknown: 0 });
const validId = (id: string) => typeof id === "string" && /^[a-zA-Z0-9_.:-]{1,200}$/.test(id);

export class Experiment {
	private assigned?: { id: string; arm: Arm };

	constructor(private enabled: boolean, private coin = () => randomInt(2)) {}

	choose(ids: string[]) {
		if (!this.enabled || this.assigned) return;
		const candidates = ids.filter(validId);
		if (candidates.length) return candidates[randomInt(candidates.length)];
	}

	/** Only call when an eligible hint actually fits in the request. Never suppress a safety warning. */
	include(id: string) {
		if (!this.enabled || !validId(id)) return true;
		this.assigned ??= { id, arm: this.coin() ? "shown" : "withheld" };
		return this.assigned.id !== id || this.assigned.arm === "shown";
	}

	result(passed?: boolean): Observation | undefined {
		if (this.assigned) return { ...this.assigned, passed };
	}
}

export function addObservation(rows: Comparison[], sample: Observation) {
	const i = rows.findIndex(row => row.id === sample.id);
	const row = i < 0 ? { id: sample.id, shown: counts(), withheld: counts() } : rows.splice(i, 1)[0]!;
	row[sample.arm][sample.passed === undefined ? "unknown" : sample.passed ? "passed" : "failed"]++;
	rows.unshift(row);
	rows.splice(128);
}

export function validComparison(row: Comparison): boolean {
	const valid = (c: Counts) => c && [c.passed, c.failed, c.unknown].every(v => Number.isSafeInteger(v) && v >= 0);
	return !!row && validId(row.id) && valid(row.shown) && valid(row.withheld);
}

export function comparisonText(row: Comparison) {
	const total = (arm: Counts) => arm.passed + arm.failed;
	const detail = (arm: Counts) => arm.passed + "/" + total(arm) + " (" + arm.unknown + " ungraded)";
	const { shown, withheld } = row;
	const n = total(shown), m = total(withheld);
	const result = n && m ? ((shown.passed / n - withheld.passed / m) * 100).toFixed(1)
		+ " pp" + (Math.min(n, m) < 20 ? " (small sample)" : "") : "insufficient evidence";
	return row.id + " · shown " + detail(shown) + " · withheld " + detail(withheld) + " · observed difference " + result;
}
