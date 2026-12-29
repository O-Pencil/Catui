/**
 * [WHO]: Regression tests for local output condition inference and diagnostics
 * [FROM]: Direct user instructions and bounded output strings, no provider or workspace access
 * [TO]: Offline ordinary feedback tests
 * [HERE]: test/ordinary-output.test.ts alongside coding-verification-sdk.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { inferOutput } from "../extensions/builtin/grub/verification/conditions/output.js";

function requested(prompt: string) {
	const condition = inferOutput(prompt);
	assert.ok(condition, prompt);
	return condition;
}

test("array checks bind only a requested file and inspect counts, row types, keys, ordering and uniqueness", () => {
	const condition = requested("Write a JSON array of exactly 4 objects to result.json. Each object must have exactly these keys: team, points, wins. Sort by points descending. Use unique team values.");
	assert.equal(condition.target, "result.json");
	assert.match(condition.summary, /4 objects.*3 exact keys.*unique.*descending/);
	const rows = [102, 12, 12, 1].map((points, team) => ({ team, points, wins: 0 }));
	const grade = (items: unknown) => condition.check(JSON.stringify(items)) ?? "";
	assert.equal(grade(rows), "");
	assert.match(grade({ rows }), /JSON array/);
	assert.match(grade(rows.slice(1)), /Expected 4.*3/);
	assert.match(grade([null, ...rows.slice(1)]), /Record 1.*object/);
	assert.match(grade([{ ...rows[0], extra: 1 }, ...rows.slice(1)]), /keys/);
	assert.match(grade([{ team: 0, points: 102 }, ...rows.slice(1)]), /keys/);
	assert.match(grade(rows.toReversed()), /descending/);
	assert.match(grade([rows[1], ...rows.slice(1)]), /unique/);
});

test("string arrays preserve ISO order and unique values, including in Chinese requests", () => {
	for (const prompt of [
		"Write a JSON array of exactly 5 distinct strings to result.json. Sort ascending.",
		"\u8bf7\u8f93\u51fa\u5305\u542b5\u4e2a\u4e0d\u540c\u5b57\u7b26\u4e32\u7684 JSON \u6570\u7ec4\uff0c\u5199\u5165 result.json\u3002\u5347\u5e8f\u6392\u5217\u3002",
	]) {
		const condition = requested(prompt);
		assert.equal(condition.target, "result.json");
		const dates = ["2012-02-29", "2012-12-07", "2013-12-27", "2014-12-31", "2015-02-22"];
		assert.equal(condition.check(JSON.stringify(dates)), undefined);
		assert.match(condition.check(JSON.stringify(dates.toReversed()))!, /ascending/);
		assert.match(condition.check(JSON.stringify([dates[1], ...dates.slice(1)]))!, /unique/);
		assert.match(condition.check(JSON.stringify([0, ...dates.slice(1)]))!, /string/);
	}
});

test("required keys allow extra fields and never match inherited properties", () => {
	const reply = requested("Return a JSON object. Required keys: toString, __proto__.");
	assert.equal(reply.target, undefined);
	assert.match(reply.check("{}")!, /keys/);
	assert.equal(reply.check('{"extra":1,"__proto__":true,"toString":1}'), undefined);
	const rows = requested("\u8bf7\u8fd4\u56de\u4e00\u4e2a JSON \u6570\u7ec4\uff0c\u5305\u542b2\u4e2a\u5bf9\u8c61\u3002\u6bcf\u4e2a\u5bf9\u8c61\u5fc5\u987b\u4ec5\u5305\u542b\u4ee5\u4e0b\u5b57\u6bb5\uff1aid\u3001score\u3002\u6309 score \u964d\u5e8f\u3002id \u5fc5\u987b\u552f\u4e00\u3002");
	assert.equal(rows.check('[{"id":1,"score":11},{"id":2,"score":2}]'), undefined);
	assert.match(rows.check('[{"id":1,"score":11},{"id":1,"score":2}]')!, /unique/);
	assert.match(rows.check('[{"id":1,"score":2},{"id":2,"score":11}]')!, /descending/);
});

test("JSON Lines checks strip one final newline and avoid echoing field names or values", () => {
	const condition = requested("Save exactly 2 JSONL records as reports/data.jsonl. Each row must include fields: private_key.");
	assert.equal(condition.target, "reports/data.jsonl");
	const row = '{"private_key":"private text","extra":0}';
	assert.equal(condition.check(row + "\r\n" + row + "\n"), undefined);
	assert.match(condition.check(row + "\n\n" + row)!, /syntax/);
	assert.match(condition.check(row)!, /Expected 2/);
	for (const output of ["private", row + "\n{}"]) {
		const warning = condition.check(output);
		assert.ok(warning);
		assert.doesNotMatch(warning + condition.summary, /private/);
	}
});

test("bullet counts, whitespace word limits and Unicode character limits apply only to complete text", () => {
	const reply = requested("Give me exactly 2 bullet points in at most 4 words.");
	assert.equal(reply.check("- First item\n* Second item"), undefined);
	assert.match(reply.check("- First item")!, /2 bullets/);
	assert.match(reply.check("- First item\n- Second item here")!, /4 words/);
	const chinese = requested("\u8bf7\u5217\u51fa2\u6761\u8981\u70b9\uff0c\u6700\u591a7\u5b57\u3002");
	assert.equal(chinese.check("- a\n- b"), undefined);
	assert.match(chinese.check("- a\n- bc")!, /7 characters/);
	const short = requested("Respond in at most 1 character.");
	assert.equal(short.check("\u{1f469}"), undefined);
	assert.match(short.check("ab")!, /characters/);
});

test("declines examples, negations, contradictory conditions, unsupported paths and ambiguous requests", () => {
	for (const prompt of [
		"Explain how to return a JSON array.", "Don't write a JSON array.", "\u8bf7\u4e0d\u8981\u8f93\u51fa JSON \u6570\u7ec4\u3002",
		"Example:\nReturn a JSON array.", "Explain 'Return a JSON array. Sort ascending.'", "Return a JSON array? Explain.",
		"> Return a JSON array.", "~~~txt\nReturn a JSON array.\n~~~", "Output a JSON array?",
		"Write a JSON array to ../output.json.", "Write a JSON array to /tmp/unsafe.json.",
		"Return a JSON array. Return a JSON object.", "Write a JSON array to a.json. Save it as b.json.",
		"Return a JSON array of 2 strings. Each row must contain keys: n.", "Return a JSON array. Sort ascending. Sort descending.",
		"List about 3 bullet points.", "Write code that takes at most 3 words.", "Return a JSON array. " + "a".repeat(8192),
	]) assert.equal(inferOutput(prompt), undefined, prompt);
	assert.match(requested("Return a JSON array.").check("a".repeat(131073))!, /too large/);
	assert.match(requested("Answer in at most 80 words.").check("a".repeat(131073))!, /too large/);
});
