/**
 * [WHO]: Behavior examples and instructions for checklist, focused and ordinary requests
 * [FROM]: Local task state and exact Bash command contract
 * [TO]: Grub dispatch and explicitly armed ordinary coding requests
 * [HERE]: extensions/builtin/grub/verification/prompts.ts - no ordinary-task prompt overhead
 */
import type { GrubTaskState } from "../grub-types.js";
import { contractSummary, taskCommand, type VerificationTask } from "./verification.js";

export function contractSystem(task: GrubTaskState): string {
	const setup = task.phase === "initializer";
	return [
		setup ? "You are the verifier author. Establish a baseline before anyone edits the product."
			: task.contract?.kind === "bugfix" ? "You are the repairer. Fix the cause using the frozen specification and the smallest reported counterexample."
			: "Implement only the requested change. Keep the frozen verification contract intact.",
		"Never change existing tests, Grub runners, state, dependencies or git history. Use only permitted tools. Do not commit.",
		"Use foreground Bash from the project root. Inspect errors, then rerun the exact command after correcting them.",
		"End each turn with one single-line HTML comment containing valid JSON. For another turn use",
		'<!-- <loop-state>{"status":"continue","summary":"what you verified","nextStep":"next action"}</loop-state> -->',
		"Use blocked with a summary for an unresolved blocker. Use complete with a summary only after final verification.",
		task.locale === "zh" ? "Write user-facing summaries in Chinese." : "Write user-facing summaries in English.",
	].join("\n");
}

const table = `Import real code via ../../ and export only:
- actual(input) calls real code and returns a small deterministic JSON result. Normalize exceptions and volatile fields.
- cases is a table of 2+ rows [input, expected, wrongA, wrongB]. Derive expected independently. Last columns describe two plausible mistakes (mutants). Across rows, all three output columns must differ from each other.
Example for counting unique values:
export const cases = [[["$id","$id"],1,2,1],[["$id","b"],2,2,1]];
Grub expands $id inside string values to a fresh identifier and the exact string "$n" to a positive integer. Use a placeholder in real inputs to vary behavior. Keep rows JSON-safe. Grub generates 1000 checks and 250 extra checks.`;

const before = "Do not edit project files or feature-list.json. Write only spec.mjs and progress-log.md in the task directory.";
const after = "End with continue after the baseline succeeds.";
export const templateInstructions = `${before} ${table} ${after}`;

const observations = `Import real code via ../../ and export actual(input) plus inputs, an array of 2+ JSON input patterns. Example for unique counts: [["$id","$id"],["$id","b"]]. Grub varies $id inside strings and replaces the exact string "$n" with a positive integer. Or export generate(index, random) instead of inputs.
Use realistic boundary inputs from tests and API contracts. Call the real implementation and project to deterministic JSON. Exclude clocks and volatile identifiers. Do not write expected outputs or mutants. Grub records the original outputs, requires at least two distinct results, and repeats observations.`;

function specInstructions(task: VerificationTask): string {
	const { kind, source } = task.contract!;
	if (source) return `Use the pinned project spec ${JSON.stringify(source.path)} via the installed spec.mjs. Inspect it before running. Do not change the spec or adapter.`;
	return kind === "refactor" ? observations : table;
}

function commands(task: VerificationTask, phase: "baseline" | "candidate"): string {
	return `Run exactly: ${taskCommand(task, phase)}\nFor TypeScript with local tsx use instead: ${taskCommand(task, phase, true)}`;
}

function policy(task: VerificationTask): string {
	switch (task.contract!.kind) {
		case "bugfix": return "Include a regression and a passing control.";
		case "feature": return "Show at least one unmet expectation. All cases may fail on the original. For a new API, explicitly represent only its absence as a JSON value. Never hide unexpected errors.";
		case "checks": return "Cover the requested behavior and important existing behavior. The original may already pass some or all examples.";
		case "refactor": return "Preserve the original observations.";
	}
}

export function checklistInstructions(task: GrubTaskState): string {
	const setup = task.phase === "initializer";
	return [
		contractSummary(task.contract!),
		setup ? "Keep the normal multi-item checklist. Before changing any project files, establish a baseline in the task directory. " +
			(task.contract!.source ? "" : "Write spec.mjs there. ") + policy(task) + "\n" + specInstructions(task)
			: "Keep spec.mjs, its project spec and both runners frozen. Run relevant tests for each newly passing item. When all items pass, run the candidate last before completion. Repair any failures and rerun even if every item is already marked passing.",
		commands(task, setup ? "baseline" : "candidate"),
	].join("\n");
}

export function codingInstructions(task: VerificationTask): string {
	return [
		"Verify this request in one normal coding session. Use foreground Bash from the project root. Do not modify verification runners or state.",
		`Verification directory: .catui-harness/${task.id}/`,
		"Before editing project files, " + (task.contract!.source ? "inspect the supplied specification." : "write only spec.mjs in the verification directory."),
		specInstructions(task), policy(task),
		"Establish the original behavior first. Resolve any verifier setup errors before changing the product.",
		commands(task, "baseline"),
		"Once the baseline passes, keep the spec frozen. Implement the request, run project tests, then run the candidate last. Rerun after edits. If any required step fails, report the unmet check.",
		commands(task, "candidate"),
	].join("\n");
}

export function contractPrompt(task: GrubTaskState): string {
	const setup = task.phase === "initializer";
	const phase = setup ? "baseline" : "candidate";
	return [
		`Goal: ${task.goal}`,
		`Task directory: .grub/${task.id}/`,
		contractSummary(task.contract!),
		setup && policy(task),
		setup ? (task.contract!.source ? `${specInstructions(task)} Do not change the checklist or project. Append progress-log.md. ${after}`
			: `${before} ${specInstructions(task)} ${after}`)
			: `Read the frozen spec.mjs and feature-list.json. Do not change spec.mjs or weaken its imports. Update production code and run relevant project tests. Run the candidate verifier last. It checks public and additional inputs against the frozen contract. If it fails, repair and rerun. Only when green, set passes=true and specific evidence on the single item in feature-list.json. Leave all other fields intact. Append progress-log.md and report complete.`,
		commands(task, phase),
		task.lastError || task.lastDecision?.nextStep,
	].filter(Boolean).join("\n");
}
