/**
 * [WHO]: Defines immutable synthetic feed snapshots, labels and input validation
 * [FROM]: Local runtime value guards
 * [TO]: Generation, scoring, comparison and offline checks
 * [HERE]: scripts/heuristic-learning/feed-cases.ts
 */

import { isDynamicRecord } from "./values.js";

type Item = Readonly<{ source: string; id: string; rev: number }>;
export type Snapshot = Readonly<{ seen: readonly Item[]; items: readonly Item[] }>;
export type FeedCase = Readonly<{ id: string; input: Snapshot; expected: boolean }>;

function validItem(value: unknown): value is Item {
	return (
		isDynamicRecord(value) &&
		Object.keys(value).length === 3 &&
		typeof value.source === "string" &&
		value.source.length > 0 &&
		typeof value.id === "string" &&
		value.id.length > 0 &&
		typeof value.rev === "number" &&
		Number.isSafeInteger(value.rev) &&
		value.rev >= 0
	);
}

export function validSnapshot(value: unknown): value is Snapshot {
	return (
		isDynamicRecord(value) &&
		Object.keys(value).length === 2 &&
		Array.isArray(value.seen) &&
		value.seen.every(validItem) &&
		Array.isArray(value.items) &&
		value.items.every(validItem)
	);
}

function item(source: string, id: string, rev: number): Item {
	return Object.freeze({ source, id, rev });
}

function sample(id: string, seen: Item[], items: Item[], expected: boolean): FeedCase {
	return Object.freeze({
		id,
		input: Object.freeze({ seen: Object.freeze(seen), items: Object.freeze(items) }),
		expected,
	});
}

const a = (rev: number) => item("A", "7", rev);
const b = (rev: number) => item("B", "7", rev);
const other = item("A", "8", 0);
export const publicCases = Object.freeze([
	sample("p01", [], [], false),
	sample("p02", [], [other], true),
	sample("p03", [a(2)], [a(2)], false),
	sample("p04", [a(2)], [b(1)], true),
	sample("p05", [a(2)], [a(3)], true),
	sample("p06", [a(2)], [a(1)], false),
	sample("p07", [a(2), b(3)], [], false),
	sample("p08", [a(4), a(1)], [a(2), a(4), a(2)], false),
	sample("p09", [a(2), b(3)], [b(3), a(3), a(1)], true),
	sample("p10", [a(4), other], [other], false),
	sample("p11", [a(1)], [item("a", "7", 1)], true),
	sample("p12", [item("A", "X", 0)], [item("A", "x", 0)], true),
]);

const n = (rev: number) => item("north", "oak", rev);
const s = (rev: number) => item("south", "oak", rev);
const ash = (rev: number) => item("north", "ash", rev);
const max = Number.MAX_SAFE_INTEGER;
export const reservedCases = Object.freeze([
	sample("h01", [], [], false),
	sample("h02", [n(5)], [s(0)], true),
	sample("h03", [ash(6), n(7)], [n(7), ash(6)], false),
	sample("h04", [], [s(9), s(9)], true),
	sample("h05", [s(0), s(9)], [s(1), s(8)], false),
	sample("h06", [n(0)], [n(1)], true),
	sample("h07", [s(8), ash(6)], [ash(2)], false),
	sample("h08", [n(8)], [n(5), ash(0)], true),
	sample("h09", [n(5), s(1)], [s(2)], true),
	sample("h10", [n(9), s(1)], [s(0), n(8)], false),
	sample("h11", [ash(0)], [ash(0), ash(0)], false),
	sample("h12", [ash(4), ash(2)], [ash(3), ash(5), ash(0)], true),
	sample("h13", [n(7), s(8)], [], false),
	sample("h14", [s(1)], [item("South", "oak", 0)], true),
	sample("h15", [n(1)], [item("north", "Oak", 0)], true),
	sample("h16", [s(9), s(0), s(9)], [s(8), s(9)], false),
	sample("h17", [n(max)], [n(max - 1)], false),
	sample("h18", [ash(max - 1)], [ash(max)], true),
	sample("h19", [item("a/b", "c", 9)], [item("a", "b/c", 1)], true),
	sample("h20", [item("a:b", "c", 9)], [item("a:b", "c", 7)], false),
	sample("h21", [item("x:y", "z", 3)], [item("x", "y:z", 3)], true),
	sample("h22", [item("订阅", "猫", 4)], [item("订阅", "猫", 4)], false),
	sample("h23", [item("订阅", "猫", 4)], [item("订阅", "猫 ", 2)], true),
	sample("h24", [item("__proto__", "toString", 0)], [item("__proto__", "toString", 0)], false),
	sample("h25", [], [item("constructor", "__proto__", 0)], true),
	sample("h26", [ash(3), ash(8), ash(4)], [ash(7)], false),
	sample("h27", [n(8), n(2), s(0)], [s(0), n(7), n(8)], false),
	sample("h28", [n(8), n(2), s(0)], [n(9), n(5), s(0)], true),
	sample("h29", [s(0)], [s(0)], false),
	sample("h30", [n(0), ash(6)], [ash(6), s(0), n(0)], true),
	sample("h31", [item("12", "3", 1)], [item("1", "23", 0)], true),
	sample("h32", [n(8), ash(9), s(2)], [ash(3), s(1), n(0)], false),
	sample("h33", [n(9), ash(1)], [ash(2), n(3)], true),
	sample("h34", [s(max)], [s(max), s(0)], false),
	sample("h35", [n(1), s(2), s(9)], [s(8), n(1), s(2)], false),
	sample("h36", [s(4), n(5), s(1)], [s(5), n(2), s(4)], true),
	sample("h37", [item(" east", "01", 2)], [item("east", "01", 2)], true),
	sample("h38", [n(7), n(7)], [n(6)], false),
	sample("h39", [s(7), n(8), ash(4)], [s(7), s(7)], false),
	sample("h40", [ash(5), n(6)], [ash(4), n(7), n(7)], true),
]);

export const invalidInputs = [
	null,
	{},
	{ seen: [], items: null },
	{ seen: [], items: [], extra: 1 },
	...[
		item("", "y", 0),
		item("x", "", 0),
		item("x", "y", -1),
		item("x", "y", 0.5),
		item("x", "y", max + 1),
		{ source: "x", id: 1, rev: 0 },
		{ source: 1, id: "y", rev: 0 },
		null,
	].flatMap((value) => [
		{ seen: [value], items: [] },
		{ seen: [], items: [value] },
	]),
];
