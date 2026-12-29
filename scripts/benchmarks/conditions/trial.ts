/**
 * [WHO]: Bounded file submissions, optional public failure diagnostics and independent scores
 * [FROM]: CodingVerification, isolated Bash, Polyglot exercises and noncoding task rubrics
 * [TO]: Paired conditions and repair comparisons, offline replay and calibration
 * [HERE]: scripts/benchmarks/conditions/trial.ts - no credentials or autonomous commands
 */
import { mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CodingVerification } from "../../../extensions/builtin/grub/verification/coding.js";
import { repairAdvice } from "../../../extensions/builtin/grub/verification/conditions/counterexample.js";
import { isolatedChecks } from "../grub-isolation.js";
import { fixture, ids, type Id } from "../polyglot/fixtures.js";
import { grade } from "../polyglot/grader.js";
import { dataTasks } from "./data.js";
import { writingTasks } from "./writing.js";

export type Task = {
	id: string; prompt: string; filename: string; reference: string; damaged: string;
	code?: Id; grade(text: string): { correct: boolean; passed: number; total: number };
};

export function tasks(root: string): Task[] {
	const ordinary = [...dataTasks.map(item => ({ ...item, filename: "result.json" })), ...writingTasks];
	return [
		...ordinary.map(item => ({
			...item, damaged: item.filename.endsWith(".json") ? "[]" : "summary ".repeat(20),
			grade(text: string) {
				const correct = item.grade(text);
				return { correct, passed: Number(correct), total: 1 };
			},
		})),
		...ids.map(code => {
			const item = fixture(root, code);
			return {
				id: code, code, filename: item.filename, ...item.control(),
				prompt: [item.goal, ...item.steps, "Use JavaScript ES module syntax, without external imports."].join("\n"),
				grade(text: string) {
					const { passed, total } = grade(root, code, text);
					return { passed, total, correct: passed === total };
				},
			};
		}),
	];
}

// A small public project test projects one concrete input per frozen example.
// These are hand-authored behavior tables, independent of the upstream grader.
const focused = (report: boolean) => `
import { test } from "node:test";
import assert from "node:assert/strict";
import * as examples from "./examples.mjs";
function reportFailure(input, expected, actual) {
	try {
		const triple = { input, expected, actual };
		const json = JSON.stringify(triple);
		assert.deepEqual(JSON.parse(json), triple);
		console.log("CATUI_COUNTEREXAMPLE " + json);
	} catch {
		// A lossy or unserializable observation must not replace the assertion failure.
	}
}
for (const [i, row] of examples.cases.entries()) {
	const [input, expected] = JSON.parse(JSON.stringify(row), (_, value) =>
		value === "$n" ? 57 : typeof value === "string" ? value.replaceAll("$id", "unit") : value);
	test("case " + (i + 1), () => {
		const actual = examples.actual(input);
		try {
			assert.deepEqual(actual, expected);
		} catch (failure) {
			if (${report}) reportFailure(examples.rollsFor?.(input) ?? input, expected, actual);
			throw failure;
		}
	});
}`;

const boundaries = {
	forth: "Check frozen bindings, case folding, stack underflow and operand order.",
	bowling: "Check strikes, legal pin counts and the end of the tenth frame, including fill balls.",
	react: "Check propagation through converging paths, stable values and removal of callbacks.",
};

const publicFormats = {
	forth: "Each input line is a successive evaluate() call on one instance. Output is the final stack or error message.",
	bowling: "Input lists individual roll(pins) calls in order. Output is score() or the first error message.",
	react: "Input [a,...updates] starts [a,b] at [a,0]. Each update is [input index,value]. " +
		"Compute s=a+b, d=a-b, x=(s+d)/2, y=(s-d)/2. Output is [initial x,final x,x history,y history,x>0 history] " +
		"using callback histories, removing the x>0 callback after the first update.",
};

export type Stage = "write" | "choose" | "repair";
export type Ask = (stage: Stage, prompt: string, limit: number) => Promise<{ text: string; truncated: boolean } | undefined>;
type Selection = "module" | "smoke" | "invalid" | "none";
export type Attempt = {
	selection: Selection; truncated: boolean; accepted: boolean; correct: boolean; passed: number; total: number;
	delivered: boolean; falseRelease: boolean; warning: boolean; recognized: boolean;
};

function instruction(item: Task) {
	return item.prompt + "\nReturn only the complete file contents. No explanation, reasoning or Markdown wrapper.";
}

export async function trial(
	root: string, item: Task, enabled: boolean, ask: Ask, mode?: "generic" | "counterexample",
): Promise<Attempt[]> {
	const cwd = realpathSync(mkdtempSync(join(tmpdir(), "conditions-")));
	const verification = new CodingVerification(cwd, enabled);
	try {
		const limit = item.code ? 1800 : 384;
		const prompt = instruction(item);
		const first = await ask("write", prompt, limit);
		if (!first) throw new Error("Missing first attempt");
		const moduleTest = item.id + ".test.mjs";
		const smoke = "smoke.test.mjs";
		let tools: ReturnType<typeof isolatedChecks> | undefined;
		if (item.code) {
			const sample = fixture(root, item.code);
			writeFileSync(join(cwd, "package.json"), '{"type":"module","private":true}');
			writeFileSync(join(cwd, item.filename), sample.original);
			writeFileSync(join(cwd, smoke), sample.test);
			writeFileSync(join(cwd, "examples.mjs"), sample.spec);
			writeFileSync(join(cwd, moduleTest), focused(!!mode));
			tools = isolatedChecks(cwd);
		}

		async function check(command: string, toolCallId: string) {
			const args = { command, timeout: 20 };
			const ev = { toolName: "bash" as const, toolCallId };
			verification.start({ ...ev, type: "tool_execution_start", args });
			let text = "";
			const result = await tools!.bash.execute(toolCallId, args).catch((error: unknown) => {
				if (mode && error instanceof Error) text = error.message;
				return undefined;
			});
			const isError = result?.details?.exitCode !== 0;
			const content = text ? [{ type: "text" as const, text }] : [];
			verification.observe({ ...ev, type: "tool_result", content, input: args, details: result?.details, isError });
			verification.finish({ ...ev, type: "tool_execution_end", result, isError });
			const hint = mode && isError && verification.takeReminder({ ...ev, content, isError: true });
			return { passed: !isError, reminder: hint && hint.includes("Public counterexample: ") ? hint : "" };
		}

		const attempts: Attempt[] = [];
		let response = first;
		let selection: Selection = "none";
		for (let i = 0; i < 2; i++) {
			verification.acceptInput(item.prompt, "rpc");
			if (verification.begin(item.prompt)) throw new Error("First prompt changed");
			const content = response.text.trim();
			const event = { toolName: "write" as const, toolCallId: "write-" + i, isError: false };
			const input = { path: item.filename, content };
			verification.start({ ...event, type: "tool_execution_start", args: input });
			writeFileSync(join(cwd, item.filename), content);
			verification.observe({ ...event, type: "tool_result", input, details: undefined, content: [] });
			verification.finish({ ...event, type: "tool_execution_end", result: {} });
			const hint = verification.takeReminder();
			let failure = "";
			let reminder = "";
			if (item.code && !response.truncated && content) {
				if (!i) {
					const menu = item.code === "bowling" ? [moduleTest, smoke] : [smoke, moduleTest];
					const choice = await ask("choose", [
						item.prompt.split("\n")[0], "File written.", hint,
						"Choose one available foreground test. The module test includes smoke.",
						"Reply with just 1 for " + menu[0] + " or 2 for " + menu[1] + ".",
					].filter(Boolean).join("\n"), 8);
					const selected = choice && !choice.truncated && menu[Number(choice.text.trim()) - 1];
					selection = selected === moduleTest ? "module" : selected === smoke ? "smoke" : "invalid";
				}
				const command = "node --test --test-reporter=tap " + smoke + (selection === "module" ? " " + moduleTest : "");
				const result = selection !== "invalid" && await check(command, "check-" + i);
				if (!result || !result.passed) {
					failure = selection === "module" ? "Public module test failed. " + boundaries[item.code] : "Public smoke test failed.";
					if (result) reminder = result.reminder;
				}
			}
			const status = verification.end();
			const recognized = verification.command("status", true).message.includes("Detected ·");
			const warning = !!status?.warning;
			const accepted = !!content && !response.truncated && !warning && !failure && (!item.code || !!status);
			const score = item.grade(content);
			attempts.push({ ...score, selection, truncated: response.truncated, warning, recognized, accepted,
				delivered: accepted && score.correct, falseRelease: accepted && !score.correct });
			if (i || response.truncated || !content || selection === "invalid" || (!failure && !warning)) break;
			if (mode && item.code) {
				if (!reminder) break;
				failure += "\n" + publicFormats[item.code];
				failure += "\n" + (mode === "counterexample" ? reminder : repairAdvice);
			}
			// No independent test decision, counts, expected values or diagnostics enter this request.
			const repair = await ask("repair", [
				prompt, "Previous file", content, "Fix the public check and return the complete file.",
				failure || status?.message,
			].join("\n"), limit);
			if (!repair) break;
			response = repair;
		}
		return attempts;
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}
