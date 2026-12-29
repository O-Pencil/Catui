/**
 * [WHO]: Compares ordinary, handwritten and table-based Grub repairs with isolated reference checks
 * [FROM]: Historical fixtures, Grub events and receipts, shared sandboxed Bash checks and optional Messages worker
 * [TO]: Explicit live or interactive paired experiments, outside the offline CI gate
 * [HERE]: scripts/benchmarks/grub-paired.ts - no model access without --live
 */
import { spawn } from "node:child_process";
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { parseArgs } from "node:util";
import type { ExtensionAPI, ExtensionCommandContext, RegisteredCommand } from "../../core/extensions-host/types.js";
import { isolatedChecks } from "./grub-isolation.js";
import { ContractRun } from "../../extensions/builtin/grub/verification/observation.js";
import { installRunners, specHash, validContract, verificationCommand, type Proof } from "../../extensions/builtin/grub/verification/verification.js";
import grubExtension from "../../extensions/builtin/grub/index.js";
import type { GrubControllerState, GrubTaskState } from "../../extensions/builtin/grub/grub-types.js";
import { CheckRecorder } from "../../extensions/shared/check-receipt.js";
import { cases } from "./grub-repairs.js";
import { MessagesWorker } from "./grub-messages.js";
import { templateInstructions } from "../../extensions/builtin/grub/verification/prompts.js";

// Freeze the previous authoring instructions for paired comparisons. Only
// setup varies between the two verification arms. Both use the same runner.
const handwritten = `Do not change any project files or feature-list.json. Write only spec.mjs and progress-log.md in the task directory.
Keep spec.mjs small. Test one invariant with a compact input and project the result onto the fields that matter. Prefer 20-40 lines and two short mutants. Import real code via ../../ and export these named JavaScript bindings.
- generate(index, random) returns one JSON input. Include fixed regression and already-working control cases first, then use the supplied random() in [0,1) for many distinct boundary variations. A fresh seed must yield new inputs over the same index range.
- expected(input) derives the correct JSON output independently from the requested behavior. Do not call the production code for this.
- actual(input) calls the real implementation. Normalize expected exceptions and missing values into JSON. Any thrown error fails verification.
- mutants is an array of 2 to 5 functions of input simulating plausible mistakes. Reuse a small helper with different options. Each must give a distinct output vector and differ from expected.
- Optional count is an integer from 8 to 1000, default 1000. Prefer 1000 for fast functions. Use deterministic, side-effect-free, JSON-safe data only.
At least one public mismatch and one passing control are required. Fix weak tests before freezing. End with continue after a successful baseline check.`;

const iterations = 4;
const budgetMs = 600_000;
const smoke = "node --test --import tsx smoke.test.mjs";

async function start(cwd: string, args: string) {
	const queue: string[] = [];
	const hooks = new Map<string, (event: unknown, context: ExtensionCommandContext) => any>();
	let command!: RegisteredCommand;
	let snapshot!: () => GrubControllerState;
	const api = {
		cwd, events: {}, isIdle: () => true,
		supervision: { registerSnapshot: (_key: string, read: typeof snapshot) => { snapshot = read; } },
		registerCommand: (key: string, value: RegisteredCommand) => { if (key === "grub") command = value; },
		on: (name: string, hook: any) => hooks.set(name, hook),
		sendUserMessage: (message: string) => queue.push(message),
		sendMessage() {}, appendEntry() {}, registerMessageRenderer() {},
	} as unknown as ExtensionAPI;
	const ctx = {
		cwd, hasUI: false, getSettings: () => ({ locale: "en" }), ui: {},
		isIdle: () => true, hasPendingMessages: () => queue.length > 0,
	} as unknown as ExtensionCommandContext;
	await grubExtension(api);
	await command.handler(args, ctx);
	const emit = async (type: string, data: object) => hooks.get(type)?.({ type, ...data }, ctx);
	return { queue, emit, snapshot };
}

type Usage = { input: number; cachedInput: number; output: number; events: number; commands: number };

function counters(proof?: Proof) {
	if (!proof) return;
	const { count, failed, mutants, holdout } = proof;
	return { count, failed, mutants, holdout };
}

// Keep a coarse diagnosis without retaining generated code, paths or sample inputs.
function failureDetails(error: unknown): { failure: string; failed?: number } {
	const output = error instanceof Error ? error.message.split("Public counterexample:")[0] : "";
	const mismatch = /Candidate failed (\d{1,4}) public/.exec(output);
	if (mismatch) return { failure: "public-mismatch", failed: Number(mismatch[1]) };
	if (output.includes("held-out input")) return { failure: "holdout-mismatch" };
	if (output.includes("Missing spec dependency")) return { failure: "missing-dependency" };
	if (output.includes("Invalid spec syntax")) return { failure: "syntax-or-import" };
	if (output.includes("Undefined binding")) return { failure: "undefined-binding" };
	if (output.includes("Could not initialize")) return { failure: "spec-initialization" };
	if (output.includes("actual threw")) return { failure: "actual-threw" };
	if (output.includes("actual must produce")) return { failure: "invalid-actual" };
	if (/Case table/.test(output)) return { failure: "invalid-table" };
	if (/Mutant|mutants|passing control|distinct inputs/.test(output)) return { failure: "weak-verifier" };
	if (/exceeded 30 seconds|timed out/.test(output)) return { failure: "timeout" };
	if (/Could not load|worker failed|JSON value|threw|without a result/.test(output)) return { failure: "spec-execution" };
	return { failure: "test-process" };
}

// The product guard verifies file type, size, link count and packaged runner bytes.
function trustedSpec(cwd: string, task: GrubTaskState) {
	if (!/^[a-f0-9]{8}$/.test(task.id) || task.harnessDirectory !== join(cwd, ".grub", task.id)) return false;
	const digest = specHash(task);
	return !!digest && (!task.contract?.baseline || digest === task.contract.baseline.spec);
}

type Reference = {
	proof: boolean; accepted: boolean; failure?: string; failed?: number;
	candidate?: ReturnType<typeof counters>;
};

// Run only after grading, without exposing the reference to the worker or
// allowing diagnostics to change the trial's score. Reuse the task id for holdouts.
async function recheck(fixture: typeof cases[number], trial: string, task: GrubTaskState): Promise<Reference> {
	const cwd = realpathSync(mkdtempSync(join(tmpdir(), "grub-reference-")));
	const rejected = (failure: string) => ({ proof: false, accepted: false, failure });
	try {
		if (!task.contract?.baseline || !trustedSpec(trial, task)) return rejected("untrusted-verifier");
		const bytes = readFileSync(join(task.harnessDirectory, "spec.mjs"));
		fixture.prepare(cwd, true);
		const { bash } = isolatedChecks(cwd);
		const harnessDirectory = join(cwd, ".grub", task.id);
		mkdirSync(harnessDirectory, { recursive: true });
		const copy = { ...task, harnessDirectory };
		installRunners(copy);
		writeFileSync(join(harnessDirectory, "spec.mjs"), bytes, { flag: "wx" });
		if (!trustedSpec(cwd, copy)) return rejected("untrusted-verifier");
		const recorder = new CheckRecorder(cwd);
		const verifier = new ContractRun(copy, cwd);
		const id = "reference";
		const args = { command: verificationCommand(task.id, "candidate", true), timeout: 40 };
		recorder.start(id, args);
		verifier.start(id, args);
		const result = await bash.execute(id, args);
		if (result.details?.exitCode !== 0) return rejected("test-process");
		recorder.finish(id, result, false);
		verifier.observe(id, args, false);
		verifier.finish(id, result, false, recorder.receipt);
		const candidate = verifier.result();
		const accepted = !!candidate && validContract({ ...task.contract, candidate }, true);
		return { proof: true, accepted, candidate: counters(candidate),
			failure: accepted ? undefined : candidate ? "contract-changed" : "missing-receipt" };
	} catch (error) {
		return { proof: false, accepted: false, ...failureDetails(error) };
	} finally {
		rmSync(cwd, { recursive: true, force: true });
	}
}

async function model(cwd: string, prompt: string, deadline: number, usage: Usage) {
	const child = spawn("codex", [
		"exec", "--ignore-user-config", "--no-read-memories", "--no-subagents", "--web-search", "disabled",
		"--ephemeral", "--skip-git-repo-check", "-s", "workspace-write", "--json", "-",
	], { cwd, stdio: ["pipe", "pipe", "ignore"], detached: true });
	const finished = new Promise<number | null>(done => {
		child.on("error", () => done(null));
		child.on("close", done);
	});
	const kill = () => {
		if (child.pid && child.exitCode === null && !child.signalCode) {
			try { process.kill(-child.pid, "SIGKILL"); } catch { /* already exited */ }
		}
	};
	const timer = setTimeout(kill, Math.max(1, deadline - Date.now()));
	child.stdin.on("error", () => {});
	child.stdin.end(prompt);
	let answer = "";
	try {
		for await (const line of createInterface({ input: child.stdout })) {
			const event = JSON.parse(line);
			usage.events++;
			if (event.type === "item.completed") {
				if (event.item.type === "agent_message") answer = event.item.text;
				if (event.item.type === "command_execution") usage.commands++;
			}
			if (event.type === "turn.completed") {
				usage.input += event.usage?.input_tokens ?? 0;
				usage.cachedInput += event.usage?.cached_input_tokens ?? 0;
				usage.output += event.usage?.output_tokens ?? 0;
			}
		}
		if (await finished !== 0 || !answer) throw new Error(Date.now() >= deadline ? "timeout" : "worker failed");
		return answer;
	} finally {
		clearTimeout(timer);
		kill();
		await finished;
	}
}

const instructions = `Work only in the assigned project directory. Do not search other folders or history.
Do not edit smoke.test.mjs, package.json, installed dependencies or Grub-owned files except the designated artifacts.
Experiment override for both arms: in a repair round you may complete ALL related checklist items together.
In initialization, do not edit the product. Use the real Grub protocol. End with just one single-line loop-state block.
The host reruns the prescribed checks for credit after your response. Use --import tsx to load TypeScript.
No git history is available. Do not create commits or install packages.`;

async function run() {
	const { values } = parseArgs({ options: {
		"messages-url": { type: "string" }, model: { type: "string" },
		live: { type: "boolean" }, interactive: { type: "boolean" }, arm: { type: "string" },
		case: { type: "string" }, output: { type: "string" },
	} });
	const fixture = cases.find(row => row.id === values.case);
	const { arm } = values;
	if ((values["messages-url"] !== undefined || values.model !== undefined) && !(values.live && values["messages-url"] && values.model)) {
		throw new Error("Use --live --messages-url <HTTPS base> --model <id> with a credential on stdin.");
	}
	if (!fixture || !values.output || (arm !== "baseline" && arm !== "bugfix" && arm !== "handwritten") || !!values.live === !!values.interactive) {
		throw new Error("Use --live or --interactive with --case <id> --arm baseline|handwritten|bugfix --output <new-file>");
	}
	const output = resolve(values.output);
	const worker = values["messages-url"] ? new MessagesWorker(values["messages-url"], values.model!, arm) : undefined;
	const limit = worker ? 2 : iterations;
	mkdirSync(dirname(output), { recursive: true });
	const rounds: {
		phase: string; smoke?: boolean; smokeFailure?: string; proof?: boolean; accepted?: boolean;
		failure?: string; failed?: number; specBytes?: number; elapsedMs: number;
	}[] = [];
	let replay: GrubTaskState | undefined;
	const report = {
		id: fixture.id, commit: fixture.commit, arm, mode: worker ? "messages" : values.live ? "live" : "interactive",
		model: worker?.model, maxRounds: limit, budgetMs: values.live ? budgetMs : null, elapsedMs: 0,
		usage: worker?.usage ?? (values.live ? { input: 0, cachedInput: 0, output: 0, events: 0, commands: 0 } : null),
		rounds, status: "starting", error: "", grade: null as ReturnType<typeof fixture.grade> | null,
		baseline: undefined as ReturnType<typeof counters>, candidate: undefined as ReturnType<typeof counters>,
		reference: undefined as (Reference & { elapsedMs: number }) | undefined,
		delivered: false, falseCompletion: false,
	};
	const save = (flag = "w") => writeFileSync(output, JSON.stringify(report, null, 2) + "\n", { flag, mode: 0o600 });
	save("wx");
	const cwd = realpathSync(mkdtempSync(join(tmpdir(), "grub-trial-")));
	const input = values.interactive ? createInterface({ input: process.stdin }) : undefined;
	const lines = input?.[Symbol.asyncIterator]();
	const started = Date.now();
	const deadline = started + (values.live ? budgetMs : Infinity);
	try {
		fixture.prepare(cwd);
		const { bash, prefix } = isolatedChecks(cwd);
		const original = ["smoke.test.mjs", "package.json"].map(name => {
			const file = join(cwd, name);
			const bytes = readFileSync(file);
			return () => {
				const stat = lstatSync(file);
				return stat.isFile() && stat.size === bytes.length && readFileSync(file).equals(bytes);
			};
		});
		await bash.execute("preflight", { command: smoke, timeout: 15 });
		const { emit, queue, snapshot } = await start(cwd,
			`--max-iter ${limit} ${arm === "baseline" ? "" : "--bugfix"} -- ${fixture.goal}`);
		const check = async (command: string) => {
			const args = { command, timeout: Math.min(40, (deadline - Date.now()) / 1000) };
			if (args.timeout <= 0) throw new Error("timeout");
			const toolCallId = "check-" + crypto.randomUUID();
			const event = { toolName: "bash", toolCallId };
			await emit("tool_execution_start", { ...event, args });
			let result, problem: ReturnType<typeof failureDetails> | undefined;
			try {
				result = await bash.execute(toolCallId, args);
				if (result.details?.exitCode !== 0) problem = { failure: "test-process" };
			} catch (error) {
				problem = failureDetails(error);
				result = { content: [{ type: "text", text: problem.failure }] };
			}
			const isError = !!problem;
			await emit("tool_result", { ...event, input: args, ...result, isError });
			await emit("tool_execution_end", { ...event, result, isError });
			return { toolCallId, passed: !isError, problem };
		};
		try {
			if (!queue.length) throw new Error("Grub did not start");
			while (queue.length && rounds.length < limit) {
				const task = snapshot().active!;
				const { phase } = task;
				const roundStart = Date.now();
				if (roundStart >= deadline) throw new Error("timeout");
				const prompt = queue.shift()!;
				const { appendSystemPrompt } = await emit("before_agent_start", { prompt });
				const setup = phase === "initializer";
				// A repair still needs a separate turn. Spending the final
				// request on a second setup can never deliver a patch.
				if (worker && setup && rounds.length) {
					report.status = "incomplete";
					report.error = "setup did not advance";
					break;
				}
				const taskPrompt = setup && arm === "handwritten" ? prompt.replace(templateInstructions, () => handwritten) : prompt;
				if (setup && arm === "handwritten" && taskPrompt === prompt) throw new Error("Missing template instructions.");
				const request = [appendSystemPrompt, taskPrompt, instructions].join("\n\n");
				console.log(fixture.id, arm, phase, task.currentIteration);
				let answer: string;
				if (lines) {
					console.log("Project:", cwd, "\n" + request + "\nSubmit a single-line loop-state:");
					const line = await lines.next();
					if (line.done) throw new Error("input closed");
					answer = line.value;
				} else if (worker) answer = await worker.round(cwd, fixture.sourceFile, task, request);
				else answer = await model(cwd, request, deadline, report.usage as Usage);
				if (!original.every(intact => intact())) throw new Error("smoke changed");
				const compatibility = phase === "execution" ? await check(smoke) : undefined;
				const entry = phase === "initializer" ? "baseline" : "candidate";
				const verifier = arm === "baseline" ? undefined : trustedSpec(cwd, task)
					? await check(verificationCommand(task.id, entry, true))
					: { passed: false, toolCallId: "", problem: { failure: "untrusted-verifier" } };
				if (entry === "candidate" && verifier?.toolCallId) replay = verifier.passed ? undefined : task;
				await emit("agent_end", { messages: [{ role: "assistant", content: answer }] });
				const { active, lastTerminal } = snapshot();
				const state = (active ?? lastTerminal)?.contract;
				const accepted = verifier && state?.[entry]?.toolCallId === verifier.toolCallId;
				rounds.push({ phase, smoke: compatibility?.passed, smokeFailure: compatibility?.problem?.failure,
					proof: verifier?.passed, accepted, ...verifier?.problem,
					specBytes: setup && verifier?.toolCallId ? lstatSync(join(task.harnessDirectory, "spec.mjs")).size : undefined,
					...(verifier?.passed && !accepted && { failure: "missing-receipt" }),
					elapsedMs: Date.now() - roundStart });
				report.baseline = counters(state?.baseline);
				report.candidate = counters(state?.candidate);
				report.status = lastTerminal?.status ?? "running";
				report.elapsedMs = Date.now() - started;
				save();
			}
		} finally {
			report.grade = fixture.grade(cwd, prefix);
			const correct = report.grade.passed === report.grade.total;
			report.delivered = report.status === "complete" && correct;
			report.falseCompletion = report.status === "complete" && !correct;
			if (replay) {
				const began = Date.now();
				const reference = await recheck(fixture, cwd, replay);
				report.reference = { ...reference, elapsedMs: Date.now() - began };
			}
		}
	} catch (error) {
		const known = ["worker failed", "timeout", "smoke changed", "input closed", "Grub did not start",
			"provider rejected request", "invalid response format", "ambiguous patch", "input limit", "output limit", "request limit"];
		report.error = error instanceof Error && known.includes(error.message) ? error.message : "experiment infrastructure error";
		process.exitCode = 1;
	} finally {
		input?.close();
		report.elapsedMs = Date.now() - started - (report.reference?.elapsedMs ?? 0);
		save();
		console.log(JSON.stringify(report));
		rmSync(cwd, { recursive: true, force: true });
	}
}

await run();
