/**
 * [WHO]: Verifies automatic format, edit and counterexample feedback and one-shot /verify behavior in ordinary SDK sessions.
 * [FROM]: Grub extension, isolated SDK resources, scripted assistant and foreground Bash.
 * [TO]: Offline integration tests for verification without autonomous task dispatch.
 * [HERE]: test/coding-verification-sdk.test.ts alongside the Grub task SDK tests.
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { AssistantMessageEventStream } from "@catui/ai/events";
import { AuthStorage } from "../core/platform/config/auth-storage.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { createAgentSession } from "../core/runtime/sdk.js";
import { SessionManager } from "../core/session/session-manager.js";
import { writeTool } from "../core/tools/write.js";
import { PublicFailure } from "../extensions/builtin/grub/verification/conditions/counterexample.js";
import { CodingVerification } from "../extensions/builtin/grub/verification/coding.js";
import { bashTool } from "../core/tools/bash.js";
import grubExtension from "../extensions/builtin/grub/index.js";

async function codingSession(t: TestContext) {
	const root = mkdtempSync(join(tmpdir(), "coding-verification-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const cwd = join(root, "project");
	const agentDir = join(root, "agent");
	mkdirSync(cwd);
	mkdirSync(agentDir);
	writeFileSync(join(cwd, "limit.mjs"), "export const version = 1;");
	writeFileSync(join(cwd, "checks.mjs"), `
import * as api from "./limit.mjs";
export const cases = [
  [["$n", "$n"], true, false, true],
  [[0, "$n"], false, false, true],
];
export const actual = ([n, threshold]) => api.full?.(n, threshold) ?? null;`);
	writeFileSync(join(cwd, "version.test.mjs"), `
import assert from "node:assert/strict";
import test from "node:test";
import { version } from "./limit.mjs";
test("version stays unchanged", () => assert.equal(version, 1));`);

	const settingsManager = SettingsManager.inMemory({
		locale: "en", compaction: { enabled: false }, retry: { enabled: false },
	});
	const resourceLoader = new DefaultResourceLoader({
		cwd, agentDir, settingsManager, noExtensions: true, extensionFactories: [grubExtension],
		noSkills: true, noPromptTemplates: true, noThemes: true, agentsFilesOverride: () => ({ agentsFiles: [] }),
		systemPrompt: "Implement the requested change.",
	});
	await resourceLoader.reload();
	const authStorage = AuthStorage.inMemory();
	authStorage.setRuntimeApiKey("offline", "offline");
	// Let Bash launch independent node --test processes from this test worker.
	const testContext = process.env.NODE_TEST_CONTEXT;
	delete process.env.NODE_TEST_CONTEXT;
	t.after(() => { if (testContext !== undefined) process.env.NODE_TEST_CONTEXT = testContext; });
	const { session } = await createAgentSession({
		cwd, agentDir, agentCtx: { id: "test", path: agentDir }, settingsManager, resourceLoader, authStorage,
		sessionManager: SessionManager.inMemory(cwd), silent: true, enableMCP: false,
		model: {
			id: "fixture", name: "Fixture", api: "coding-test", provider: "offline", baseUrl: "https://fixture.invalid",
			input: ["text"], reasoning: false, contextWindow: 128000, maxTokens: 1024,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
		},
		tools: [bashTool, writeTool], allowedTools: ["bash", "write"], maxTurnsPerPrompt: 6, maxModelErrorRecoveryAttempts: 0,
	});
	t.after(() => session.dispose());
	await session.bindExtensions({});
	return { cwd, session };
}

for (const check of ["candidate", "unrelated", "refactor"] as const) {
	test(`/verify with a passing ${check} check stays in one ordinary request`, { timeout: 20000 }, async t => {
		const { cwd, session } = await codingSession(t);
		const refactor = check === "refactor";
		if (refactor) writeFileSync(join(cwd, "limit.mjs"), "export const full = (n,t) => t <= n;");
		const commands: string[] = [];
		let calls = 0;
		session.agent.streamFn = (model, context) => {
			calls++;
			if (calls === 1) {
				const prompt = context.systemPrompt ?? "";
				const baseline = prompt.match(/node --test --test-reporter=tap (\.catui-harness\/[a-f0-9]{8})\/baseline-(feature|refactor)\.mjs/);
				assert.ok(baseline, prompt);
				if (refactor) {
					assert.match(prompt, /original outputs/);
					writeFileSync(join(cwd, baseline[1], "spec.mjs"), `
import { full } from "../../limit.mjs";
export const inputs = [["$n", "$n"], [0, "$n"]];
export const actual = ([n,t]) => full(n,t);`);
				}
				const candidate = baseline[0].replace("baseline-", "candidate-");
				assert.ok(prompt.includes(candidate), prompt);
				commands.push(
					baseline[0],
					`printf '\\nexport const full = (n, threshold) => n >= threshold;\\n' ${refactor ? ">" : ">>"} limit.mjs`,
					check === "unrelated" ? "node --test --test-reporter=tap version.test.mjs" : candidate,
				);
			}
			const command = commands.shift();
			const reason = command ? "toolUse" : "stop";
			const stream = new AssistantMessageEventStream();
			const id = String(calls);
			queueMicrotask(() => stream.push({ type: "done", reason, message: {
				role: "assistant", api: model.api, provider: model.provider, model: model.id,
				content: [command ? { type: "toolCall", name: "bash", id, arguments: { command } }
					: { type: "text", text: "Implemented full(). All checks passed." }],
				stopReason: reason, timestamp: Date.now(),
				usage: { ...model.cost, totalTokens: 0, cost: { ...model.cost, total: 0 } },
			} }));
			return stream;
		};

		assert.ok(await session.tryExecuteExtensionCommand(refactor ? "/verify --refactor" : "/verify --feature --spec checks.mjs"));
		assert.equal(calls, 0);
		await session.prompt(refactor ? "Simplify full()." : "Add full(n, threshold) to check whether n has reached the threshold.");
		const results = session.messages.filter(message => message.role === "toolResult");
		assert.deepEqual(results.map(result => result.isError), [false, false, false], JSON.stringify(results));
		assert.match(readFileSync(join(cwd, "limit.mjs"), "utf8"), /export const full/);

		const beforeStatus = session.messages.length;
		assert.ok(await session.tryExecuteExtensionCommand("/verify status"));
		const status = session.messages.slice(beforeStatus).find(message => message.role === "custom");
		assert.ok(status?.display && typeof status.content === "string");
		assert.equal(status.customType, "grub");
		assert.match(status.content, check === "unrelated" ? /\bUnverified\b/ : /\bVerified\b/);
		if (refactor) assert.match(status.content, /1250 observations matched/);
		assert.equal(calls, 4, "Three Bash calls and one final reply");
		assert.equal(session.messages.filter(message => message.role === "user").length, 1);
		assert.equal(existsSync(join(cwd, ".grub")), false);
	});
}

test("a normal edit gets one transient reminder, real foreground feedback and no task", async t => {
	const { cwd, session } = await codingSession(t);
	let calls = 0;
	const seen: number[] = [];
	session.agent.streamFn = (model, context) => {
		calls++;
		seen.push(JSON.stringify(context.messages).split("Run a relevant foreground test").length - 1);
		assert.doesNotMatch(context.systemPrompt ?? "", /baseline-.*\.mjs/);
		const actions = [
			{ name: "write", arguments: { path: "limit.mjs", content: "export const version = 1; // updated" } },
			{ name: "bash", arguments: { command: "node --test version.test.mjs" } },
		];
		const action = actions[calls - 1];
		const reason = action ? "toolUse" : "stop";
		const stream = new AssistantMessageEventStream();
		queueMicrotask(() => stream.push({ type: "done", reason, message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: [action ? { type: "toolCall", id: String(calls), ...action } : { type: "text", text: "Done" }],
			stopReason: reason, timestamp: Date.now(),
			usage: { ...model.cost, totalTokens: 0, cost: { ...model.cost, total: 0 } },
		} }));
		return stream;
	};
	await session.prompt("Update the version comment and test it.");
	assert.deepEqual(seen, [0, 1, 0]);
	assert.doesNotMatch(JSON.stringify(session.messages), /Run a relevant foreground test/);
	const status = async () => {
		await session.tryExecuteExtensionCommand("/verify status");
		const message = session.messages.at(-1);
		assert.ok(message?.role === "custom" && typeof message.content === "string");
		return message.content;
	};
	assert.match(await status(), /Test passed.*node --test/);
	writeFileSync(join(cwd, "limit.mjs"), "export const version = 2;");
	assert.match(await status(), /Unverified/);
	assert.equal(calls, 3);
	for (const dir of [".grub", ".catui-harness"]) assert.equal(existsSync(join(cwd, dir)), false);
});

for (const mode of ["failure", "success", "off"] as const) {
	test(`ordinary public counterexample feedback with a real Bash result (${mode})`, async t => {
		const { cwd, session } = await codingSession(t);
		writeFileSync(join(cwd, "public.test.mjs"), `
import test from "node:test";
test("public example", () => {
  console.log('CATUI_COUNTEREXAMPLE ' + JSON.stringify({ input: [2], expected: 3, actual: 4 }));
  ${mode === "success" ? "" : 'throw new Error("public mismatch");'}
});`);
		if (mode === "off") assert.ok(await session.tryExecuteExtensionCommand("/verify off"));
		const commands = ["node --test --test-reporter=tap public.test.mjs", "node --test version.test.mjs"];
		const hints: string[][] = [];
		session.agent.streamFn = (model, context) => {
			hints.push(context.messages.flatMap(message => message.role !== "toolResult" ? [] :
				message.content.flatMap(part => part.type === "text" && part.text.includes("Public counterexample: ") ? [part.text] : [])));
			const command = commands.shift();
			const reason = command ? "toolUse" : "stop";
			const stream = new AssistantMessageEventStream();
			queueMicrotask(() => stream.push({ type: "done", reason, message: {
				role: "assistant", api: model.api, provider: model.provider, model: model.id,
				content: [command ? { type: "toolCall", id: String(hints.length), name: "bash", arguments: { command } }
					: { type: "text", text: "Checked." }],
				stopReason: reason, timestamp: Date.now(),
				usage: { ...model.cost, totalTokens: 0, cost: { ...model.cost, total: 0 } },
			} }));
			return stream;
		};
		await session.prompt("Check the implementation.");
		const results = session.messages.filter(message => message.role === "toolResult");
		assert.deepEqual(results.map(result => result.isError), [mode !== "success", false]);
		assert.match(JSON.stringify(results[0].content), /CATUI_COUNTEREXAMPLE/);
		assert.deepEqual(hints.map(entries => entries.length), [0, Number(mode === "failure"), 0]);
		if (mode === "failure") assert.ok(hints[1][0].includes('Public counterexample: {"input":[2],"expected":3,"actual":4}'));
		assert.ok(await session.tryExecuteExtensionCommand("/verify status"));
		const status = session.messages.at(-1);
		assert.ok(status?.role === "custom" && typeof status.content === "string");
		assert.match(status.content, mode === "off" ? /feedback off/ : mode === "failure" ? /unresolved/ : /Test passed/);
		assert.doesNotMatch(status.content, /CATUI_COUNTEREXAMPLE/);
		assert.doesNotMatch(JSON.stringify(session.messages), /Public counterexample: /);
	});
}

test("ordinary receipts require a matching foreground command and reset at request boundaries", t => {
	const dir = mkdtempSync(join(tmpdir(), "verification-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const coding = new CodingVerification(dir);
	const begin = () => {
		coding.acceptInput("code", "interactive");
		coding.begin("code");
	};
	const edit = () => coding.finish({ type: "tool_execution_end", toolCallId: "edit", toolName: "edit", isError: false, result: {} });
	const check = (effective?: string) => {
		const event = { toolName: "bash", toolCallId: "test", isError: false };
		coding.start({ type: "tool_execution_start", ...event, args: { command: "npm test" } });
		if (effective) coding.observe({ type: "tool_result", ...event, input: { command: effective }, content: [], details: {} });
		coding.finish({ type: "tool_execution_end", ...event, result: { details: { exitCode: 0 } } });
	};
	for (const effective of [undefined, "echo passed", "npm test"]) {
		begin();
		edit();
		check(effective);
		assert.equal(!!coding.end()?.warning, effective !== "npm test");
	}
	begin();
	check("npm test");
	edit();
	assert.equal(coding.end()?.warning, true);
	begin();
	assert.equal(coding.end(), undefined);
	coding.command("off", true);
	begin();
	edit();
	assert.equal(coding.takeReminder(), false);
	assert.equal(coding.end(), undefined);
	assert.equal(existsSync(join(dir, ".catui-harness")), false);
});

test("an armed request stays isolated from extension prompts and never survives cancellation or session reset", t => {
	const dir = mkdtempSync(join(tmpdir(), "verification-"));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const coding = new CodingVerification(dir);
	assert.match(coding.command("--manual --feature", true).message, /\/verify/);
	assert.ok(coding.command("--spec missing.mjs", true).warning);
	assert.ok(coding.command("--feature", false).warning);
	assert.match(coding.command("--refactor", true).message, /Armed/);
	coding.acceptInput("foreign", "extension");
	assert.equal(coding.begin("foreign"), undefined);
	assert.equal(coding.end(), undefined);
	coding.acceptInput("change", "rpc");
	assert.match(coding.begin("change")!, /baseline-refactor\.mjs/);
	coding.abort();
	assert.match(coding.command("status", true).message, /interrupted/);
	assert.equal(coding.end(), undefined);
	coding.command("--checks", true);
	coding.reset();
	coding.acceptInput("new", "interactive");
	assert.equal(coding.begin("new"), undefined);
	assert.equal(coding.end(), undefined);
});

test("an ordinary JSON Lines write can be corrected through transient feedback with no extra dispatch", async t => {
	const { cwd, session } = await codingSession(t);
	const contexts: string[] = [];
	session.agent.streamFn = (model, context) => {
		const messages = JSON.stringify(context.messages);
		contexts.push(messages);
		const correction = messages.includes("Line 2 did not parse");
		const content = contexts.length === 1 ? '{"n":1}\n{"n":}' : correction ? '{"n":1}\n{"n":2}\n' : undefined;
		const reason = content ? "toolUse" : "stop";
		const stream = new AssistantMessageEventStream();
		queueMicrotask(() => stream.push({ type: "done", reason, message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: content ? [{ type: "toolCall", id: String(contexts.length), name: "write",
				arguments: { path: correction ? "./rows.jsonl" : "rows.jsonl", content } }] : [{ type: "text", text: "Done" }],
			stopReason: reason, timestamp: Date.now(),
			usage: { ...model.cost, totalTokens: 0, cost: { ...model.cost, total: 0 } },
		} }));
		return stream;
	};
	await session.prompt("Export the two records to rows.jsonl.");
	assert.deepEqual(contexts.map(s => s.includes("Line 2 did not parse")), [false, true, false]);
	assert.doesNotMatch(contexts.join(""), /foreground test/);
	assert.doesNotMatch(JSON.stringify(session.messages), /Line 2 did not parse/);
	assert.equal(session.messages.filter(m => m.role === "user").length, 1);
	assert.equal(readFileSync(join(cwd, "rows.jsonl"), "utf8"), '{"n":1}\n{"n":2}\n');
	await session.tryExecuteExtensionCommand("/verify status");
	assert.doesNotMatch(JSON.stringify(session.messages.at(-1)), /did not parse|Unverified/);
	assert.equal(contexts.length, 3);
});

test("bare JSON requests use only the final response, without changing the first prompt or queuing a retry", async t => {
	const { session } = await codingSession(t);
	let calls = 0;
	session.agent.streamFn = (model, context) => {
		calls++;
		assert.doesNotMatch(context.systemPrompt ?? "", /requested JSON|foreground test/);
		const stream = new AssistantMessageEventStream();
		queueMicrotask(() => stream.push({ type: "done", reason: "stop", message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: [{ type: "text", text: "Here is the data. {}" }], stopReason: "stop", timestamp: Date.now(),
			usage: { ...model.cost, totalTokens: 0, cost: { ...model.cost, total: 0 } },
		} }));
		return stream;
	};
	await session.prompt("Summarize the data. Return only JSON.");
	assert.equal(calls, 1);
	await session.tryExecuteExtensionCommand("/verify status");
	assert.match(JSON.stringify(session.messages.at(-1)), /requested JSON reply did not parse/);
	assert.equal(calls, 1);
});

test("direct reply checks stay silent for ambiguous, interrupted, valid and opted-out requests", () => {
	const coding = new CodingVerification(process.cwd());
	const begin = (prompt: string) => {
		coding.acceptInput(prompt, "interactive");
		assert.equal(coding.begin(prompt), undefined);
	};
	const directive = "\u53ea\u8f93\u51fa JSON";
	for (const prompt of ['Explain "Return only JSON."', "Return JSON and explain it.", "Output only JSON?",
		directive + "\uff1f", "For example:\nReturn only JSON.", "Ordinary question"]) {
		begin(prompt);
		assert.equal(coding.end(() => assert.fail("Unexpected check")), undefined);
	}
	begin("Please reply with JSON only.");
	assert.equal(coding.end(() => '{"x":true}'), undefined);
	begin(directive);
	assert.ok(coding.end(() => "bad")?.warning);
	begin(directive);
	coding.acceptInput("Instead explain the result.", "interactive");
	assert.equal(coding.end(() => "bad"), undefined);
	begin(directive);
	coding.abort();
	assert.equal(coding.end(() => "bad"), undefined);
	coding.command("off", true);
	begin(directive);
	assert.equal(coding.end(() => "bad"), undefined);
});

test("whole writes use their effective path and never echo parser input or certify partial edits", () => {
	const coding = new CodingVerification(process.cwd());
	const begin = () => {
		coding.acceptInput("Update the file.", "rpc");
		coding.begin("Update the file.");
	};
	const write = (file_path: string, content: string, isError = false, toolName: "write" | "edit" = "write") => {
		const toolCallId = "change";
		coding.observe({ type: "tool_result", toolName, toolCallId, input: { file_path, content }, isError,
			content: [], details: undefined });
		coding.finish({ type: "tool_execution_end", toolName, toolCallId, result: {}, isError });
		return coding.takeReminder();
	};
	for (const file of ["memo.txt", "readme.md", "data.csv", "report.json"]) {
		begin();
		assert.equal(write(file, "{}"), false);
		assert.equal(coding.end(), undefined);
	}
	for (const file of ["CMakeLists.txt", "requirements.txt", "tsconfig.json", "package.json", "main.ts"]) {
		begin();
		assert.match(String(write(file, "{}")), /boundary case/);
		assert.ok(coding.end()?.warning);
	}
	begin();
	assert.equal(write("memo.md", "~~~\ntext", true), false);
	assert.equal(write("memo.md", "~~~~\n~~~\n~~~~\n"), false);
	assert.match(String(write("memo.md", "# Intro\n~~~js\ntext")), /line 2/);
	assert.equal(write("memo.md", "", false, "edit"), false);
	assert.equal(coding.end(), undefined);
	begin();
	const hint = String(write("private.json", "private content"));
	assert.match(hint, /strict JSON/);
	assert.doesNotMatch(hint, /private/);
	assert.equal(write("more.json", "bad"), false);
	assert.equal(write("more.json", "{}"), false);
	assert.ok(coding.end()?.warning);
	begin();
	assert.equal(write("data.json", "x".repeat(131073)), false);
	assert.equal(coding.end(), undefined);
});

test("public discrepancies require the exact failed foreground call and use only visible text", () => {
	const event = { toolName: "bash", toolCallId: "one", isError: true };
	const args = { command: "node --test case.mjs" };
	const marker = (input: unknown) => "# CATUI_COUNTEREXAMPLE " + JSON.stringify({ input, expected: false, actual: null });
	const visible = (text: string) => ({ ...event, content: [{ type: "text" as const, text }] });
	const begin = (input: Record<string, unknown> = args, command = args.command) => {
		const failure = new PublicFailure();
		failure.start({ ...event, args: { command } });
		failure.observe({ ...event, input });
		return failure;
	};
	const failure = begin();
	const result = visible(["untrusted prefix", marker([42, 1]), marker(2), marker(3), "untrusted suffix"].join("\r\n"));
	const text = failure.take(result);
	assert.ok(text?.endsWith('Public counterexample: {"input":2,"expected":false,"actual":null}'));
	assert.doesNotMatch(text!, /untrusted (prefix|suffix)/);
	assert.equal(failure.take(result), undefined);
	failure.start({ ...event, args });
	failure.observe({ ...event, input: args });
	assert.equal(failure.take(result), undefined);
	assert.equal(begin().take({ ...result, toolCallId: "other" }), undefined);
	assert.equal(begin().take({ ...result, isError: false }), undefined);
	assert.equal(begin().take(visible("[redacted]")), undefined);
	assert.equal(begin({ command: "npm test" }).take(result), undefined);
	assert.equal(begin({ ...args, run_in_background: true }).take(result), undefined);
	for (const command of ["node --test .grub/abc/baseline.mjs", "npm test && echo ok", "pytest --help"]) {
		assert.equal(begin({ command }, command).take(result), undefined);
	}
	const stale = begin();
	stale.start({ toolName: "edit", toolCallId: "two", args: {} });
	assert.equal(stale.take(result), undefined);
	for (const line of [
		"Public counterexample: input=0 expected=0 actual=-1",
		"Candidate failed on a held-out input.",
		"Candidate failed 4 public examples. Public counterexample: input=1 expected=2 actual=[3…",
		'CATUI_COUNTEREXAMPLE {"actual":1,"expected":1,"input":2}',
		'CATUI_COUNTEREXAMPLE {"actual":1,"expected":0,"input":2,"other":"log"}',
		'CATUI_COUNTEREXAMPLE {"actual":1,"expected":0}',
		'CATUI_COUNTEREXAMPLE {"actual":1,"expected":0,"input":1e999}',
		marker({ password: "sensitive" }), marker("two\nlines"), marker("x".repeat(512)),
		" ".repeat(50_000) + marker(1),
	]) assert.equal(begin().take(visible(line)), undefined);
});

test("new instructions, opt-out or interruption suppress pending public failure data", t => {
	const cwd = mkdtempSync(join(tmpdir(), "redirect-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const coding = new CodingVerification(cwd);
	const event = { toolName: "bash" as const, toolCallId: "check", isError: true };
	const content = [{ type: "text" as const, text: 'CATUI_COUNTEREXAMPLE {"input":1,"expected":2,"actual":3}' }];
	const input = { command: "npm test" };
	for (const mode of ["skip", "redirect", "abort"]) {
		const prompt = mode === "skip" ? "Skip tests." : "Run tests.";
		coding.acceptInput(prompt, "rpc");
		coding.begin(prompt);
		coding.start({ ...event, type: "tool_execution_start", args: input });
		coding.observe({ ...event, type: "tool_result", content, input, details: undefined });
		if (mode === "redirect") coding.acceptInput("Change the task.", "rpc");
		if (mode === "abort") coding.abort();
		assert.equal(coding.takeReminder({ ...event, content }), false);
		coding.end();
	}
});

test("a green unrelated check does not clear an earlier failure and only one recovery hint is sent", t => {
	const cwd = mkdtempSync(join(tmpdir(), "checks-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const coding = new CodingVerification(cwd);
	const begin = () => {
		coding.acceptInput("Test the feature.", "rpc");
		coding.begin("Test the feature.");
	};
	const check = (command: string, isError = false) => {
		const event = { toolName: "bash", toolCallId: "test", isError };
		coding.start({ type: "tool_execution_start", ...event, args: { command } });
		coding.observe({ type: "tool_result", ...event, input: { command }, content: [], details: {} });
		coding.finish({ type: "tool_execution_end", ...event, result: { details: { exitCode: isError ? 1 : 0 } } });
		return coding.takeReminder();
	};
	for (const recover of [false, true]) {
		begin();
		assert.equal(check("npm test A", true), false);
		assert.equal(check("pwd"), false);
		assert.match(String(check("npm test B")), /same check/);
		assert.equal(check("npm test C"), false);
		if (recover) assert.equal(check("npm test A"), false);
		assert.match(coding.end()!.message, recover ? /Test passed/ : /unresolved/);
	}
	begin();
	check("npm test");
	coding.observe({ type: "tool_result", toolName: "edit", toolCallId: "edit", input: { path: "doc.md" },
		isError: false, content: [], details: undefined });
	coding.finish({ type: "tool_execution_end", toolName: "edit", toolCallId: "edit", isError: false, result: {} });
	assert.match(String(coding.takeReminder()), /Files changed/);
	assert.equal(coding.end()?.warning, true);
});

test("a requested output count corrects a valid JSON write without changing the first request", async t => {
	const { cwd, session } = await codingSession(t);
	const observed: boolean[] = [];
	const prompt = "Write a JSON array of exactly 2 objects to result.json.";
	const warning = "Expected 2 records. Found 1.";
	session.agent.streamFn = (model, context) => {
		const messages = JSON.stringify(context.messages);
		if (!observed.length) {
			assert.equal(context.messages.length, 1);
			assert.ok(messages.includes(prompt));
			assert.doesNotMatch(context.systemPrompt ?? "", /foreground test|2 records|2 objects|result\.json|\.catui-harness/);
		}
		assert.doesNotMatch(messages, /foreground test/);
		const correction = messages.includes(warning);
		const content = !observed.length ? '[{"id":1}]' : correction ? '[{"id":1},{"id":2}]' : undefined;
		observed.push(correction);
		const reason = content ? "toolUse" : "stop";
		const stream = new AssistantMessageEventStream();
		queueMicrotask(() => stream.push({ type: "done", reason, message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: content ? [{ type: "toolCall", id: String(observed.length), name: "write",
				arguments: { path: correction ? "./result.json" : "result.json", content } }] : [{ type: "text", text: "Saved." }],
			stopReason: reason, timestamp: Date.now(),
			usage: { ...model.cost, totalTokens: 0, cost: { ...model.cost, total: 0 } },
		} }));
		return stream;
	};
	await session.prompt(prompt);
	assert.deepEqual(JSON.parse(readFileSync(join(cwd, "result.json"), "utf8")), [{ id: 1 }, { id: 2 }]);
	assert.ok(await session.tryExecuteExtensionCommand("/verify status"));
	const status = session.messages.at(-1);
	assert.ok(status?.role === "custom" && typeof status.content === "string");
	assert.match(status.content, /Detected .*JSON array.*2 objects/);
	assert.doesNotMatch(status.content, /Unverified|Test passed/);
	assert.ok(!JSON.stringify(session.messages).includes(warning));
	assert.equal(session.messages.filter(m => m.role === "user").length, 1);
	assert.deepEqual(observed, [false, true, false]);
});

function ordinaryChecks(t: TestContext) {
	const cwd = mkdtempSync(join(tmpdir(), "requested-checks-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const coding = new CodingVerification(cwd);
	const begin = (prompt: string) => {
		coding.acceptInput(prompt, "interactive");
		assert.equal(coding.begin(prompt), undefined);
	};
	let serial = 0;
	const pass = (command: string) => {
		const event = { toolName: "bash", toolCallId: String(++serial), isError: false };
		coding.start({ type: "tool_execution_start", ...event, args: { command } });
		coding.observe({ type: "tool_result", ...event, input: { command }, content: [], details: {} });
		coding.finish({ type: "tool_execution_end", ...event, result: { details: { exitCode: 0 } } });
		return coding.takeReminder();
	};
	const edit = (path: string) => {
		const event = { toolName: "edit", toolCallId: String(++serial), isError: false };
		coding.observe({ type: "tool_result", ...event, input: { path }, content: [], details: undefined });
		coding.finish({ type: "tool_execution_end", ...event, result: {} });
		return coding.takeReminder();
	};
	return { cwd, coding, begin, pass, edit };
}

test("the requested foreground command needs an exact pass on the final revision", t => {
	const { coding, begin, pass, edit } = ordinaryChecks(t);
	const prompt = "Fix this. Run `npm test A`.";
	begin(prompt);
	const hint = String(pass("npm test B"));
	assert.match(hint, /exact foreground checks/);
	assert.doesNotMatch(hint, /npm test/);
	assert.equal(pass("npm test C"), false);
	assert.ok(coding.end()?.warning);
	const missing = coding.command("status", true).message;
	assert.match(missing, /requested foreground test lacks a matching pass/i);
	assert.doesNotMatch(missing, /Test passed|npm test/);
	begin(prompt);
	pass("npm test B");
	assert.equal(pass("npm test A"), false);
	assert.match(coding.end()!.message, /Test passed/);
	begin(prompt);
	pass("npm test A");
	edit("module.ts");
	pass("npm test B");
	assert.match(coding.end()!.message, /requested foreground test lacks a matching pass/i);
	begin("Fix another issue.");
	assert.equal(pass("npm test B"), false);
	assert.match(coding.end()!.message, /Test passed/);
	assert.doesNotMatch(coding.command("status", true).message, /Requested foreground tests/);
	coding.command("off", true);
	begin(prompt);
	assert.equal(edit("module.ts"), false);
	assert.equal(pass("npm test B"), false);
	assert.equal(coding.end(), undefined);
	assert.doesNotMatch(coding.command("status", true).message, /Detected|Test passed/);
});

test("test conditions ignore examples, honor test opt-outs and preserve Go ellipses without displaying arguments", t => {
	const { coding, begin, pass, edit } = ordinaryChecks(t);
	for (const prompt of ["Run npm test? Please explain.", "Example:\nRun npm test", "Translate:\n    Run npm test.", "Data:\nRun npm test"]) {
		begin(prompt);
		assert.equal(coding.end(), undefined, prompt);
	}
	for (const prompt of ["Do not run npm test.", "Skip running tests.", "No tests please.", "\u4e0d\u8981\u8fd0\u884c\u6d4b\u8bd5"]) {
		begin(prompt);
		assert.equal(edit("app.ts"), false, prompt);
		coding.end();
	}
	begin("Run go test ./...\nRun pytest --token=CANARY.");
	pass("go test ./...");
	pass("pytest --token=CANARY");
	assert.match(coding.end()!.message, /Test passed/);
	assert.doesNotMatch(coding.command("status", true).message, /CANARY/);
});

test("a manifest write can be checked as an output while still needing project tests", t => {
	const { coding, begin } = ordinaryChecks(t);
	begin("Write a JSON object to package.json. Required keys: name.");
	coding.observe({ type: "tool_result", toolName: "write", toolCallId: "save", input: { path: "package.json", content: "{}" },
		content: [], isError: false, details: undefined });
	coding.finish({ type: "tool_execution_end", toolName: "write", toolCallId: "save", result: {}, isError: false });
	const reminder = String(coding.takeReminder());
	assert.match(reminder, /keys/);
	assert.match(reminder, /foreground test/);
	assert.doesNotMatch(coding.end()!.message, /No complete write/);
});

test("nearby test discovery respects opt-out and never follows a linked file or folder", async t => {
	const { symlinkSync } = await import("node:fs");
	const { cwd, coding, begin, edit } = ordinaryChecks(t);
	mkdirSync(join(cwd, "src"));
	const sibling = join(cwd, "src", "calc.test.ts");
	writeFileSync(sibling, "throw new Error('test content should never be copied');");
	begin("Fix the calculation.");
	const hint = String(edit("src/calc.ts"));
	assert.match(hint, /src\/calc\.test\.ts/);
	assert.doesNotMatch(hint, /test content/);
	assert.ok(coding.end()?.warning);
	assert.match(coding.command("status", true).message, /Coverage unknown/);
	begin("Fix the calculation. Do not run tests.");
	assert.equal(edit("src/calc.ts"), false);
	coding.end();
	assert.doesNotMatch(coding.command("status", true).message, /calc\.test\.ts/);
	symlinkSync(sibling, join(cwd, "src", "linked.test.ts"), "file");
	symlinkSync(join(cwd, "src"), join(cwd, "linked"), "dir");
	for (const source of ["src/linked.ts", "linked/calc.ts"]) {
		begin("Fix the calculation.");
		const fallback = String(edit(source));
		assert.match(fallback, /boundary case/);
		assert.doesNotMatch(fallback, /\.test\.ts/);
		coding.end();
		assert.doesNotMatch(coding.command("status", true).message, /Suggested test/);
	}
});
