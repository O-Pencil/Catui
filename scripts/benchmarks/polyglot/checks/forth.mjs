/**
 * [WHO]: Public stack, dictionary and error examples for Forth.
 * [FROM]: The exercise's Forth class in the trial directory.
 * [TO]: Grub baseline and candidate checks.
 * [HERE]: scripts/benchmarks/polyglot/checks/forth.mjs, copied as checks.mjs.
 */
import { Forth } from "./forth.js";

export function actual(lines) {
	try {
		const machine = new Forth();
		for (const line of lines) machine.evaluate(line);
		return machine.stack;
	} catch (error) {
		return error.message;
	}
}

const unknown = "Unknown command";
const empty = "Stack empty";
const invalid = "Invalid definition";
const zero = "Division by zero";

// Wrong columns use late binding or case-sensitive lookup with lowercase built-ins.
export const cases = [
	[[": $id -14 4 + ;", "$id 2 / 3 * 4 - 17 5 /"], [-19, 3], [-19, 3], [-19, 3]],
	[[": $id 3 5 ;", "$id OvEr SWAP dUp dRoP"], [3, 3, 5], [3, 3, 5], unknown],
	[[": Mix-$id 8 ;", "mix-$id MIX-$id +"], [16], [16], unknown],
	[[": $id 4 ;", ": keep $id dup + ;", ": $id 9 ;", "keep $id"], [8, 9], [18, 9], [8, 9]],
	[[": $id 2 3 + ;", ": + * ;", "$id 3 4 +"], [5, 12], [6, 12], [5, 12]],
	[["$id"], unknown, unknown, unknown],
	[[": $id 1 ;", "$id over"], empty, empty, empty],
	[[": $id 6 ;", "$id 0 /"], zero, zero, zero],
	[[": 42 3 ;"], invalid, invalid, invalid],
	[["drop"], empty, empty, empty],
];
