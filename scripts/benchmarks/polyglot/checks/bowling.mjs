/**
 * [WHO]: Public Bowling examples and rollsFor to expand their complete roll histories.
 * [FROM]: The exercise's Bowling class in the trial directory.
 * [TO]: Grub baseline and candidate checks, ordinary repair diagnostics.
 * [HERE]: scripts/benchmarks/polyglot/checks/bowling.mjs, copied as checks.mjs.
 */
import { Bowling } from "./bowling.js";

export function rollsFor([frames, seed, ...rolls]) {
	const opening = [];
	// Each base-eight digit splits seven pins between two legal opening rolls.
	for (let i = 0; i < frames; i++) {
		const first = seed % 8;
		opening.push(first, 7 - first);
		seed = Math.floor(seed / 8);
	}
	return opening.concat(rolls);
}

export function actual(input) {
	try {
		const game = new Bowling();
		for (const pins of rollsFor(input)) game.roll(pins);
		return game.score();
	} catch (error) {
		return error.message;
	}
}

const pins = "Pin count exceeds pins on the lane";
const negative = "Negative roll is invalid";
const incomplete = "Score cannot be taken until the end of the game";
const over = "Cannot roll after game is over";

// Wrong columns count only rolled pins or reset the rack before every fill ball.
export const cases = [
	[[10, "$n"], 70, 70, 70],
	[[0, 0, ...Array(12).fill(10)], 300, 120, 300],
	[[7, "$n", 10, 10, 4, 3], 97, 76, 97],
	[[8, "$n", 10, 3, 7, 5], 91, 81, 91],
	[[8, "$n", 8, 2, 10, 10, 4], 100, 90, 100],
	[[9, "$n", 10, 7, 3], 83, 83, 83],
	[[9, "$n", 10, 6, 7], pins, pins, 86],
	[[9, "$n", 10, 10, 11], pins, pins, pins],
	[[7, "$n", 4, 7], pins, pins, pins],
	[[5, "$n", -1], negative, negative, negative],
	[[9, "$n", 10, 10], incomplete, incomplete, incomplete],
	[[9, "$n", 4, 6], incomplete, incomplete, incomplete],
	[[9, "$n", 6, 4, 10, 1], over, over, over],
	[[9, "$n", 10, 10, 10, 1], over, over, over],
	[[10, "$n", 0], over, over, over],
];
