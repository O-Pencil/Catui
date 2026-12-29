/**
 * [WHO]: Expected goal text after Grub argument parsing
 * [FROM]: Grub command parser
 * [TO]: Standalone verifier and Grub history replay
 * [HERE]: scripts/benchmarks/behavior/grub-options.mjs - reusable project spec
 */
import { parseGrubCommand } from "../../../extensions/builtin/grub/grub-parser.ts";

export const actual = input => parseGrubCommand(input).goal;

// A broken parser might strip all unknown flags or retain literal separators and quotes.
export const cases = [
	["run $id -- --save $id", "run $id --save $id", "run $id", "run $id -- --save $id"],
	["run $id --flag=on", "run $id --flag=on", "run $id", "run $id --flag=on"],
	["run '$id item'", "run $id item", "run '$id item'", "run '$id item'"],
	["run $id --max-iter 9", "run $id", "run $id", "run $id"],
];
