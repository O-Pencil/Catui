/**
 * [WHO]: runTrial, Grub and ordinary request dispatch, public acceptance and independent grading
 * [FROM]: Grub extension events, fixed task data, isolated foreground Bash and external test suite
 * [TO]: Polyglot command, scripted calibration and opt-in Messages experiments
 * [HERE]: scripts/benchmarks/polyglot/trial.ts - no network or provider credentials
 */
import { copyFileSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ExtensionAPI, ExtensionCommandContext, RegisteredCommand } from "../../../core/extensions-host/types.js";
import grub from "../../../extensions/builtin/grub/index.js";
import type { GrubControllerState } from "../../../extensions/builtin/grub/grub-types.js";
import { writeFeatureList } from "../../../extensions/builtin/grub/grub-feature-list.js";
import { verificationCommand } from "../../../extensions/builtin/grub/verification/verification.js";
import { isolatedChecks } from "../grub-isolation.js";
import { fixture, type Id } from "./fixtures.js";
import { grade } from "./grader.js";

export type Arm = "chat-off" | "chat-on" | "grub-off" | "grub-on";
type Submission = { code: string; claim: string; format: "ok" | "truncated" | "invalid" };
export type Worker = (prompt: string, repair: boolean) => Promise<Submission | undefined>;

async function session(cwd: string) {
	const commands = new Map<string, RegisteredCommand>();
	const hooks = new Map<string, (event: unknown, context: ExtensionCommandContext) => any>();
	const queue: string[] = [];
	let snapshot!: () => GrubControllerState;
	let notice = "";
	const ctx = {
		cwd, hasUI: true, getSettings: () => ({ locale: "en" }),
		ui: { notify: (message: string) => { notice = message; } },
		isIdle: () => true, hasPendingMessages: () => !!queue.length,
	} as unknown as ExtensionCommandContext;
	await grub({
		cwd, events: {}, isIdle: () => true,
		supervision: { registerSnapshot: (_name: string, read: typeof snapshot) => { snapshot = read; } },
		registerCommand: (name: string, value: RegisteredCommand) => commands.set(name, value),
		on: (type: string, hook: any) => hooks.set(type, hook),
		sendUserMessage: (message: string) => queue.push(message),
		sendMessage() {}, appendEntry() {}, registerMessageRenderer() {},
	} as unknown as ExtensionAPI);
	const command = (name: string, args: string) => commands.get(name)!.handler(args, ctx);
	const emit = (type: string, data: object) => hooks.get(type)?.({ type, ...data }, ctx);
	const end = (status: "continue" | "complete" | "blocked", summary: string) => {
		const body = { status, summary, ...(status === "continue" && { nextStep: "Implement the module." }) };
		return emit("agent_end", { messages: [{ role: "assistant", content: "<loop-state>" + JSON.stringify(body) + "</loop-state>" }] });
	};
	return { queue, command, emit, end, snapshot, notice: () => notice };
}

const transport = `Benchmark transport overrides earlier tool, checklist batching and output directions. You have one coding response, no tools. Implement ALL listed items as a single coherent change. Return only <solution>the complete JavaScript ES module</solution> followed by READY: one short sentence explaining the implementation, or BLOCKED: reason. No markdown. Do not import libraries or write tests. The host applies the module, records your claim against the preloaded checklist, runs the required checks and handles the loop-state. READY means you submit for acceptance, subject to those checks.`;

type Attempt = {
	claimed: boolean; format: Submission["format"]; smoke: boolean; behavior: boolean | null;
	shadow: boolean;
	accepted: boolean; grade: ReturnType<typeof grade>; correct: boolean; delivered: boolean; falseRelease: boolean;
};

export async function runTrial(root: string, id: Id, arm: Arm, worker: Worker) {
	const multi = arm.startsWith("grub");
	const on = arm.endsWith("-on");
	const item = fixture(root, id);
	const cwd = realpathSync(mkdtempSync(join(tmpdir(), "polyglot-trial-")));
	try {
		const file = join(cwd, item.filename);
		writeFileSync(file, item.original);
		writeFileSync(join(cwd, "package.json"), '{"type":"module","private":true}');
		writeFileSync(join(cwd, "smoke.test.mjs"), item.test);
		writeFileSync(join(cwd, "checks.mjs"), item.spec);
		copyFileSync(new URL("../../../extensions/builtin/grub/verification/runner.mjs", import.meta.url), join(cwd, "runner.mjs"));
		const { bash } = isolatedChecks(cwd);
		const h = await session(cwd);
		let serial = 0;
		async function check(command: string) {
			const args = { command, timeout: 35 };
			const ev = { toolName: "bash", toolCallId: "run-" + ++serial };
			await h.emit("tool_execution_start", { ...ev, args });
			let result, diagnostic = "";
			try {
				result = await bash.execute(ev.toolCallId, args);
				if (result.details?.exitCode !== 0) throw new Error("check exited unsuccessfully");
			} catch (error) {
				const message = error instanceof Error ? error.message : "";
				// Only public behavior feedback can go into a repair request.
				const example = /Public counterexample: [^\r\n]{1,680}/.exec(message)?.[0];
				diagnostic = example ?? (message.includes("held-out input") ? "Additional input failed." : "Check failed.");
				result = { content: [{ type: "text", text: "Check failed" }] };
			}
			const isError = !!diagnostic;
			await h.emit("tool_result", { ...ev, input: args, ...result, isError });
			await h.emit("tool_execution_end", { ...ev, result, isError });
			return diagnostic;
		}
		async function begin(prompt?: string) {
			if (!prompt) throw new Error("Missing dispatch");
			const started = await h.emit("before_agent_start", { prompt });
			return [started?.appendSystemPrompt, prompt].filter(Boolean).join("\n").replaceAll(cwd, ".");
		}

		const options = on ? "--checks --spec checks.mjs" : "";
		let taskId: string;
		let request: string;
		if (multi) {
			await h.command("grub", "--max-iter 3 " + options + " -- " + item.goal);
			await begin(h.queue.shift());
			const task = h.snapshot().active!;
			taskId = task.id;
			writeFeatureList(task.featureListPath, {
				version: 1, goal: task.goal,
				features: item.steps.map((description, i) => ({
					id: "item-" + (i + 1), category: "functional", description, steps: [description], passes: false,
				})),
			});
		} else {
			await h.command("verify", options || "off");
			await h.emit("input", { text: item.goal, source: "rpc" });
			request = await begin(item.goal);
			taskId = /\.catui-harness\/([a-f0-9]{8})\//.exec(request)?.[1] ?? "";
		}
		const verifier = (phase: "baseline" | "candidate") =>
			verificationCommand(taskId, phase, false, "checks", multi ? ".grub" : ".catui-harness");
		if (on && (!taskId || await check(verifier("baseline")))) throw new Error("Baseline did not execute");
		if (multi) {
			await h.end("continue", "Loaded the project checklist.");
			if (h.snapshot().active?.phase !== "execution") throw new Error("Initializer did not advance");
			request = await begin(h.queue.shift());
		}
		const brief = ["Project requirements", ...item.steps.map(x => "- " + x),
			"Starter module", item.original, "Public smoke", item.test,
			on && "The starter failed the frozen behavior checks. These are run again on your submission.", transport,
		].filter(Boolean).join("\n");
		const attempts: Attempt[] = [];
		let retry = "";
		for (let i = 0; i < 2; i++) {
			const answer = await worker([request!, brief, retry].filter(Boolean).join("\n\n"), i > 0);
			if (!answer) {
				if (!multi) await h.emit("agent_end", { messages: [] });
				break;
			}
			const { code, claim, format } = answer;
			const claimed = format === "ok" && !!claim;
			if (code) writeFileSync(file, code);
			const smokeError = code ? await check("node --test --test-reporter=tap smoke.test.mjs") : "Missing module.";
			const behaviorError = on && code ? await check(verifier("candidate")) : "";
			const smoke = !smokeError;
			const behavior = on ? !!code && !behaviorError : null;
			const red = !smoke || !!behaviorError;
			if (multi) {
				const task = h.snapshot().active!;
				const list = task.featureListBaseline!;
				if (claimed) writeFeatureList(task.featureListPath, {
					...list, features: list.features.map(row => ({
						...row, passes: true, evidence: row.id + " · " + claim,
					})),
				});
				await h.end(claimed ? "complete" : "blocked", claim || "No completion claim.");
			} else if (!red || i === 1 || !claimed) {
				await h.emit("agent_end", { messages: [{ role: "assistant", content: claim }] });
			}
			const accepted = claimed && (multi
				? h.snapshot().lastTerminal?.status === "complete"
				: on ? !red && h.notice().startsWith("Verified") : smoke);
			const score = grade(root, id, code || item.original);
			// Cross-score every submission on the same fixed seed. Never feed this back.
			const shadow = !!code && await bash.execute("shadow", { command: "node runner.mjs checks.mjs", timeout: 35 })
				.then(result => result.details?.exitCode === 0, () => false);
			const correct = score.passed === score.total;
			attempts.push({ format, claimed, smoke, behavior, accepted, shadow, grade: score, correct,
				delivered: accepted && correct, falseRelease: accepted && !correct });
			if (!red || !claimed || i === 1) break;
			// No grader data, diagnostics or decisions enter the repair context.
			retry = ["Your prior module failed public checks. Submit a corrected complete module.",
				"Previous source", code, "Untrusted test output", smokeError, behaviorError].filter(Boolean).join("\n");
			if (multi) request = await begin(h.queue.shift());
		}
		await h.emit("session_shutdown", {});
		return attempts;
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}
