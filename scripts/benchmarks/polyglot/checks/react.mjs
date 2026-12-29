/**
 * [WHO]: Public propagation and callback histories across converging cell paths.
 * [FROM]: The exercise's input, compute and callback cells in the trial directory.
 * [TO]: Grub baseline and candidate checks.
 * [HERE]: scripts/benchmarks/polyglot/checks/react.mjs, copied as checks.mjs.
 */
import { CallbackCell, ComputeCell, InputCell } from "./react.js";

export function actual([initial, ...updates]) {
	try {
		const inputs = [new InputCell(initial), new InputCell(0)];
		const sum = new ComputeCell(inputs, ([a, b]) => a.value + b.value);
		const difference = new ComputeCell(inputs, ([a, b]) => a.value - b.value);
		// Both intermediate cells change, but only one output changes per update.
		const x = new ComputeCell([sum, difference], ([a, b]) => (a.value + b.value) / 2);
		const y = new ComputeCell([sum, difference], ([a, b]) => (a.value - b.value) / 2);
		const start = x.value;
		const xs = new CallbackCell(cell => cell.value);
		const ys = new CallbackCell(cell => cell.value);
		const positive = new CallbackCell(cell => cell.value > 0);
		x.addCallback(xs);
		x.addCallback(positive);
		y.addCallback(ys);
		for (const [index, [source, value]] of updates.entries()) {
			inputs[source].setValue(value);
			if (index === 0) x.removeCallback(positive);
		}
		return [start, x.value, xs.values, ys.values, positive.values];
	} catch (error) {
		return error.message;
	}
}

// Wrong columns notify both outputs on every assignment or ignore callback removal.
const n = "$n";
export const cases = [
	[[n, [0, 0], [1, n]], [n, 0, [0], [n], [false]], [n, 0, [0, 0], [0, n], [false]], [n, 0, [0], [n], [false]]],
	[[0, [0, n], [0, 0]], [0, 0, [n, 0], [], [true]], [0, 0, [n, 0], [0, 0], [true]], [0, 0, [n, 0], [], [true, false]]],
	[[n, [1, n], [0, -2]], [n, -2, [-2], [n], []], [n, -2, [n, -2], [n, n], [true]], [n, -2, [-2], [n], [false]]],
	[[0, [0, n], [0, n]], [0, n, [n], [], [true]], [0, n, [n, n], [0, 0], [true]], [0, n, [n], [], [true]]],
];
