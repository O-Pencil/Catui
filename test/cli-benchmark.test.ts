/**
 * [WHO]: Tests startup sample validity, scripted production tool projection and mock local model access
 * [FROM]: Node test, startup benchmark and model evaluation scripts
 * [TO]: CLI regression suite
 * [HERE]: test/cli-benchmark.test.ts - no provider credentials, remote requests or user workspace
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { evaluate } from "../scripts/model-eval.js";
const require = createRequire(import.meta.url);
const { runChild, seed, summarize } = require("../scripts/startup-benchmark.cjs");

test("the actual CLI submits one prompt for stdin material and prints only the validated result", (t) => {
	const dir = mkdtempSync(join(tmpdir(), "catui-test-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const profile = seed(dir);
	writeFileSync(join(profile.cwd, "result.json"), JSON.stringify({ type: "string", const: "benchmark-ok" }));
	const child = spawnSync(process.execPath, [
		"--require", require.resolve("../scripts/benchmarks/startup-offline.cjs"),
		"--import", require.resolve("tsx"), require.resolve("../cli.ts"), "--model", "bench/offline", "--offline",
		"--no-session", "--permission", "read-only", "--stdin-context", "--output-schema", "result.json",
		"--mode", "json", "Return benchmark-ok",
	], { ...profile, encoding: "utf8", input: "  /clear\n", timeout: 30_000 });
	assert.equal(child.status, 0, child.stderr);
	const events = child.stdout.trim().split("\n").map((line) => JSON.parse(line));
	assert.equal(events.filter((e) => e.type === "agent_start").length, 1);
	assert.deepEqual(events.at(-1), { type: "structured_output", value: "benchmark-ok" });
});

test("startup samples use nearest-rank percentiles and reject partial, timed-out or failed children", async (t) => {
	assert.equal(summarize([]), null);
	assert.deepEqual(summarize([9, 8, 5, 1, 2]), { samples: 5, p50Ms: 5, p95Ms: 9 });
	const dir = mkdtempSync(join(tmpdir(), "catui-test-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const profile = seed(dir);
	assert.equal(profile.env.OPENAI_API_KEY, undefined);
	const run = (kind: string, code: string, timeout = 5000) =>
		runChild(kind, profile, ["-e", code, "--"], timeout);
	await assert.rejects(run("help", "console.log('--print'); process.exitCode = 7"), /exited with 7/);
	await assert.rejects(run("help", "console.log('hello')"), /incomplete/);
	await assert.rejects(run("help", "setInterval(() => {}, 1000)", 50), /exited with/);
	await assert.rejects(run("print", "console.log('benchmark-ok')"), /Missing offline_request_ready/);
	await assert.rejects(run("tui", "console.error('[profile] interactive_input_ready: 8ms')"), /Missing interactive_mcp_ready/);
});

test("scripted tasks really edit a file and ToolSearch reveals the requested schema on the next turn", async () => {
	const report = await evaluate(["--tools", "20"]);
	assert.equal(report.mode, "scripted");
	assert.equal(report.total, 12);
	assert.equal(report.failed, 0);
	const tracker = report.results.filter((r) => r.task === "tracker");
	for (const row of tracker) {
		assert.equal(row.verified, true);
		assert.equal(row.firstToolCorrect, true);
		assert.equal(row.usage, null);
		const deferred = row.loading === "deferred" || (row.loading === "auto" && row.model === "scripted/scripted-8k");
		const requests = row.requests as Array<{ tools: number }>;
		assert.equal(requests[0].tools, deferred ? 3 : 23);
		assert.equal(requests[1].tools, deferred ? 4 : 23);
		assert.equal(row.extraRounds, deferred ? 1 : 0);
	}
});

test("model checks are explicit, no-key loopback discovery cannot silently count missing models", async (t) => {
	let count = 0;
	t.mock.method(globalThis, "fetch", async (input, init) => {
		count++;
		assert.equal(input, "http://localhost:1234/v1/models");
		assert.equal(new Headers(init?.headers).has("authorization"), false);
		return Response.json({ data: [{ id: "first" }, { id: "second", context_length: 16384 }] });
	});
	await assert.rejects(evaluate(["--models", "provider/id"]), /Specify --check or --live/);
	await assert.rejects(evaluate(["--live"]), /requires an explicit/);
	await assert.rejects(evaluate(["--check", "--local-url", "https://example.com"]), /loopback/);
	assert.equal(count, 0);
	const args = ["--check", "--local-url", "http://localhost:1234"];
	const result = await evaluate(args);
	assert.equal(result.mode, "check");
	assert.equal(result.total, 0);
	assert.deepEqual(result.models.map((m) => m.id), ["first", "second"]);
	assert.equal(result.models[1].contextWindow, 16384);
	await assert.rejects(evaluate([...args, "--models", "missing"]), /unavailable/);
	assert.equal(count, 2);
});

test("live adapter exercises the OpenAI-compatible route and fails a fabricated completion", async (t) => {
	const endpoints: string[] = [];
	t.mock.method(globalThis, "fetch", async (input) => {
		const url = typeof input === "string" ? input : input.url ?? String(input);
		endpoints.push(url);
		if (url.endsWith("/models")) return Response.json({ data: [{ id: "test" }] });
		const data = { id: "fake", choices: [{ index: 0, delta: { role: "assistant", content: "Done." }, finish_reason: "stop" }] };
		return new Response(`data: ${JSON.stringify(data)}\n\ndata: [DONE]\n\n`, { headers: { "content-type": "text/event-stream" } });
	});
	const result = await evaluate(["--live", "--local-url", "http://127.0.0.1:1234", "--models", "test", "--tools", "0", "--loading", "eager"]);
	assert.equal(result.total, 1);
	assert.equal(result.failed, 1);
	assert.deepEqual(endpoints, ["http://127.0.0.1:1234/v1/models", "http://127.0.0.1:1234/v1/chat/completions"]);
	assert.equal(result.results[0].verified, false);
	assert.equal(result.results[0].completed, true);
});
