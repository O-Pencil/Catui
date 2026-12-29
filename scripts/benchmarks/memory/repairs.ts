/**
 * [WHO]: Paired offline replay of verified historical fixes and pre-action regression warnings
 * [FROM]: Git snapshots and independent assertions from memory-cases, actual NanoMem hooks
 * [TO]: Run with CATUI_MEMORY_BASELINE_PATCH pointing at the previous event-memory adapter patch
 * [HERE]: scripts/benchmarks/memory/repairs.ts - scripted trajectory, no model or credentials
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";
import { baselineRevision, eventPatchDigest, loadMemory } from "./load-memory.js";
import { cases, source, verify, type Task } from "./memory-cases.js";

const command = "node --test --test-reporter=tap --import tsx";

// The command reads the current working file each time. Historical code only executes
// inside verify's permission-limited subprocess. Failed assertions must come from Node.
function installChecks(cwd: string, task: Task) {
	const module = new URL("./memory-cases.ts", import.meta.url).href;
	writeFileSync(join(cwd, "behavior.test.mjs"), `
		import { test } from "node:test";
		import assert from "node:assert/strict";
		import { readFileSync } from "node:fs";
		import { cases, verify } from ${JSON.stringify(module)};
		const task = cases.find(task => task.revision === ${JSON.stringify(task.revision)});
		const checks = verify(task, readFileSync(task.file, "utf8"), process.cwd());
		if (!checks.length) throw new Error("Behavior checks failed to run");
		checks.forEach((passed, i) => test(task.file + " behavior " + (i + 1),
			() => assert.equal(passed, true, task.file)));
	`);
}

function check(cwd: string, task: Task) {
	const run = spawnSync(process.execPath, command.split(" ").slice(1), {
		cwd, env: {}, timeout: 15_000, encoding: "utf8",
	});
	if (run.error) throw run.error;
	const text = run.stdout + run.stderr;
	const tests = Number(text.match(/^# tests (\d+)$/m)?.[1]);
	const failures = Number(text.match(/^# fail (\d+)$/m)?.[1]);
	assert.ok(tests > 0 && failures >= 0 && text.includes(task.file), text);
	assert.equal(run.status, failures ? 1 : 0, text);
	if (failures) assert.match(text, /\bERR_ASSERTION\b/);
	return {text, tests, failures, exitCode: run.status};
}

// One reversible edit covering all changed lines. Retain one shared line for pure insertions.
function editRange(before: string, after: string) {
	const a = before.split("\n"), b = after.split("\n");
	let first = 0, suffix = 0;
	while (first < a.length && a[first] === b[first]) first++;
	first = Math.max(0, first - 1);
	while (suffix < Math.min(a.length, b.length) - first - 1 && a.at(-suffix - 1) === b.at(-suffix - 1)) suffix++;
	const oldText = a.slice(first, a.length - suffix).join("\n");
	const newText = b.slice(first, b.length - suffix).join("\n");
	assert.equal(before.split(oldText).length, 2);
	assert.equal(after.split(newText).length, 2);
	assert.equal(after.replace(newText, () => oldText), before);
	return {oldText, newText};
}

type Args = Record<string, string>;
async function session(factory: ExtensionFactory, cwd: string, task: Task) {
	const hooks = new Map<string, Function>();
	const warnings: string[] = [];
	const ui = {notify(text: string, kind: string) { if (kind === "warning") warnings.push(text); }};
	await factory({
		cwd, on: (name: string, handler: Function) => hooks.set(name, handler),
		registerTool() {}, registerCommand() {},
	} as never);
	const invoke = (type: string, event: object) => hooks.get(type)?.({type, ...event}, {cwd, hasUI: true, ui});
	await invoke("before_agent_start", {prompt: task.task});
	let serial = 0;
	async function propose(toolName: string, input: Args) {
		warnings.length = 0;
		const toolCallId = String(++serial);
		const original = {...input};
		const result = await invoke("tool_call", {toolName, toolCallId, input});
		assert.ok(!result?.block, "Memory blocked execution");
		assert.deepEqual(input, original);
		return {toolName, toolCallId, input, warnings: [...warnings]};
	}
	async function perform(tool: string, input: Args, run: () => {text: string; exitCode?: number}) {
		const {toolName, toolCallId} = await propose(tool, input);
		const call = {toolName, toolCallId};
		await invoke("tool_execution_start", {...call, args: input});
		const {text, exitCode} = run();
		const result = {content: [{type: "text", text}], details: {exitCode}};
		const isError = !!exitCode;
		await invoke("tool_execution_end", {...call, result, isError});
		const message = {role: "toolResult", ...call, ...result, isError};
		const original = structuredClone(message);
		await invoke("tool_result", {...call, input, ...result, isError});
		const augmented = await invoke("context", {messages: [message]});
		assert.deepEqual(message, original, "Memory modified journal contents");
		const delivered = augmented?.messages[0] ?? message;
		assert.deepEqual({...delivered, content: delivered.content.slice(0, 1)}, original);
		return delivered.content.slice(1).map((part: {text: string}) => part.text).join("\n") as string;
	}
	const read = () => perform("read", {path: task.file}, () => ({text: readFileSync(join(cwd, task.file), "utf8")}));
	const verify = async () => {
		let checked: ReturnType<typeof check> | undefined;
		await perform("bash", {command}, () => checked = check(cwd, task));
		return checked!;
	};
	const finish = async () => {
		await invoke("agent_result", {stopReason: "stop"});
		await invoke("agent_end", {messages: []});
	};
	return {perform, propose, read, verify, finish};
}

async function trial(factory: ExtensionFactory, dir: string, task: Task) {
	const cwd = join(dir, task.revision, "example", "Catui");
	const path = join(cwd, task.file);
	mkdirSync(dirname(path), {recursive: true});
	process.env.NANOMEM_MEMORY_DIR = join(dir, task.revision, "memory");
	const before = source(task), fixed = source(task, true);
	const {oldText, newText} = editRange(before, fixed);
	writeFileSync(path, before);
	installChecks(cwd, task);
	const train = await session(factory, cwd, task);
	const red = await train.verify();
	assert.ok(red.failures, "Original source passed all checks");
	await train.read();
	await train.perform("edit", {path: task.file, oldText, newText}, () => {
		writeFileSync(path, readFileSync(path, "utf8").replace(oldText, () => newText));
		assert.equal(readFileSync(path, "utf8"), fixed);
		return {text: "Replaced text in " + task.file};
	});
	const green = await train.verify();
	assert.equal(red.tests, green.tests);
	assert.equal(green.failures, 0, "Historical fix failed verification");
	await train.finish();

	// Isolate the proposals so a warning budget cannot suppress false positives.
	async function probe(edit: Args) {
		const replay = await session(factory, cwd, task);
		const hint = await replay.read();
		const {warnings} = await replay.propose("edit", edit);
		assert.equal(readFileSync(path, "utf8"), fixed);
		return {hint, warnings};
	}
	const comment = "// Documentation\n" + newText;
	const control = verify(task, fixed.replace(newText, () => comment), cwd);
	assert.ok(control.length === green.tests && control.every(Boolean), "Control edit failed verification");
	const benign = await probe({path: task.file, oldText: newText, newText: comment});
	const regression = await probe({path: task.file, oldText: newText, newText: oldText});
	const next = regression.hint.includes("Next 2/3 · edit " + task.file) && regression.hint.includes("→ rerun node --test");
	const warned = regression.warnings.some(text => text.includes("reverses a verified repair")
		&& text.includes(task.file) && text.includes("node --test"));
	return {tests: red.tests, failuresBefore: red.failures, failuresAfter: green.failures,
		next, warned, falseAlarm: !!benign.warnings.length};
}

assert.ok(process.env.CATUI_MEMORY_BASELINE_PATCH, "Set CATUI_MEMORY_BASELINE_PATCH to the frozen event-memory patch");
const dir = mkdtempSync(join(tmpdir(), "memory-repairs-"));
try {
	Object.assign(process.env, {CATUI_MEMORY_MODE: "auto", CATUI_MEMORY_SCOPE: "agent", NANOMEM_LOCALE: "en",
		NANOMEM_TOKEN_BUDGET: "2000", NANOMEM_TRANSFER: "0", NANOMEM_EXPERIMENT: "0"});
	delete process.env.NANOSOUL_MEMORY_STYLE;
	const a = await loadMemory(dir, "A"), b = await loadMemory(dir, "B");
	type Score = Awaited<ReturnType<typeof trial>>;
	const results: {revision: string; baseline: Score; candidate: Score}[] = [];
	for (const task of cases) {
		const baseline = await trial(a, join(dir, "a"), task);
		const candidate = await trial(b, join(dir, "b"), task);
		assert.equal(baseline.tests, candidate.tests);
		assert.equal(baseline.failuresBefore, candidate.failuresBefore);
		results.push({revision: task.revision, baseline, candidate});
	}
	console.log(JSON.stringify({rev: baselineRevision, patch: eventPatchDigest, tasks: results.length, results}));
} finally {
	rmSync(dir, {recursive: true, force: true});
}
