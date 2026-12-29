/**
 * [WHO]: VerificationTask, ContractState, pinned specs, runner setup and revision-bound proof validation
 * [FROM]: Node filesystem and crypto, packaged runner.mjs and shared check receipts
 * [TO]: Grub and ordinary coding requests, persistence and status views
 * [HERE]: extensions/builtin/grub/verification/verification.ts - frozen behavior contracts
 */
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { currentReceipt, workspaceRevision } from "../../../shared/check-receipt.js";
import type { GrubTaskState } from "../grub-types.js";

export const contractKinds = ["bugfix", "feature", "refactor", "checks"] as const;
export type ContractKind = typeof contractKinds[number];
export type Phase = "baseline" | "candidate";

export type VerificationTask = Pick<GrubTaskState, "id" | "harnessDirectory" | "contract" | "phase" | "verification"> & {
	ordinary?: true;
};

function taskRoot(task: VerificationTask): string {
	return task.ordinary ? ".catui-harness" : ".grub";
}

interface Report {
	kind?: ContractKind;
	phase: Phase;
	corpus: string;
	count: number;
	failed: number;
	mutants: number;
	holdout: number;
}

export interface Proof extends Report {
	spec: string;
	revision: string;
	toolCallId: string;
}

export interface ContractState {
	kind: ContractKind;
	source?: { path: string; digest: string };
	initial: string;
	baseline?: Proof;
	candidate?: Proof;
}

const digest = (value: unknown): value is string => typeof value === "string" && /^[a-f0-9]{64}$/.test(value);

export function validReport(r: Report, phase: Phase, kind: ContractKind): boolean {
	if (r?.phase !== phase || (r.kind === undefined ? "bugfix" : r.kind) !== kind || !digest(r.corpus) ||
		!Number.isInteger(r.count) || r.count < 8 || r.count > 1000 || !Number.isInteger(r.failed)) return false;
	const extra = Math.ceil(r.count / 4);
	if (kind === "refactor") return r.mutants === 0 && r.failed === 0 && r.holdout === extra;
	if (!Number.isInteger(r.mutants) || r.mutants < 2 || r.mutants > 5) return false;
	if (phase === "candidate") return r.failed === 0 && r.holdout === extra;
	if (r.holdout !== 0 || r.failed < 0 || r.failed > r.count) return false;
	return kind === "checks" || (r.failed > 0 && (kind === "feature" || r.failed < r.count));
}

function validProof(proof: Proof, phase: Phase, kind: ContractKind): boolean {
	return validReport(proof, phase, kind) && digest(proof.spec) && digest(proof.revision) &&
		typeof proof.toolCallId === "string" && proof.toolCallId.length > 0 && proof.toolCallId.length <= 512;
}

function sameContract(base: Proof, next: Proof): boolean {
	return next.revision !== base.revision && next.spec === base.spec && next.corpus === base.corpus &&
		next.count === base.count && next.mutants === base.mutants;
}

export function validContract(value: unknown, execution: boolean): boolean {
	const state = value as ContractState;
	if (!digest(state?.initial) || !contractKinds.includes(state.kind)) return false;
	const { kind, source, baseline, candidate } = state;
	if (source !== undefined && (!projectPath(source?.path) || !digest(source.digest))) return false;
	if (baseline === undefined) return !execution && candidate === undefined;
	return validProof(baseline, "baseline", kind) && baseline.revision === state.initial &&
		(candidate === undefined || (execution && validProof(candidate, "candidate", kind) && sameContract(baseline, candidate)));
}

function projectPath(path: unknown): path is string {
	return typeof path === "string" && path.length <= 1024 && path.endsWith(".mjs") &&
		!/[\\:\x00-\x1f\x7f]/.test(path) && path.split("/").every(part =>
			!!part && ![".", "..", ".git", ".grub", ".catui", ".catui-harness", "node_modules"].includes(part.toLowerCase()));
}

function projectDigest(root: string, file: string): string {
	if (!projectPath(file)) throw new Error("Use a relative project .mjs file outside harness metadata.");
	const location = join(realpathSync(root), file);
	if (realpathSync(location) !== location) throw new Error("Project spec paths cannot contain symbolic links.");
	return createHash("sha256").update(smallFile(location)).digest("hex");
}

export function startContract(cwd: string, kind: ContractKind, spec?: string, root: ".grub" | ".catui-harness" = ".grub"): ContractState {
	const metadata = lstatSync(join(cwd, root), { throwIfNoEntry: false });
	if (metadata && !metadata.isDirectory()) throw new Error(`Expected a local ${root} directory for verification.`);
	if (!contractKinds.includes(kind)) throw new Error("Unsupported verification mode.");
	const path = spec?.replace(/^\.\//, "");
	const source = path === undefined ? undefined : { path, digest: projectDigest(cwd, path) };
	const initial = workspaceRevision(cwd);
	if (!initial) throw new Error("Cannot identify the initial workspace revision for verification.");
	return { kind, initial, source };
}

function runner(): Buffer {
	return readFileSync(new URL("./runner.mjs", import.meta.url));
}

function taskDirectory(task: VerificationTask): string {
	const root = realpathSync(dirname(dirname(task.harnessDirectory)));
	const dir = realpathSync(task.harnessDirectory);
	if (!/^[a-f0-9]{8}$/.test(task.id) || dir !== join(root, taskRoot(task), task.id)) {
		throw new Error("Invalid verification task directory.");
	}
	return dir;
}

function smallFile(path: string): Buffer {
	const stat = lstatSync(path);
	if (!stat.isFile() || stat.nlink !== 1 || stat.size < 1 || stat.size > 128 * 1024) {
		throw new Error("Expected a regular verifier file up to 128 KiB.");
	}
	return readFileSync(path);
}

function filename(phase: Phase, kind: ContractKind): string {
	return kind === "bugfix" ? phase + ".mjs" : phase + "-" + kind + ".mjs";
}

function artifacts(task: VerificationTask, dir: string): Map<string, Buffer> {
	const { kind, source } = task.contract!;
	const bytes = runner();
	const files = new Map([[filename("baseline", kind), bytes], [filename("candidate", kind), bytes]]);
	if (source) {
		if (projectDigest(dirname(dirname(dir)), source.path) !== source.digest) throw new Error("Project spec changed. Restore the original before resuming.");
		const path = source.path.split("/").map(encodeURIComponent).join("/");
		files.set("spec.mjs", Buffer.from(`export * from "../../${path}";\n`));
	}
	return files;
}

export function installRunners(task: VerificationTask): void {
	const dir = taskDirectory(task);
	for (const [name, bytes] of artifacts(task, dir)) {
		const path = join(dir, name);
		if (!lstatSync(path, { throwIfNoEntry: false })) writeFileSync(path, bytes, { flag: "wx", mode: 0o600 });
		else if (!smallFile(path).equals(bytes)) throw new Error("Grub verifier runner changed. Start a new task.");
	}
}

/** Ordinary requests have no saved Grub state. Store only the comparison reference the runner needs. */
export function saveComparison(task: VerificationTask): void {
	const baseline = task.contract?.baseline;
	if (!task.ordinary || baseline?.kind !== "refactor") return;
	const contract = { kind: "refactor", baseline: { kind: "refactor", phase: "baseline", corpus: baseline.corpus } };
	writeFileSync(join(taskDirectory(task), "state.json"), JSON.stringify({ task: { contract } }), { flag: "wx", mode: 0o600 });
}

export function specHash(task: VerificationTask): string | undefined {
	try {
		const dir = taskDirectory(task);
		for (const [name, bytes] of artifacts(task, dir)) {
			if (!smallFile(join(dir, name)).equals(bytes)) return;
		}
		return createHash("sha256").update(task.contract?.source?.digest ?? "").update(smallFile(join(dir, "spec.mjs"))).digest("hex");
	} catch {
		return;
	}
}

export function verificationCommand(id: string, phase: Phase, tsx = false, kind: ContractKind = "bugfix", root = ".grub"): string {
	return `node --test${tsx ? " --import tsx" : ""} --test-reporter=tap ${root}/${id}/${filename(phase, kind)}`;
}

export function taskCommand(task: VerificationTask, phase: Phase, tsx = false): string {
	return verificationCommand(task.id, phase, tsx, task.contract!.kind, taskRoot(task));
}

export function contractIssue(task: VerificationTask): string | undefined {
	const state = task.contract;
	if (!state) return;
	const root = dirname(dirname(task.harnessDirectory));
	const initial = task.phase === "initializer";
	const proof = initial ? state.baseline : state.candidate;
	const phase = initial ? "baseline" : "candidate";
	if (state.baseline || state.source) {
		const spec = specHash(task);
		if (!spec || (state.baseline && state.baseline.spec !== spec)) {
			return "Verifier files changed. Restore the exact frozen specification and runners.";
		}
	}
	if (initial && workspaceRevision(root) !== state.initial) {
		return "The source changed before baseline verification. Restore the original revision before verification.";
	}
	if (!proof) {
		return `Missing valid ${phase} proof. Run ${taskCommand(task, phase)} on the ${initial ? "unchanged original" : "updated"} workspace. Add --import tsx after --test for TypeScript.`;
	}
	if (!validContract(state, !initial)) {
		if (!initial && proof.revision === state.initial) return "The candidate must change the original source revision.";
		return "The verification inputs, expected results or run details diverged from the frozen baseline.";
	}
	if (!initial && (task.verification?.kind !== "test" || task.verification.toolCallId !== proof.toolCallId ||
		task.verification.revision !== proof.revision || !currentReceipt(task.verification, root))) {
		return "Run the frozen candidate verifier again on the final revision after all edits and failed checks.";
	}
}

export function contractSummary(state: ContractState): string {
	const { kind, baseline, candidate } = state;
	const label = { bugfix: "Bug repair", feature: "New behavior", refactor: "Behavior preservation", checks: "Project checks" }[kind];
	if (!baseline) return label + " · waiting for baseline verification";
	if (kind === "refactor") return `${label} · ${baseline.count + baseline.holdout} observations ${candidate ? "matched" : "frozen"}`;
	const result = candidate ? ` · ${candidate.count} candidate cases and ${candidate.holdout} fresh cases passed` : "";
	return `${label} · ${baseline.failed}/${baseline.count} baseline mismatches · ${baseline.mutants} mutants detected${result}`;
}
