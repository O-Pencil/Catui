/**
 * [WHO]: Offline acceptance tests for CLI help, two-pass flag handling, stdin, failures and schemas
 * [FROM]: Node test, cli/args, cli/session-start, modes/print-mode
 * [TO]: CLI regression suite
 * [HERE]: test/cli-automation.test.ts - actual argument parsing and print logic with in-memory turns
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { parseArgs } from "../cli/args.js";
import { applyPipedInput, prepareInitialMessage } from "../cli/session-start.js";
import { runPrintMode, type PrintModeOptions } from "../modes/print-mode.js";

interface Turn {
	progress?: number;
	text?: string;
	error?: boolean;
	denials?: number;
}

async function run(options: PrintModeOptions, turns: Turn[]) {
	const prompts: string[] = [];
	const stdout: string[] = [];
	const stderr: string[] = [];
	const state: { messages: unknown[]; lastResult?: unknown } = { messages: [] };
	let emit: (event: unknown) => void = () => {};
	const session = {
		state, bindExtensions: async () => {}, subscribe: (listener: typeof emit) => { emit = listener; },
		sessionManager: { getHeader: () => ({ type: "session" }) },
		prompt: async (text: string) => {
			const turn = turns[prompts.length]!;
			if (turn.progress !== undefined) emit({ type: "tool_execution_update", toolName: "mcp_slow", toolCallId: "id",
				partialResult: { details: { mcpProgress: { progress: turn.progress } } } });
			prompts.push(text);
			const stopReason = turn.error ? "error" : "stop";
			state.lastResult = { permissionDenialCount: turn.denials ?? 0, stopReason };
			if (turn.text !== undefined) {
				state.messages.push({ role: "assistant", stopReason, content: [{ type: "text", text: turn.text }] });
			}
		},
	};
	const { log, error } = console;
	try {
		console.log = (text) => stdout.push(text);
		console.error = (text) => stderr.push(text);
		const result = await runPrintMode(session as never, options);
		return { ...result, stdout, stderr, prompts };
	} finally {
		console.log = log;
		console.error = error;
	}
}

test("MCP transcript progress stays on stderr, leaving final stdout usable", async () => {
	const result = await run({ mode: "text", messages: ["task"], printTranscript: true }, [{ text: "done", progress: 2 }]);
	assert.deepEqual(result.stdout, ["done"]);
	assert.deepEqual(JSON.parse(result.stderr[0]!), {
		type: "tool_progress", toolUseId: "id", name: "mcp_slow", progress: { progress: 2 },
	});
});

test("CLI help fast path lists execution profiles, print, models, MCP, resume and evolve", () => {
	const output = execFileSync(process.execPath, ["--import", "tsx", "./cli.ts", "--help"], { encoding: "utf8" });
	for (const option of ["--permission", "--tool-loading", "--stdin-context", "--output-schema", "--print", "--model", "--resume", "--no-mcp", "evolve"]) {
		assert.ok(output.includes(option), option);
	}
	assert.doesNotMatch(output, /no file modifications possible/);
});

test("new profile options are parsed strictly on the first and second pass", () => {
	for (const flags of [undefined, new Map()]) {
		const parsed = parseArgs(["--permission", "read-only", "--tool-loading=deferred", "go"], flags);
		assert.equal(parsed.permission, "read-only");
		assert.equal(parsed.toolLoading, "deferred");
		assert.deepEqual(parsed.messages, ["go"]);
		for (const args of [["--permission"], ["--permission=invalid"], ["--tool-loading", "invalid"], ["--output-schema"], ["--stdin-context", "--mode", "rpc"]]) {
			assert.throws(() => parseArgs(args, flags));
		}
	}
});

test("built-in flags preserve aliases, resource order and extension fallback on a missing value", () => {
	const flags = new Map(["offline", "model", "extension", "max-tool-concurrency"].map(name => [name, { type: "boolean" as const }]));
	const args = ["-ne", "-e", "one", "--extension", "two", "--offline", "--model", "a", "--model", "b",
		"constructor", "__proto__", "@input"];
	for (const pass of [undefined, flags]) {
		const parsed = parseArgs(args, pass);
		assert.equal(parsed.noExtensions, true);
		assert.equal(parsed.offline, true);
		assert.equal(parsed.model, "b");
		assert.deepEqual(parsed.extensions, ["one", "two"]);
		assert.deepEqual(parsed.messages, ["constructor", "__proto__"]);
		assert.deepEqual(parsed.fileArgs, ["input"]);
		assert.equal(parsed.unknownFlags.size, 0);
	}
	for (const key of ["model", "extension", "max-tool-concurrency"]) {
		assert.deepEqual([...parseArgs(["--" + key], flags).unknownFlags], [[key, true]]);
	}
});

test("stdin material stays attached to its instruction in one prompt and preserves whitespace", async () => {
	const input = "  /clear\n---\n\"quoted\"\n";
	const parsed = parseArgs(["-p", "--stdin-context", "Review the data"]);
	applyPipedInput(parsed, input);
	const initial = await prepareInitialMessage(parsed, true);
	const result = await run({ mode: "text", ...initial, messages: parsed.messages }, [{ text: "ok" }]);
	assert.equal(result.prompts.length, 1);
	assert.ok(result.prompts[0].startsWith("Review the data"));
	assert.equal(JSON.parse(result.prompts[0].split("\n").at(-1)!), input);
	const old = parseArgs(["-p", "Review"]);
	applyPipedInput(old, " data\n");
	assert.deepEqual(old.messages, ["data", "Review"]);
	assert.throws(() => applyPipedInput(parseArgs(["--stdin-context"]), "data"), /instruction/);
	assert.throws(() => applyPipedInput(parsed, undefined), /piped data/);
});

test("print failures are sticky across all prompts, including initial attachments", async () => {
	for (const mode of ["text", "json"] as const) {
		const options = { mode, initialMessage: "first", messages: ["second"], failOnToolDenial: true, failOnAgentError: true };
		for (const turn of [{ denials: 1 }, { error: true }]) {
			assert.equal((await run(options, [turn, {}])).exitCode, 1);
			assert.equal((await run(options, [{}, turn])).exitCode, 1);
		}
		assert.equal((await run(options, [{}, {}])).exitCode, 0);
	}
});

test("only one final schema-conformant JSON value is emitted, or an explicit failure", async (t) => {
	const dir = mkdtempSync(join(tmpdir(), "catui-print-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const file = join(dir, "schema.json");
	const schema = { type: "object", properties: { ok: { type: "boolean" } }, required: ["ok"], additionalProperties: false };
	const args = parseArgs(["--output-schema", file, "start", "finish"]);
	assert.equal(args.print, true);
	const options: PrintModeOptions = { mode: "text", messages: args.messages, outputSchema: args.outputSchema };
	const ok = { text: '{"ok": true}' };
	for (const invalid of ["{", '{"type":"broken"}', '{"$ref":"https://example.invalid/schema"}', '{"$async":true,"type":"object"}']) {
		writeFileSync(file, invalid);
		await assert.rejects(run(options, []), /Invalid --output-schema/);
	}
	writeFileSync(file, JSON.stringify(schema));
	const result = await run(options, [{ text: "notes" }, ok]);
	assert.deepEqual(result.stdout, ['{"ok":true}']);
	assert.equal(result.prompts[0], "start");
	assert.match(result.prompts[1], /JSON Schema/);
	assert.deepEqual(args.messages, ["start", "finish"]);
	for (const invalid of [{}, { text: '{"ok":"true"}' }, { text: "{}" }, { text: "not JSON" }, { ...ok, error: true }]) {
		const failure = await run(options, [ok, invalid]);
		assert.equal(failure.exitCode, 1);
		assert.deepEqual(failure.stdout, []);
		assert.match(failure.stderr[0], /validation failed/);
	}
	const events = await run({ ...options, mode: "json" }, [{}, ok]);
	assert.deepEqual(events.stdout.map((line) => JSON.parse(line)), [{ type: "session" }, { type: "structured_output", value: { ok: true } }]);
	const failure = await run({ ...options, mode: "json" }, [{}, { text: "false" }]);
	assert.equal(JSON.parse(failure.stdout.at(-1)!).type, "structured_output_error");
	assert.equal(failure.exitCode, 1);
});
