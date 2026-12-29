/**
 * [WHO]: RepairTrace learns ordered repairs, reports the next step and warns before repeated hazards
 * [FROM]: Bounded workspace keys, verified foreground checks and local diagnostic concepts
 * [TO]: NanoMem adaptive advisor and its validated local repair store
 * [HERE]: packages/mem-core/src/adaptive/trace.ts
 */
import { createHash } from "node:crypto";
import { basename } from "node:path";
import { fileStamp, freshnessCheck, textKeys, workspaceFile, type MemoryTriggers } from "../event-signals.js";
import { checkIdentity, matchesTarget, testBase, verificationName, verifiedCheck, type CheckResult } from "./check.js";
import { guidance, meaning } from "./semantics.js";

const changes = {
	"guard missing values": /\?\.|\?\?|[!=]==?\s*(?:null|undefined)\b/,
	"await completion": /\bawait\b/,
	"fix module resolution": /\b(?:import|require|from)\b/,
	"expose a symbol": /\bexport\b/,
	"narrow the type": /\b(?:typeof|instanceof|satisfies)\b/,
	"normalize input": /\.(?:trim|toLowerCase|toUpperCase|normalize)\(/,
	"check a boundary": /(?:<=|>=|===|!==|[<>]\s*\d)/,
	"handle an exception": /\b(?:try|catch|throw)\b/,
};
type Step = { tool: "read" | "edit" | "write"; path: string; change?: keyof typeof changes; undo?: string };

/** Ordered actions between a failed check and its successful rerun. No executable patch or arguments. */
export interface RepairCase extends MemoryTriggers {
	id: string;
	diagnosis: string;
	check: string;
	checkId: string;
	steps: Step[];
	hazard?: string;
}

type Action = Step & { symbols: string[]; signature?: string };
type Attempt = {
	check: CheckResult;
	diagnosis: string;
	errors: string[];
	symbols: string[];
	paths: string[];
	actions: Action[];
	previous?: Action;
};
type Args = Record<string, unknown>;
const digest = (value: unknown) => createHash("sha256").update(JSON.stringify(value)).digest("hex").slice(0, 24);
const validHash = (value: unknown) => typeof value === "string" && /^[a-f0-9]{24}$/.test(value);
const validPath = (value: unknown): value is string => typeof value === "string" && value.length <= 240
	&& /^[\p{L}\p{N}_.@+/-]+$/u.test(value) && workspaceFile("/", value) === value;
const fields = (keys: string[], prefix: string) => keys.filter(key => key.startsWith(prefix)).map(key => key.slice(prefix.length));

function identity(row: Omit<RepairCase, "id">) {
	const sequence = row.steps.map(step => [step.tool, step.path, step.change]);
	return "repair:" + digest([row.diagnosis, row.errors, row.symbols, row.checkId, sequence]);
}

/** Only closed labels and well-formed workspace metadata reach prompt rendering. */
export function isRepairCase(value: unknown): value is RepairCase {
	if (!value || typeof value !== "object") return false;
	const row = value as RepairCase;
	const token = (item: unknown, prefix: string) => typeof item === "string" && item.length <= 64
		&& textKeys(item, "/").includes(prefix + item);
	if (!Array.isArray(row.errors) || row.errors.length > 6 || !row.errors.every(x => token(x, "error:"))
		|| !Array.isArray(row.symbols) || row.symbols.length > 8 || !row.symbols.every(x => token(x, "symbol:"))
		|| !Array.isArray(row.files) || !row.files.length || row.files.length > 4
		|| !row.files.every(f => validPath(f?.path) && typeof f.stamp === "string" && /^\d+\/\d+(\.\d+)?$/.test(f.stamp))
		|| typeof row.diagnosis !== "string" || !(guidance(row.diagnosis) || (row.diagnosis === "unclassified" && row.errors.length))
		|| !row.check || verificationName(row.check) !== row.check || typeof row.checkId !== "string" || !/^[a-f0-9]{64}$/.test(row.checkId)
		|| (row.hazard !== undefined && !validHash(row.hazard))) return false;
	return Array.isArray(row.steps) && row.steps.length <= 8 && row.steps.some(s => s?.tool === "edit" || s?.tool === "write")
		&& row.steps.every(step => step && ["read", "edit", "write"].includes(step.tool)
			&& row.files.some(file => file.path === step.path)
			&& (step.change === undefined || (typeof step.change === "string" && Object.hasOwn(changes, step.change)))
			&& (step.undo === undefined || validHash(step.undo))) && row.id === identity(row);
}

function actionFor(root: string, tool: string, args: Args): Action | undefined {
	const path = workspaceFile(root, args.path ?? args.file_path ?? args.file);
	if (!validPath(path)) return;
	if (tool === "read") return { tool, path, symbols: [] };
	if (tool !== "edit" && tool !== "write") return;
	const before = args.oldText ?? args.old_string;
	const after = args.newText ?? args.new_string ?? args.content;
	if (typeof after !== "string" || after === before) return;
	const old = typeof before === "string" ? before : "";
	if (old.length + after.length > 524288) return;
	const signature = digest([tool, path, old, after]);
	const undo = tool === "edit" && typeof before === "string" ? digest([tool, path, after, old]) : undefined;
	const symbols = fields(textKeys(old + "\n" + after, root), "symbol:").slice(0, 16);
	const change = (Object.keys(changes) as (keyof typeof changes)[]).find(kind =>
		changes[kind].test(after) && !changes[kind].test(old));
	return { tool, path, symbols, change, signature, undo };
}

function relatedPath(paths: string[], edited: string) {
	return paths.some(path => path === edited || (path === basename(path) && path === basename(edited))
		|| (testBase(path) !== basename(path) && testBase(path) === testBase(edited)));
}

function matchesFailure(attempt: Attempt, action: Action) {
	const { paths, symbols, check } = attempt;
	if (!matchesTarget(check, action.path)) return false;
	if (relatedPath(paths, action.path)) return true;
	if (symbols.some(name => action.symbols.includes(name))) return true;
	return !paths.length && check.targets.length > 0;
}

function diagnosisFor(root: string, check: CheckResult, text: string, previous?: Action): Attempt | undefined {
	const keys = textKeys(text, root);
	const errors = fields(keys, "error:").filter(code => !/secret|token|password|credential|api_?key/i.test(code)).slice(0, 6);
	const diagnosis = meaning(text).concepts.find(id => guidance(id)) ?? "unclassified";
	if (diagnosis === "unclassified" && !errors.length) return;
	return {
		check, diagnosis, errors, actions: [], previous,
		symbols: fields(keys, "symbol:").filter(x => !errors.includes(x)),
		paths: fields(keys, "file:").filter(validPath),
	};
}

function attributableEdits(attempt: Attempt) {
	const edits = attempt.actions.filter(a => a.tool !== "read");
	if (!edits.length || !edits.every(a => matchesFailure(attempt, a))) return;
	if (edits.some(a => a.undo && edits.some(b => a.undo === b.signature))) return;
	if (new Set(edits.map(a => a.path)).size <= 4) return edits;
}

async function verifiedRepair(root: string, attempt: Attempt, edits: Action[]): Promise<RepairCase | undefined> {
	const { actions, previous, check, diagnosis, errors } = attempt;
	const paths = [...new Set(edits.map(a => a.path))];
	const steps = actions.filter(a => paths.includes(a.path)).map(({ tool, path, change, undo }) => ({ tool, path, change, undo }));
	const symbols = attempt.symbols.filter(x => edits.some(a => a.symbols.includes(x))).slice(0, 8);
	const hazard = previous && paths.includes(previous.path) && !edits.some(a => a.signature === previous.signature)
		? previous.signature : undefined;
	const files = await Promise.all(paths.map(async path => ({ path, stamp: await fileStamp(root, path) })));
	const row = { files, errors, symbols, steps, check: check.name, checkId: check.id, diagnosis, hazard };
	const record = { ...row, id: identity(row) };
	if (isRepairCase(record)) return record;
}

export class RepairTrace {
	private pending?: Attempt;
	private previous?: Action;
	private completed: { checkId: string; paths: string[]; record: Promise<RepairCase | undefined> }[] = [];
	private checks = new Map<string, boolean | undefined>();
	private attempts = new Map<string, string>();
	private history: (Action | CheckResult)[] = [];
	private invalid = false;

	constructor(private root: string) {}

	observe(tool: string, args: Args, failed: boolean, text: string, exitCode?: number) {
		if (this.invalid) return;
		if (this.history.length >= 64) {
			this.invalid = true;
			return;
		}
		if (tool === "bash") {
			const check = verifiedCheck(args, failed, text, exitCode);
			if (!check) {
				// Shell effects outside the verified sequence are not attributable.
				this.pending = undefined;
				this.previous = undefined;
				return;
			}
			if (!check.passed || !this.checked(check.id)) this.attempts.delete(check.id);
			if (!check.passed) this.completed = this.completed.filter(old => old.checkId !== check.id);
			this.history.push(check);
			this.checks.set(check.id, check.passed);
			const next = check.passed ? undefined : diagnosisFor(this.root, check, text.slice(-8192), this.previous);
			if (this.pending?.check.id === check.id) {
				const attempt = this.pending;
				const edits = attributableEdits(attempt);
				if (edits && check.passed) {
					this.completed.push({
						checkId: check.id, paths: edits.map(a => a.path), record: verifiedRepair(this.root, attempt, edits),
					});
					this.attempts.set(check.id, attempt.diagnosis);
				} else if (edits && next && next.diagnosis === attempt.diagnosis && edits.every(a => matchesFailure(next, a))) {
					this.attempts.set(check.id, attempt.diagnosis);
				}
			}
			if (!check.passed || this.pending?.check.id === check.id) this.pending = next;
			this.previous = undefined;
			return;
		}
		if (failed) return;
		const action = actionFor(this.root, tool, args);
		if (tool === "edit" || tool === "write") {
			// Further changes invalidate the old validation on this revision.
			this.attempts.clear();
			for (const [id, passed] of this.checks) {
				if (passed) this.checks.delete(id);
				else this.checks.set(id, undefined);
			}
			this.previous = action;
			if (!action) {
				this.completed = [];
				this.pending = undefined;
				return;
			}
			this.completed = this.completed.filter(old => !old.paths.includes(action.path));
		}
		if (!action) return;
		this.history.push(action);
		if (this.pending) {
			if (this.pending.actions.length >= 8) this.pending = undefined;
			else this.pending.actions.push(action);
		}
	}

	get checkCount(): number {
		return this.history.filter(item => "passed" in item).length;
	}

	checked(id: string): boolean | undefined {
		if (!this.invalid) return this.checks.get(id);
	}

	/** Attribute a diagnosis only after a matching edit and its own verification. */
	attempted(concept: string): boolean | undefined {
		const results = [...this.attempts].filter(([, id]) => id === concept).map(([id]) => this.checked(id));
		if (results.every(result => result === results[0])) return results[0];
	}

	/** A later unrelated success cannot clear an unresolved failure. */
	outcome(): boolean | undefined {
		if (this.invalid || !this.checks.size) return;
		const checks = [...this.checks.values()];
		if (checks.includes(false)) return false;
		if (!checks.includes(undefined)) return true;
	}

	keys() {
		const keys = new Set<string>();
		for (const name of this.pending?.errors ?? []) keys.add("error:" + name);
		for (const path of this.pending?.paths ?? []) keys.add("file:" + path);
		for (const item of this.history.slice(-8).reverse()) {
			if ("path" in item) keys.add("file:" + item.path);
		}
		for (const name of this.pending?.symbols ?? []) keys.add("symbol:" + name);
		return [...keys].slice(0, 32);
	}

	async finish(): Promise<RepairCase[]> {
		if (this.outcome() !== true) return [];
		const fresh = freshnessCheck(this.root);
		const records: RepairCase[] = [];
		for (const item of this.completed) {
			const record = await item.record;
			if (record && await fresh(record.files)) records.push(record);
		}
		return records;
	}

	/** Advance on matching steps only. A fresh failure restarts the sequence. */
	suggest(record: RepairCase): string | undefined {
		let index = 0;
		for (const item of this.history) {
			if ("passed" in item) {
				if (item.id === record.checkId) index = item.passed ? -1 : 0;
				continue;
			}
			const step = record.steps[index];
			if (step?.tool === item.tool && step.path === item.path && (!step.change || step.change === item.change)) index++;
		}
		if (index < 0) return;
		const signal = record.errors[0] ?? record.diagnosis;
		const hint = guidance(record.diagnosis);
		const cause = hint
			? "Possible cause " + record.diagnosis + ". " + hint
			: "Cause uncertain. Review the matching failure site.";
		const steps = record.steps.slice(index).map(s => s.tool + " " + s.path + (s.change ? " (" + s.change + ")" : ""));
		steps.push("rerun " + record.check + " (previously passed)");
		return signal + " failed. " + cause +
			" Next " + (index + 1) + "/" + (record.steps.length + 1) + " · " + steps.join(" → ");
	}

	/** Compute a single proposal fingerprint even when many stored cases touch the same file. */
	predictor(tool: string, args: Args): (record: RepairCase) => string | undefined {
		if (tool === "bash") {
			const pending = this.pending;
			if (this.invalid || !pending || checkIdentity(args)?.id !== pending.check.id
				|| pending.actions.some(item => item.tool !== "read")) return () => undefined;
			return record => {
				if (record.checkId !== pending.check.id || record.diagnosis !== pending.diagnosis) return;
				if (!record.files.some(file => relatedPath(pending.paths, file.path))
					&& !record.symbols.some(symbol => pending.symbols.includes(symbol))) return;
				// An experimental holdout may have withheld the repair steps.
				return "This check just failed and no corrective edit was observed. It may fail again.";
			};
		}
		const action = actionFor(this.root, tool, args);
		if (!action?.signature) return () => undefined;
		return record => {
			const undo = record.steps.some(step => step.undo === action.signature);
			if (!undo && record.hazard !== action.signature) return;
			return (undo ? "This edit reverses a verified repair" : "This repeats a change followed by failure")
				+ " in " + action.path + " (" + (record.errors[0] ?? record.diagnosis) + "). "
				+ (guidance(record.diagnosis) ?? "Review the previous failure.") + " Recheck with " + record.check + ".";
		};
	}

	predict(record: RepairCase, tool: string, args: Args): string | undefined {
		return this.predictor(tool, args)(record);
	}
}
