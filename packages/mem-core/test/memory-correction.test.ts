/**
 * [WHO]: User evidence, first-batch and cross-session corrections, scoped writes and obsolete version regression checks
 * [FROM]: NanoMemEngine with isolated test stores and deterministic structured responses
 * [TO]: NanoMem package and host regression suites
 * [HERE]: packages/mem-core/test/memory-correction.test.ts
 */
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { NanoMemEngine } from "../src/engine.js";
import { isCurrentSemantic } from "../src/memory-correction.js";
import type { ExtractedItem } from "../src/types.js";

const project = "fixtures/app";
const rule = (value: string, name = "Package manager") => ({
	type: "preference" as const, name, summary: "Use " + value, detail: "Use " + value + " for dependencies",
});
const old = rule("npm");
const next = rule("pnpm");
const retract = { type: "retract" as const, name: old.name, summary: "npm" };
const trigger = { files: [{ path: "package.json" }], errors: ["EACCES"], symbols: [] };

async function fixture(t: TestContext) {
	const memoryDir = await mkdtemp(join(tmpdir(), "catui-correction-"));
	t.after(() => rm(memoryDir, { recursive: true, force: true }));
	return (agentId?: string, archive = false) => new NanoMemEngine({
		memoryDir: archive ? join(memoryDir, "_archive") : memoryDir,
		defaultScope: agentId ? { agentId } : undefined,
	});
}

async function extract(engine: NanoMemEngine, items: ExtractedItem[], input = "User: Switch from npm to pnpm.") {
	engine.setLlmFn(async () => JSON.stringify(items));
	await engine.extractAndStore(input, project, trigger);
}

test("a user correction survives restart, search and replay of prior extraction", async t => {
	const restart = await fixture(t);
	const engine = restart();
	const legacy = await engine.remember(old, project);
	await extract(engine, [old, retract, next]);
	await extract(engine, [old], "User: Show me the existing configuration.");
	const read = restart();
	const { semantic } = await read.exportAllV2();
	const active = semantic.filter(isCurrentSemantic);
	assert.deepEqual(active.map(row => row.summary), [next.summary]);
	assert.equal(active[0]!.triggers, undefined, "user preferences must not inherit incidental tool events");
	const superseded = semantic.find(row => row.summary === old.summary)!;
	assert.equal(superseded.supersededById, active[0]!.id);
	assert.deepEqual(active[0]!.supersedesIds, [superseded.id]);
	assert.equal(superseded.validTo, active[0]!.validFrom);
	assert.equal(await read.getEntryById(legacy!.id), null);
	assert.deepEqual((await read.searchAllEntries("Package manager")).map(row => row.summary), [next.summary]);
	assert.deepEqual((await read.searchEntries("Package manager")).map(row => row.summary), [next.summary]);
	const injection = await read.getMemoryInjection(project, ["dependencies"], undefined, { readOnly: true });
	assert.match(injection, /Use pnpm/);
	assert.doesNotMatch(injection, /Use npm/);
});

test("explicit same-name decisions stay local to the project and owner, dropping obsolete triggers", async t => {
	const restart = await fixture(t);
	const engine = restart("a");
	const first = { ...old, type: "decision" as const };
	const replacement = { ...next, type: "decision" as const, name: "package MANAGER" };
	await engine.remember(first, project, trigger);
	assert.deepEqual((await engine.exportAllV2()).semantic[0]!.triggers, trigger);
	await engine.remember(first, "fixtures/other");
	await restart("b").remember(first, project);
	const receipt = await engine.remember(replacement, project);
	assert.equal(receipt?.summary, next.summary);
	const active = (await restart("a").exportAllV2()).semantic.filter(isCurrentSemantic);
	assert.deepEqual(active.map(row => [row.scope?.agentId, row.scope?.project, row.summary]), [
		["a", "fixtures/other", old.summary], ["b", project, old.summary], ["a", project, next.summary],
	]);
	assert.equal(active.at(-1)?.triggers, undefined);
	const legacy = (await engine.exportAll()).knowledge;
	assert.equal(legacy.filter(row => row.summary === old.summary).length, 2);
	assert.equal(legacy.find(row => row.id === receipt?.id)?.summary, next.summary);
});

test("standalone retraction retires archived mirrors and cannot auto-revive", async t => {
	const restart = await fixture(t);
	const archive = restart(undefined, true);
	await archive.remember(old, project);
	const engine = restart();
	await extract(engine, [retract], "User: Stop using npm.");
	await extract(engine, [old], "User: What did we use before?");
	const archived = await engine.exportArchive();
	assert.equal(archived.preferences.length, 0);
	assert.ok(archived.semantic[0]?.validTo);
	assert.deepEqual(await restart().autoReviveRelevantArchive("npm", undefined, { legacyThreshold: 0, v2Threshold: 0 }), []);
	assert.equal((await restart().restoreArchivedEntry(archived.semantic[0].id)).ok, false);
	assert.doesNotMatch(await restart().getMemoryInjection(project, ["npm"]), /Use npm/);
});

test("generic names, temporary exceptions and ambiguous retractions do not replace unrelated rules", async t => {
	const restart = await fixture(t);
	const engine = restart();
	await engine.remember(rule("npm", "Preference"), project);
	await engine.remember(rule("short answers", "Preference"), project);
	await engine.remember(old, project);
	await extract(engine, [{ type: "retract", summary: old.summary }]);
	await extract(engine, [retract, { ...next, stability: "situational" }], "User: Use pnpm once.");
	const active = (await engine.exportAllV2()).semantic.filter(isCurrentSemantic);
	assert.equal(active.filter(row => row.summary === old.summary).length, 2);
	assert.equal(active.filter(row => row.summary === "Use short answers").length, 1);
});

test("short old values cannot retract superstrings, even with the same subject", async t => {
	const restart = await fixture(t);
	const engine = restart();
	await engine.remember(next, project);
	await extract(engine, [retract]);
	assert.equal((await engine.exportAllV2()).semantic.filter(isCurrentSemantic)[0]?.summary, next.summary);
});

test("assistant-only transcripts and one-off exceptions cannot authorize a lasting replacement", async t => {
	const restart = await fixture(t);
	const engine = restart();
	await engine.remember(old, project);
	await extract(engine, [retract, next], "Assistant: Switch from npm to pnpm.");
	await extract(engine, [retract, next], "User: Use pnpm just this once.\nAssistant: I will switch from npm to pnpm.");
	assert.deepEqual((await restart().exportAllV2()).semantic.filter(isCurrentSemantic).map(row => row.summary), [old.summary]);
});

test("a model proposal must match the latest user's withdrawal and its old value", async t => {
	const restart = await fixture(t);
	const engine = restart();
	await engine.remember(old, project);
	for (const message of [
		"Which package manager do we use?",
		"Should we switch from npm to pnpm?",
		"Explain how to switch from npm to pnpm.",
		"Do not switch from npm to pnpm.",
		"Stop using pnpm.",
		"这次先不用 npm，改用 pnpm。",
		"是否要把 npm 换成 pnpm？",
		"Please check the lockfile.",
	]) {
		await extract(engine, [retract, next],
			"User: Switch from npm to pnpm.\nUser: " + message + "\nAssistant: Switch from npm to pnpm.");
	}
	assert.deepEqual((await restart().exportAllV2()).semantic.map(row => row.summary), [old.summary]);
	assert.deepEqual((await restart().exportAll()).preferences.map(row => row.summary), [old.summary]);
});

test("a withdrawal does not authorize a replacement proposed only by the assistant", async t => {
	const restart = await fixture(t);
	const engine = restart();
	await engine.remember(old, project);
	await extract(engine, [retract, next], "User: 以后不要再用 npm。\nAssistant: I suggest pnpm.");
	assert.deepEqual((await restart().exportAllV2()).semantic.filter(isCurrentSemantic), []);
	assert.deepEqual((await restart().exportAll()).preferences, []);
});

test("a correction in the first extraction retires the earlier rule regardless of item order", async t => {
	for (const [index, input] of [
		"User: Use npm.\nUser: Switch from npm to pnpm.",
		"User: Use npm.\nUser: 以后把npm换成pnpm。",
		"User: Use npm.\nUser: Use pnpm instead of npm.",
	].entries()) {
		const restart = await fixture(t);
		const batch = index ? [next, retract, old] : [old, retract, next];
		await extract(restart(), batch, input);
		await extract(restart(), batch, input);
		await extract(restart(), [old], "User: Check the lockfile.");
		const { semantic } = await restart().exportAllV2();
		const active = semantic.filter(isCurrentSemantic);
		assert.deepEqual(active.map(row => row.summary), [next.summary]);
		const previous = semantic.filter(row => row.summary === old.summary);
		assert.equal(previous.length, 1);
		assert.equal(previous[0]?.supersededById, active[0]!.id);
		assert.deepEqual(active[0]!.supersedesIds, [previous[0]!.id]);
		assert.deepEqual((await restart().exportAll()).preferences.map(row => row.summary), [next.summary]);
	}
});

test("a Chinese withdrawal without a replacement survives repeat extraction", async t => {
	const restart = await fixture(t);
	const preference = { type: "preference" as const, name: "包管理器", summary: "使用npm" };
	const withdrawal = { ...retract, name: preference.name };
	await extract(restart(), [preference, withdrawal], "User: 使用npm\nUser: 以后不再使用npm。");
	await extract(restart(), [preference], "User: 查看之前的设置。");
	assert.deepEqual((await restart().exportAllV2()).semantic.filter(isCurrentSemantic), []);
	assert.deepEqual((await restart().exportAll()).preferences, []);
});
