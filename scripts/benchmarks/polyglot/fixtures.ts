/**
 * [WHO]: Frozen task briefs, public smoke checks and calibration mutations
 * [FROM]: A pinned local Aider Polyglot checkout and independently authored project specs
 * [TO]: Trial orchestration and calibration, never imported by submitted solutions
 * [HERE]: scripts/benchmarks/polyglot/fixtures.ts - bounded JavaScript task selection
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export const revision = "7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f";
export const ids = ["forth", "bowling", "react"] as const;
export type Id = typeof ids[number];

const tasks = {
	forth: {
		goal: "Build a persistent stack language interpreter in forth.js.",
		steps: [
			"Export class Forth, one independent dictionary per instance",
			"evaluate(program) processes whitespace-separated words left to right",
			"Expose the current stack array via .stack, top last",
			"Preserve the stack and definitions across evaluations",
			"Handle signed decimal integers", "Implement + - * and integer / with correct operand order",
			"DUP copies the top", "DROP pops", "SWAP exchanges the top pair", "OVER copies the second item",
			"All words are case-insensitive", "Support : name body ; including combinations of existing words",
			"Permit redefining built-ins and user words while retaining prior bindings in earlier definitions",
			"Throw Error('Stack empty') on underflow or Error('Division by zero') on zero divisor",
			"Unknown words throw 'Unknown command', numeric definition names throw 'Invalid definition'",
		],
		smoke: 'const f = new api.Forth(); f.evaluate("6 7 +"); assert.deepEqual(f.stack, [13]);',
		fault: ["program.toLowerCase()", "program"],
	},
	bowling: {
		goal: "Implement ten-pin bowling including live validation and fill rolls in bowling.js.",
		steps: [
			"Export class Bowling", "roll(pins) records one ball, score() returns the final number",
			"Ten frames of ten pins each", "Open frames score two rolls", "Spares add the next roll",
			"Strikes end a frame after one ball", "Strikes add the next two rolls, including consecutive strikes",
			"Allow one fill ball for a final spare", "Allow two for a final strike",
			"Reset pins correctly between fill balls", "Fill balls give no extra bonuses or frames",
			"Negative rolls throw Error('Negative roll is invalid')",
			"Excess on any roll throws 'Pin count exceeds pins on the lane'",
			"Rolling too late throws 'Cannot roll after game is over'",
			"Premature scoring throws 'Score cannot be taken until the end of the game'",
		],
		smoke: "const b = new api.Bowling(); for(let i=0;i<20;i++) b.roll(1); assert.equal(b.score(), 20);",
		fault: ["this.applyStrikeBonus(this.maxPins);", ""],
	},
	react: {
		goal: "Implement synchronous reactive spreadsheet cells with stable callback semantics in react.js.",
		steps: [
			"Export InputCell, ComputeCell and CallbackCell classes",
			"InputCell(value) exposes .value", "setValue(value) changes the input",
			"ComputeCell(inputCells, fn) computes .value immediately",
			"Call fn with the ordered array of cells, not raw numbers",
			"Compute cells can depend on other compute cells",
			"Propagate changes synchronously through all dependencies",
			"Reach a stable state including diamonds and multiple path lengths",
			"CallbackCell(fn) keeps a .values array, initially empty",
			"Append fn(computeCell) results in notification order",
			"ComputeCell.addCallback(cb) registers a callback without firing",
			"removeCallback(cb) detaches only that callback and is safe if repeated",
			"Support several callbacks per computation",
			"Notify at most once per input update after stabilization",
			"Do not notify when final value equals prior value",
		],
		smoke: "const a = new api.InputCell(2); const c = new api.ComputeCell([a], xs => xs[0].value + 1); a.setValue(5); assert.equal(c.value, 6);",
		fault: ["this.callbacks = this.callbacks.filter((c) => c !== cb);", ""],
	},
};

export function checkRevision(root: string) {
	const git = (...args: string[]) => execFileSync("git", ["-C", root, ...args], { encoding: "utf8" }).trim();
	if (git("rev-parse", "HEAD") !== revision || git("status", "--porcelain", "--", "javascript")) {
		throw new Error("Use a clean checkout of the pinned JavaScript tasks.");
	}
}

export function fixture(root: string, id: Id) {
	const folder = join(root, "javascript/exercises/practice", id);
	const { goal, steps, smoke, fault } = tasks[id];
	const filename = id + ".js";
	const original = readFileSync(join(folder, filename), "utf8");
	const spec = readFileSync(new URL("./checks/" + id + ".mjs", import.meta.url), "utf8");
	const test = `import assert from "node:assert/strict";
import test from "node:test";
import * as api from "./${filename}";
test("basic operation", () => { ${smoke} });`;
	return { id, goal, steps, filename, original, spec, test, control() {
		const reference = readFileSync(join(folder, ".meta/proof.ci.js"), "utf8");
		if (reference.split(fault[0]).length !== 2) throw new Error("Control target changed.");
		return { reference, damaged: reference.replace(fault[0], fault[1]) };
	} };
}
