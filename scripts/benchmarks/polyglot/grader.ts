/**
 * [WHO]: Grades one JavaScript solution against all cases in a pinned Polyglot exercise
 * [FROM]: Upstream Exercism specifications, Node test events and the shared Grub sandbox
 * [TO]: Polyglot offline calibration and independent trial scoring
 * [HERE]: scripts/benchmarks/polyglot/grader.ts - separate from the candidate workspace
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isolatedChecks } from "../grub-isolation.js";

const totals = new Map([["forth", 49], ["bowling", 30], ["react", 13]]);

// These three suites only use deep equality and toThrow(new Error(message)).
// Bind xtest directly to test so skipped cases use the same hooks as active cases.
const adapter = `
import { beforeEach, describe, test, test as xtest } from "node:test";
import { deepStrictEqual, throws } from "node:assert/strict";
function expect(actual) {
	return {
		toEqual(expected) { deepStrictEqual(actual, expected); },
		toThrow(expected) { throws(actual, error => error instanceof Error && error.message === expected.message); }
	};
}
`;

// A dedicated descriptor keeps module logs out of the score. Emit only leaf
// test results after the complete run, without stack traces or assertion values.
const reporter = `
import { writeFileSync } from "node:fs";
export default async function* report(events) {
	let results = "";
	for await (const { type, data } of events) {
		if (type !== "test:pass" && type !== "test:fail") continue;
		if (data.details.type === "suite") continue;
		results += (type === "test:pass" && !data.skip && !data.todo ? "+" : "-") + data.line + "\\n";
	}
	writeFileSync(3, results);
}
`;

/** Execute a full exercise in a fresh, read-only, network-denied subprocess. */
export function grade(root: string, id: string, source: string): { passed: number; total: number; failures: string[] } {
	const total = totals.get(id);
	if (!total) throw new Error("Unsupported Polyglot exercise");
	const spec = readFileSync(join(root, "javascript/exercises/practice", id, `${id}.spec.js`), "utf8");
	const suite = adapter + spec;
	const lines = suite.split("\n").flatMap((line, i) => /^\s*x?test\(/.test(line) ? [i + 1] : []);
	if (lines.length !== total) throw new Error(`Unexpected ${id} suite size`);

	const cwd = realpathSync(mkdtempSync(join(tmpdir(), "grub-polyglot-grade-")));
	try {
		const { prefix: [command, ...args] } = isolatedChecks(cwd);
		// An extensionless ES module resolves the upstream import verbatim.
		writeFileSync(join(cwd, "package.json"), '{"type":"module"}');
		writeFileSync(join(cwd, id), source);
		writeFileSync(join(cwd, "suite.mjs"), suite);
		writeFileSync(join(cwd, "reporter.mjs"), reporter);
		// Invoke the suite directly. The --test launcher forks a worker that
		// would survive a hard timeout during synchronous module evaluation.
		const result = spawnSync(command, [...args, "--test-reporter=./reporter.mjs", "suite.mjs"], {
			cwd, env: { HOME: cwd, TMPDIR: cwd }, stdio: ["ignore", "ignore", "ignore", "pipe"], encoding: "utf8",
			timeout: 15_000, killSignal: "SIGKILL", maxBuffer: 16_384,
		});
		const incomplete = { passed: 0, total, failures: ["incomplete-suite"] };
		if (result.error || result.signal) return incomplete;
		const events = (result.output[3] ?? "").trim().split("\n");
		if (events.length !== total) return incomplete;
		const failures: string[] = [];
		for (const [index, line] of lines.entries()) {
			if (events[index] === `-${line}`) failures.push(`${id}-${index + 1}`);
			else if (events[index] !== `+${line}`) return incomplete;
		}
		if (result.status !== (failures.length ? 1 : 0)) return incomplete;
		return { passed: total - failures.length, total, failures };
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}
