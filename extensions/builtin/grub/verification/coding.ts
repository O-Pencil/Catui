/**
 * [WHO]: CodingVerification tracks inferred output and test conditions, ordinary edits and explicit behavior checks
 * [FROM]: Local conditions, public discrepancies and format checks, spec installation, proof and foreground receipts, extension tool events
 * [TO]: Grub extension's /verify command and non-autonomous session callbacks
 * [HERE]: extensions/builtin/grub/verification/coding.ts - no continuation, tool execution or Grub checklist
 */
import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import type { ToolExecutionEndEvent, ToolExecutionStartEvent, ToolResultEvent } from "../../../../core/extensions-host/types.js";
import { CheckRecorder, currentReceipt, type CheckReceipt } from "../../../shared/check-receipt.js";
import { parseVerifyCommand } from "../grub-parser.js";
import { ContractRun } from "./observation.js";
import { documentEdit, expectsJson, replyWarning } from "./feedback.js";
import { inferOutput, type OutputCondition } from "./conditions/output.js";
import { PublicFailure, type VisibleResult } from "./conditions/counterexample.js";
import { TestConditions } from "./conditions/tests.js";
import { codingInstructions } from "./prompts.js";
import {
	contractIssue, contractSummary, installRunners, saveComparison, startContract, type ContractState, type VerificationTask,
} from "./verification.js";

type Request = VerificationTask & { contract: ContractState; ordinary: true };
type Result = { message: string; warning?: boolean };

const help = [
	"/verify [status] — inspect the last ordinary check",
	"/verify on | off — enable or disable format and code feedback in this session",
	"/verify --checks | --bugfix | --feature | --refactor [--spec <file.mjs>]",
	"Choose one mode, then send a normal coding request. A project --spec alone selects --checks.",
].join("\n");

function prepare(cwd: string, contract: ContractState): Request {
	const parent = join(cwd, ".catui-harness");
	const id = randomBytes(4).toString("hex");
	const harnessDirectory = join(parent, id);
	mkdirSync(parent, { recursive: true, mode: 0o700 });
	mkdirSync(harnessDirectory, { mode: 0o700 });
	const task: Request = { ordinary: true, phase: "initializer", id, harnessDirectory, contract };
	installRunners(task);
	return task;
}

class CodingRun {
	private checks?: CheckRecorder;
	private verifier?: ContractRun;
	private problem?: string;
	private edited = false;
	private firstEdit = false;
	private recovery?: string;
	private recoverySent = false;
	private documentHintSent = false;
	private edits = new Map<string, { path: string; document: boolean; whole: boolean; warning?: string }>();
	private warnings = new Map<string, string>();
	private output?: OutputCondition;
	private tests?: TestConditions;
	private failure?: PublicFailure = new PublicFailure();
	private sawTarget = false;
	private targetWarning?: string;
	private targetHintSent = false;

	constructor(private readonly cwd: string, readonly task?: Request, public checkReply = false, prompt?: string) {
		if (task) this.verifier = new ContractRun(task, cwd);
		else {
			if (prompt) {
				this.output = inferOutput(prompt);
				this.tests = new TestConditions(cwd, prompt);
			}
			this.checks = new CheckRecorder(cwd, true, (command, revision) => this.tests?.record(command, revision));
		}
	}

	redirect(): void {
		this.checkReply = false;
		this.output = undefined;
		this.tests = undefined;
		this.failure = undefined;
		this.targetWarning = undefined;
	}

	summary(): string {
		return [this.output?.summary, this.tests?.summary()].filter(Boolean).join(" ");
	}

	start(event: ToolExecutionStartEvent): void {
		if (this.checks && !this.tests?.skip) this.failure?.start(event);
		if (event.toolName !== "bash") return;
		this.checks?.start(event.toolCallId, event.args);
		this.verifier?.start(event.toolCallId, event.args);
	}

	observe(event: ToolResultEvent): void {
		this.failure?.observe(event);
		if (!this.task && !event.isError && (event.toolName === "write" || event.toolName === "edit")) {
			const path = event.input.path ?? event.input.file_path;
			if (typeof path !== "string" || path.length > 4096) return;
			const whole = event.toolName === "write" && typeof event.input.content === "string";
			const document = documentEdit(event.input, whole);
			const target = this.output?.target && resolve(this.cwd, this.output.target) === resolve(this.cwd, path);
			const warning = document?.warning ?? (target && whole ? this.output?.check(event.input.content as string) : undefined);
			this.edits.set(event.toolCallId, { path, document: !!document, whole, warning });
		}
		if (event.toolName !== "bash") return;
		this.checks?.observe(event.toolCallId, event.input, event.isError);
		this.verifier?.observe(event.toolCallId, event.input, event.isError);
	}

	finish(event: ToolExecutionEndEvent): void {
		const { toolName, toolCallId, result, isError } = event;
		const edit = this.edits.get(toolCallId);
		this.edits.delete(toolCallId);
		if (!this.task && !isError && !result?.isError && ["edit", "write", "NotebookEdit"].includes(toolName)) {
			this.tests?.edit(edit?.document ? undefined : edit?.path);
			if (edit) {
				const path = resolve(this.cwd, edit.path);
				this.warnings.delete(path);
				if (this.output?.target && path === resolve(this.cwd, this.output.target)) {
					this.sawTarget = edit.whole;
					this.targetWarning = edit.warning;
				} else if (edit.document && edit.warning) this.warnings.set(path, edit.warning);
			}
			if (!edit?.document) {
				if (!this.edited) this.firstEdit = true;
				this.edited = true;
			}
			// Even an ignored file edit invalidates an earlier test in this request.
			if (this.checks?.receipt) {
				this.checks.receipt = undefined;
				this.edited = true;
				this.recovery = "Files changed since the pass. Retest final edits.";
			} else if (this.checks?.hasUnresolvedChecks) this.retryCheck();
			return;
		}
		if (toolName !== "bash") return;
		const outcome = this.checks?.finish(toolCallId, result, isError);
		if (!this.task && outcome === "unresolved") this.retryCheck();
		this.verifier?.finish(toolCallId, result, isError, this.checks?.receipt);
		const task = this.task;
		if (!task || this.problem) return;
		const proof = this.verifier?.result();
		if (task.phase === "execution") {
			task.contract.candidate = proof;
			task.verification = this.checks?.receipt;
			return;
		}
		if (!proof) return;
		const contract = { ...task.contract, baseline: proof };
		this.problem = contractIssue({ ...task, contract });
		if (this.problem) return;
		task.contract = contract;
		try {
			saveComparison(task);
		} catch {
			this.problem = "Could not store the original comparison. Start a fresh check.";
			return;
		}
		task.phase = "execution";
		this.verifier = new ContractRun(task, this.cwd);
		this.checks = new CheckRecorder(this.cwd, true);
	}

	private retryCheck(): void {
		this.recovery = "Earlier test unresolved. Rerun the same check or report it.";
	}

	takeReminder(result?: VisibleResult): string | false {
		const counterexample = this.failure?.take(result);
		const document = !this.documentHintSent && (this.targetWarning ?? this.warnings.values().next().value);
		if (document) this.documentHintSent = true;
		const recovery = !this.recoverySent && this.recovery;
		const missing = this.checks?.receipt && this.tests?.missing(this.checks.receipt.revision);
		const targeted = missing && !this.targetHintSent && this.tests?.hint();
		if (targeted) this.targetHintSent = true;
		const first = this.firstEdit && (this.tests?.hint() ?? "Run a relevant foreground test with a boundary case, or report the gap.");
		const code = !this.tests?.skip && (counterexample || targeted || (!this.checks?.receipt && (recovery || first)));
		if (code && recovery) this.recoverySent = true;
		this.firstEdit = false;
		this.recovery = undefined;
		return [document, code].filter(Boolean).join("\n") || false;
	}

	complete(answer?: () => string | undefined): CodingResult | undefined {
		const reply = this.checkReply || (this.output && !this.output.target) ? answer?.() : undefined;
		const format = this.checkReply ? replyWarning(reply) : undefined;
		const output = this.output?.target
			? this.sawTarget ? this.targetWarning : "Unverified · No complete write observed for the requested output."
			: reply !== undefined ? this.output?.check(reply) : undefined;
		const missing = this.tests?.missing(this.checks?.receipt?.revision);
		const warning = [this.warnings.values().next().value, format ?? output,
			missing && "Unverified · A requested foreground test lacks a matching pass on the final edits."].filter(Boolean).join("\n");
		const code = this.edited || !!this.checks?.attempted;
		if (!code && !this.task && !warning) return;
		return new CodingResult(this.cwd, missing ? undefined : this.checks?.receipt, this.task, this.problem,
			{ warning, code: code && !missing, unresolved: !!this.checks?.hasUnresolvedChecks });
	}
}

class CodingResult {
	constructor(private readonly cwd: string, private readonly receipt: CheckReceipt | undefined,
		private readonly task: Request | undefined, private readonly error: string | undefined,
		private readonly ordinary: { warning: string; code: boolean; unresolved: boolean }) {}

	status(): Result {
		if (this.task) {
			const reason = this.error ?? contractIssue(this.task);
			if (reason || this.task.phase !== "execution") {
				return { message: "Unverified · " + (reason ?? "Missing candidate check."), warning: true };
			}
			return { message: "Verified · " + contractSummary(this.task.contract) };
		}
		const passed = currentReceipt(this.receipt, this.cwd);
		const check = passed ? `Test passed · ${this.receipt!.check} on the current revision. Coverage depends on the test.`
			: this.ordinary.unresolved ? "Unverified · An earlier foreground check is unresolved. Rerun the same check."
			: "Unverified · No passing foreground test on the current revision.";
		const { code, warning } = this.ordinary;
		return { message: [code && check, warning].filter(Boolean).join("\n"), warning: !!warning || !passed };
	}
}

export class CodingVerification {
	private enabled = true;
	private input?: string;
	private armed?: Request;
	private run?: CodingRun;
	private last?: CodingResult;
	private cancelled = false;
	private detected = "";

	constructor(private readonly cwd: string, private readonly inferConditions = true) {}

	command(args: string, idle: boolean): Result {
		const cmd = parseVerifyCommand(args);
		if (cmd.type === "help") return { message: [cmd.reason, help].filter(Boolean).join("\n") };
		if (cmd.type === "status") {
			if (this.armed) return { message: `Armed · ${this.armed.contract.kind} for the next ordinary request.` };
			if (this.run) return { message: "Verification pending for the current request." };
			if (this.cancelled) return { message: "Unverified · Coding request interrupted.", warning: true };
			const status = this.last?.status();
			if (this.detected) return { ...status, message: [status?.message, "Detected · " + this.detected].filter(Boolean).join("\n") };
			return status ?? { message: (this.enabled ? "Automatic feedback on." : "Automatic feedback off.") + "\n" + help };
		}
		if (!idle || this.run) return { message: "Wait for the current request to finish before changing verification.", warning: true };
		this.reset(this.enabled);
		if (cmd.type !== "arm") {
			this.enabled = cmd.type === "on";
			return { message: `Automatic feedback ${cmd.type}. Cleared pending checks.` };
		}
		try {
			const contract = startContract(this.cwd, cmd.kind, cmd.spec, ".catui-harness");
			this.armed = prepare(this.cwd, contract);
			return { message: `Armed · ${cmd.kind}. Send your next coding request normally. Use /verify on to cancel.` };
		} catch (error) {
			return { message: "Could not arm verification. " + (error instanceof Error ? error.message : String(error)), warning: true };
		}
	}

	acceptInput(text: string, source: string): void {
		this.run?.redirect();
		this.input = source === "interactive" || source === "rpc" ? text : undefined;
	}

	begin(prompt: string): string | undefined {
		const direct = this.input !== undefined && this.input === prompt;
		this.input = undefined;
		this.run = undefined;
		if (!direct || (!this.enabled && !this.armed)) return;
		const task = this.armed;
		this.armed = undefined;
		this.cancelled = false;
		this.last = undefined;
		this.detected = "";
		this.run = new CodingRun(this.cwd, task, !task && expectsJson(prompt), this.inferConditions ? prompt : undefined);
		if (task) return codingInstructions(task);
	}

	start(event: ToolExecutionStartEvent): void { this.run?.start(event); }
	observe(event: ToolResultEvent): void { this.run?.observe(event); }
	finish(event: ToolExecutionEndEvent): void { this.run?.finish(event); }
	takeReminder(result?: VisibleResult): string | false { return this.run?.takeReminder(result) ?? false; }

	end(answer?: () => string | undefined): Result | undefined {
		if (!this.run) return;
		this.detected = this.run.summary();
		this.last = this.run.complete(answer);
		this.run = undefined;
		return this.last?.status();
	}

	abort(): void {
		if (this.run) this.cancelled = true;
		this.run = undefined;
		this.input = undefined;
	}

	reset(enabled = true): void {
		this.detected = "";
		this.enabled = enabled;
		this.input = undefined;
		this.run = undefined;
		this.armed = undefined;
		this.last = undefined;
		this.cancelled = false;
	}
}
