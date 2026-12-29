/**
 * [WHO]: ContractRun observes policy-specific verifier commands for one Grub dispatch or coding phase
 * [FROM]: Foreground check recorder, effective Bash arguments and local verifier files
 * [TO]: Grub extension tool events and controller transitions
 * [HERE]: extensions/builtin/grub/verification/observation.ts - no shell invocation
 */
import { CheckRecorder } from "../../../shared/check-receipt.js";
import { specHash, validReport, taskCommand, type VerificationTask, type ContractKind, type Phase, type Proof } from "./verification.js";

function reportFrom(result: unknown, phase: Phase, kind: ContractKind) {
	const content = (result as { content?: unknown })?.content;
	if (!Array.isArray(content)) return;
	const output = content.filter(p => p?.type === "text" && typeof p.text === "string").map(p => p.text).join("\n");
	const lines = output.split(/\r?\n/).filter(line => line.startsWith("# GRUB_PROOF "));
	if (lines.length !== 1 || lines[0].length > 512 || !/^# pass 1$/m.test(output) || !/^# fail 0$/m.test(output)) return;
	try {
		const record = JSON.parse(lines[0].slice("# GRUB_PROOF ".length));
		if (!validReport(record, phase, kind)) return;
		const { corpus, count, failed, mutants, holdout } = record;
		return { kind, phase, corpus, count, failed, mutants, holdout };
	} catch {
		return;
	}
}

/** The command, effective tool input, real exit and both file snapshots must agree. */
export class ContractRun {
	private readonly phase: Phase;
	private readonly baselineChecks?: CheckRecorder;
	private readonly pending = new Map<string, { command: string; spec: string; observed?: boolean }>();
	private proof?: Proof;

	constructor(private readonly task: VerificationTask, cwd: string) {
		this.phase = task.phase === "initializer" ? "baseline" : "candidate";
		// Execution already has a recorder for all tests. During setup only
		// observe the verifier, since unrelated project tests may still be red.
		if (this.phase === "baseline") this.baselineChecks = new CheckRecorder(cwd);
	}

	start(id: string, args: unknown): void {
		const { command, run_in_background, task_id } = (args ?? {}) as Record<string, unknown>;
		if (typeof command !== "string" || run_in_background || task_id || ![false, true].some(tsx =>
			command === taskCommand(this.task, this.phase, tsx))) return;
		this.proof = undefined;
		const spec = specHash(this.task);
		if (!spec || this.pending.has(id)) return;
		this.pending.set(id, { command, spec });
		this.baselineChecks?.start(id, args);
	}

	observe(id: string, input: Record<string, unknown>, isError: boolean): void {
		const call = this.pending.get(id);
		if (call) call.observed = !isError && !input.run_in_background && !input.task_id && input.command === call.command;
	}

	finish(id: string, result: unknown, isError: boolean, executionCheck?: CheckRecorder["receipt"]): void {
		const call = this.pending.get(id);
		if (!call) return;
		this.pending.delete(id);
		this.baselineChecks?.finish(id, result, isError || !call.observed);
		if (!call.observed || isError) return;
		const check = this.baselineChecks?.receipt ?? executionCheck;
		const report = reportFrom(result, this.phase, this.task.contract!.kind);
		if (!check || check.toolCallId !== id || !report || call.spec !== specHash(this.task)) return;
		this.proof = { ...report, spec: call.spec, revision: check.revision, toolCallId: id };
	}

	result(): Proof | undefined {
		return this.pending.size ? undefined : this.proof;
	}
}
