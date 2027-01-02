/**
 * [WHO]: Exercises heuristic learning, scheduled approvals and tool-free Codex protocol fixtures offline
 * [FROM]: Node test and assert, experiment modules and real QuickJS children
 * [TO]: Local Node test runner
 * [HERE]: test/heuristic-learning.test.ts
 */

import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { approveCheck, approvedCheck, revokeCheck } from "../extensions/builtin/loop/cron/approved-check.js";
import { createCheckRunner } from "../extensions/builtin/loop/cron/check-runtime.js";
import { addCronTask, readCronTasks } from "../extensions/builtin/loop/cron/cron-tasks.js";
import { test } from "node:test";
import { probe, requestText } from "../scripts/heuristic-learning/codex-cli.js";
import { invalidInputs, publicCases } from "../scripts/heuristic-learning/feed-cases.js";
import { codex, type Measurement, parseSource } from "../scripts/heuristic-learning/generate.js";
import { acceptInput, decode, judge } from "../scripts/heuristic-learning/judge.js";
import { manualSource } from "../scripts/heuristic-learning/manual.js";
import { estimateUsageCost } from "../scripts/heuristic-learning/pricing.js";
import { containsSecret, digest, frozenId, redactText, runBatch, saveSource, Stop, versions } from "../scripts/heuristic-learning/runner.js";

const signal = new AbortController().signal;
const stops = (reason: string) => (error: unknown) => error instanceof Stop && error.message === reason;
const wrap = (source: unknown) => JSON.stringify({ source });

test("parseSource accepts only one bounded synchronous decide function", () => {
	assert.equal(parseSource(wrap(manualSource)), manualSource);
	for (const answer of ["null", "[]", "{}", wrap(42), wrap(" "), wrap("async function decide(snapshot) {}"),
		wrap("function decide(other) {}"), JSON.stringify({ source: manualSource, extra: true })]) {
		assert.throws(() => parseSource(answer), stops("invalid_source"));
	}
	assert.throws(() => parseSource("not JSON"), stops("invalid_json"));
	assert.throws(() => parseSource(wrap("猫".repeat(2731))), stops("source_limit"));
	assert.throws(() => parseSource(wrap("function decide(snapshot){const password='example'}")), stops("secret_detected"));
	for (const expr of ["Date.now()", "process.env", "Math.random()", "require('fs')", "'p04'", "'A'"]) {
		assert.throws(() => parseSource(wrap(`function decide(snapshot){return ${expr}}`)), stops("forbidden_source"));
	}
});

test("redaction covers embedded JSON, headers, labels and addresses", () => {
	const data = { headers: { custom: "private" }, email: "cat@example.com", name: "token", value: "sensitive" };
	assert.equal(containsSecret(JSON.stringify(data)), true);
	assert.deepEqual(JSON.parse(redactText(JSON.stringify(data))), {
		headers: { custom: "[redacted]" }, email: "[redacted-email]", name: "token", value: "[redacted]",
	});
	assert.equal(redactText('log {"secret":"example"}'), 'log {"secret":"[redacted]"}');
	assert.equal(containsSecret(manualSource), false);
});

test("bad inputs wake the agent and malformed decisions do not score", () => {
	for (const value of invalidInputs) assert.deepEqual(acceptInput(value), { kind: "invalid_input", wakeAgent: true });
	assert.equal(decode('{"wakeAgent":true,"other":false}'), "invalid_output");
	assert.equal(decode('{"wakeAgent":0}'), "invalid_output");
	assert.equal(decode("runtime_error"), "runtime_error");
});

test("judge uses independent labels and returns at most two public counterexamples", async () => {
	const correct = await judge(manualSource, signal);
	assert.equal(correct.passed, 12);
	assert.deepEqual(correct.feedback, []);
	const wrong = await judge("function decide(snapshot){return {wakeAgent:false}}", signal);
	assert.equal(wrong.passed, 6);
	assert.deepEqual(wrong.feedback, [
		{ case: "p02", expected: true, actual: false, kind: "wrong_answer" },
		{ case: "p04", expected: true, actual: false, kind: "wrong_answer" },
	]);
});

const inputs = publicCases.slice(0, 2).map((sample) => sample.input);
const run = (body: string) => runBatch(`function decide(snapshot){${body}}`, inputs.slice(0, 1), signal);

test("runBatch preserves input order and resets the QuickJS runtime for each item", async () => {
	assert.deepEqual((await runBatch(manualSource, inputs, signal)).map(decode), [false, true]);
	const source = "function decide(snapshot){return {wakeAgent:!!Object.count || !(Object.count=1)}}";
	assert.deepEqual((await runBatch(source, inputs, signal)).map(decode), [false, false]);
});

test("QuickJS interrupts loops and bounds output", async () => {
	assert.deepEqual(await run("for (;;) {}"), ["timeout"]);
	assert.deepEqual(await run("return {wakeAgent:'x'.repeat(1025)}"), ["output_limit"]);
	assert.deepEqual(await run("return {wakeAgent:false,toJSON(){delete this.toJSON;return this}}"), ["invalid_output"]);
	assert.deepEqual(await run("return {get wakeAgent(){return false}}"), ["invalid_output"]);
});

test("QuickJS exposes no host services, dynamic code, clock or randomness", async () => {
	const names = ["process", "require", "Bun", "fetch", "console", "Date", "performance", "Math.random", "eval", "Function"];
	const check = names.map((name) => `typeof ${name} === 'undefined'`).join(" && ");
	assert.deepEqual((await run(`return {wakeAgent:${check}}`)).map(decode), [true]);
	assert.deepEqual(await run("return process.env"), ["runtime_error"]);
});

test("aborting a running batch stops the child", async () => {
	const controller = new AbortController();
	const pending = runBatch(manualSource, inputs, controller.signal);
	controller.abort();
	await assert.rejects(pending, stops("cancelled"));
});

test("approved skips bind the exact agent, task, snapshot, run, source and versions", async t => {
	const dir = mkdtempSync(join(tmpdir(), "feed-approval-"));
	const check = approvedCheck(dir);
	t.after(() => { check.close(); rmSync(dir, { recursive: true, force: true }); });
	const id = await addCronTask("* * * * *", "check", true, true, dir);
	const [task] = await readCronTasks(dir);
	const folder = join(dir, "cron", "checks", id);
	const snapshot = join(folder, "snapshot.json");
	let now = task.createdAt + 30_000;
	t.mock.method(Date, "now", () => now);
	const publish = (value: unknown) => {
		writeFileSync(snapshot, JSON.stringify(value));
		const published = new Date(now - 1000);
		utimesSync(snapshot, published, published);
	};
	async function enroll(source: string, passed = 12) {
		const runId = frozenId(randomUUID(), source);
		const run = join(dir, ".catui-build", "heuristic-learning", runId);
		mkdirSync(run, { recursive: true });
		saveSource(run, "candidate", source);
		writeFileSync(join(run, "report.json"), JSON.stringify({
			runId, mode: "offline", reason: "passed", passed, total: 12, sourceDigest: digest(source), ...versions,
		}));
		return approveCheck(dir, dir, id, runId, async () => true);
	}
	assert.equal(await check(task, signal), true);
	await assert.rejects(enroll(manualSource, 9), /passing frozen run/);
	assert.ok(await enroll(manualSource));
	assert.equal(await check(task, signal), true);
	publish({ seen: [], items: [null] });
	assert.equal(await check(task, signal), true);
	publish(inputs[1]);
	assert.equal(await check(task, signal), true);
	publish(inputs[0]);
	assert.equal(await check(task, signal), false);
	assert.equal(await check({ ...task, lastFiredAt: now }, signal), true);
	now += 120_000;
	assert.equal(await check(task, signal), true);
	publish(inputs[0]);
	assert.equal(await check({ ...task, prompt: "different" }, signal), true);
	assert.equal(await check({ ...task, createdAt: task.createdAt - 1 }, signal), true);
	assert.equal(await check({ ...task, cron: "*/5 * * * *" }, signal), true);
	const other = join(dir, "other");
	cpSync(folder, join(other, "cron", "checks", id), { recursive: true, preserveTimestamps: true });
	const crossAgent = approvedCheck(other);
	try { assert.equal(await crossAgent(task, signal), true); } finally { crossAgent.close(); }
	const otherId = await addCronTask("* * * * *", "check", true, true, dir);
	cpSync(folder, join(dir, "cron", "checks", otherId), { recursive: true, preserveTimestamps: true });
	assert.equal(await check({ ...task, id: otherId }, signal), true);
	for (const file of ["approval.json", "candidate.js", "manifest.json"]) {
		const target = join(folder, file);
		const original = readFileSync(target, "utf8");
		writeFileSync(target, file === "candidate.js" ? original + " " : original.replace(versions.runner, "obsolete"));
		assert.equal(await check(task, signal), true);
		writeFileSync(target, original);
	}
	let validate!: () => Promise<boolean>;
	assert.equal(await check(task, signal, fn => { validate = fn; }), false);
	publish(inputs[1]);
	assert.equal(await validate(), false);
	publish(inputs[0]);
	await revokeCheck(dir, id);
	assert.equal(await check(task, signal), true);
	await enroll(manualSource);
	assert.equal(await validate(), false);
	// Simulate a candidate that passed the public suite but fails on a new input.
	for (const body of ["while(true){}", "throw 1", "return {wakeAgent:false,extra:1}", "return {wakeAgent:0}"]) {
		await enroll("function decide(snapshot){" + body + "}");
		assert.equal(await check(task, signal), true);
	}
});

test("a reused process isolates batches and recovers after cancelling a running input", async () => {
	const worker = createCheckRunner();
	const mutate = "function decide(snapshot){return {wakeAgent:!!Object.count || !(Object.count=1)}}";
	try {
		for (let round = 0; round < 2; round++) {
			assert.deepEqual((await worker.run(mutate, inputs, signal)).map(decode), [false, false]);
		}
		const controller = new AbortController();
		const pending = worker.run("function decide(snapshot){while(true){}}", inputs, controller.signal);
		await new Promise(resolve => setImmediate(resolve));
		controller.abort();
		await assert.rejects(pending, stops("cancelled"));
		assert.deepEqual((await worker.run(manualSource, inputs, signal)).map(decode), [false, true]);
	} finally {
		worker.close();
	}
});

test("pricing uses total input for the long window boundary and charges cached input once", () => {
	assert.equal(estimateUsageCost({ input: 272_000, cachedInput: 10, output: 3 }), (271_990 * 8 + 4 + 120) / 1e6);
	assert.equal(estimateUsageCost({ input: 272_001, cachedInput: 10, output: 3 }), (271_991 * 16 + 8 + 180) / 1e6);
});

test("network guard precedes CLI discovery and startup", async () => {
	const previous = process.env.CODEX_SANDBOX_NETWORK_DISABLED;
	try {
		process.env.CODEX_SANDBOX_NETWORK_DISABLED = "1";
		await assert.rejects(codex({ rounds: [] }, signal), stops("codex_network_disabled"));
	} finally {
		if (previous === undefined) delete process.env.CODEX_SANDBOX_NETWORK_DISABLED;
		else process.env.CODEX_SANDBOX_NETWORK_DISABLED = previous;
	}
});

type Packet = Record<string, unknown>;
const model = "gpt-6.3-astra";
const threadId = "test-thread";
const reply = (id: number, result: Packet) => ({ id, result });
const event = (method: string, params: Packet) => ({ method, params: { threadId, ...params } });
const usage = (inputTokens: number) => event("thread/tokenUsage/updated", {
	tokenUsage: { total: { inputTokens, cachedInputTokens: 2, outputTokens: 3 } },
});
function connection(...packets: Packet[]) {
	const sent: Packet[] = [];
	return {
		sent,
		send(message: Packet) { sent.push(message); },
		async receive() {
			const packet = packets.shift();
			assert.ok(packet, "Unexpected read after end of transcript");
			return packet;
		},
	};
}

test("account and model probes reject missing credentials and mismatched catalogs", async () => {
	await assert.rejects(probe(connection(reply(1, {}), reply(2, { account: null }))), stops("codex_not_signed_in"));
	const signedIn = reply(2, { account: { type: "chatgpt" } });
	await assert.rejects(probe(connection(reply(1, {}), signedIn, reply(3, { data: [] }))), stops("codex_model_unavailable"));
	await probe(connection(reply(1, {}), signedIn, reply(3, { data: [{ model }] })));
});

function transcript(...events: Packet[]) {
	return connection(
		reply(1, {}),
		reply(2, { config: { mcp_servers: { demo: {} } } }),
		reply(3, { thread: { id: threadId }, model, reasoningEffort: "medium" }),
		reply(4, { turn: { id: "one" } }),
		...events,
		event("turn/completed", { turn: { status: "completed" } }),
	);
}

const measurement = (): Measurement => ({ request: 0, usage: null, estimatedUsd: null });

test("one text turn uses the final cumulative event for its own thread", async () => {
	const answer = '{"wakeAgent":true}';
	const stream = transcript(
		usage(5), usage(10), event("thread/tokenUsage/updated", { threadId: "unrelated" }),
		event("item/completed", { item: { type: "agentMessage", text: answer } }),
		event("item/completed", { item: { type: "agentMessage", phase: "commentary", text: "ignored" } }),
	);
	const round = measurement();
	assert.equal(await requestText(stream, "temp", "prompt", round), answer);
	assert.deepEqual(round, { request: 1, usage: { input: 10, cachedInput: 2, output: 3 }, estimatedUsd: 184.8 / 1e6 });
	assert.deepEqual(stream.sent.map((m) => m.method), ["initialize", "initialized", "config/read", "thread/start", "turn/start"]);
	const thread = stream.sent[3].params as Packet;
	assert.equal(thread.approvalPolicy, "never");
	assert.equal(thread.sandbox, "read-only");
	assert.equal(thread.ephemeral, true);
	assert.deepEqual((thread.config as Packet).mcp_servers, { demo: { enabled: false } });
	assert.deepEqual(stream.sent[4].params, { threadId, model, effort: "medium", input: [{ type: "text", text: "prompt" }] });
});

test("missing or malformed cumulative usage stops the turn", async () => {
	for (const stream of [transcript(), transcript(usage(5), usage(1)), transcript(usage(3.5))]) {
		await assert.rejects(requestText(stream, "temp", "prompt", measurement()), stops("usage_missing"));
	}
});

test("a changed sandbox or model cannot silently enter the baseline", async () => {
	const stream = connection(
		reply(1, {}),
		reply(2, { config: {} }),
		reply(3, { thread: { id: threadId }, model, sandbox: { type: "workspaceWrite" } }),
	);
	await assert.rejects(requestText(stream, "temp", "prompt", measurement()), stops("codex_unavailable"));
	assert.equal(stream.sent.some((m) => m.method === "turn/start"), false);
	const rerouted = transcript(event("model/rerouted", { toModel: "other" }));
	await assert.rejects(requestText(rerouted, "temp", "prompt", measurement()), stops("codex_model_unavailable"));
});

test("tool requests and command items are rejected without a response or another turn", async () => {
	for (const packet of [
		{ id: 42, method: "item/tool/call" },
		event("item/started", { item: { type: "commandExecution" } }),
	]) {
		const stream = transcript(packet);
		await assert.rejects(requestText(stream, "temp", "prompt", measurement()), /Unexpected/);
		assert.equal(stream.sent.length, 5);
	}
});
