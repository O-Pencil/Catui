/**
 * [WHO]: Request-local repair suggestions, warnings, opt-in transfer and outcome attribution
 * [FROM]: Scoped learning store, repair trace, source checks and randomized intervention
 * [TO]: NanoMem extension hooks and EventRecall
 * [HERE]: packages/mem-core/src/adaptive/advisor.ts
 */
import { freshnessCheck, textKeys } from "../event-signals.js";
import { Experiment } from "./experiment.js";
import { contextFor, loadLearning, recordOutcomes, transferred, weightFor, type Learning } from "./learning.js";
import { guidance, meaning } from "./semantics.js";
import { RepairTrace } from "./trace.js";

export type Advice = { id: string; text: string; reason: "repair" | "transfer" };

export class AdaptiveAdvisor {
	readonly trace: RepairTrace;
	readonly experiment: Experiment;
	private sent = new Map<string, string>();
	private delivered = new Set<string>();
	private prompted: string[];
	private concepts: string[];
	private warned = new Set<string>();
	private edited = new Map<string, Set<string>>();
	private assignedAt?: number;

	private constructor(private dir: string, private root: string, private prompt: string,
		readonly state: Learning, private share: boolean, private peers: Set<string>, experiment: boolean) {
		this.trace = new RepairTrace(root);
		this.experiment = new Experiment(experiment);
		this.prompted = textKeys(prompt, root);
		this.concepts = meaning(prompt).concepts;
	}

	static async open(dir: string, root: string, prompt: string, policy: { readOnly: boolean; share: boolean; experiment: boolean }) {
		const [state, peers] = await Promise.all([loadLearning(dir, root),
			policy.share ? transferred(dir, root) : new Set<string>()]);
		return new AdaptiveAdvisor(dir, root, prompt, state, policy.share, peers, !policy.readOnly && policy.experiment);
	}

	async warning(tool: string, args: Record<string, unknown>) {
		if (tool !== "edit" && tool !== "write" && tool !== "bash") return;
		if (!this.state.solved.length) return;
		const fresh = freshnessCheck(this.root);
		const predict = this.trace.predictor(tool, args);
		for (const { record } of this.state.solved) {
			if (this.warned.has(record.id) || (tool !== "bash" && !record.files.some(f => f.path === args.path))) continue;
			const text = predict(record);
			if (!text || !await fresh(record.files) || this.warned.has(record.id)) continue;
			this.warned.add(record.id);
			return { id: record.id, text };
		}
	}

	observe(tool: string, args: Record<string, unknown>, failed: boolean, text: string, exitCode?: number) {
		this.trace.observe(tool, args, failed, text, exitCode);
		if (failed) this.concepts = meaning(text).concepts;
		if (!failed && (tool === "edit" || tool === "write") && typeof args.path === "string") {
			for (const id of this.delivered) this.edited.get(id)?.add(args.path);
		}
	}

	async next(): Promise<Advice | undefined> {
		if (!this.state.solved.length && !this.peers.size) return;
		const keys = new Set([...this.prompted, ...this.trace.keys()]);
		const context = contextFor(this.prompt);
		const local = this.state.solved.map(({record, successes}) => {
			const exact = Number(record.files.some(f => keys.has("file:" + f.path))) * 4
				+ Number(record.errors.some(e => keys.has("error:" + e))) * 3
				+ Number(record.symbols.some(s => keys.has("symbol:" + s))) * 2;
			const relevant = exact + Number(this.concepts.includes(record.diagnosis)) * 2;
			const support = Math.min(0.8, (successes - 1) / 5);
			return {record, score: relevant ? relevant + support + weightFor(this.state, context, "repair") : 0};
		}).filter(s => s.score >= 1.5).sort((a, b) => b.score - a.score);
		const fresh = freshnessCheck(this.root);
		for (const {record} of local.slice(0, 3)) {
			const files = record.files.filter(f => !this.edited.get(record.id)?.has(f.path));
			if (!await fresh(files)) continue;
			// A shared diagnostic alone cannot choose between equally supported locations.
			if (!record.files.some(f => keys.has("file:" + f.path)) && local[0]?.score === local[1]?.score) break;
			const suggestion = this.trace.suggest(record);
			if (!suggestion) continue;
			const text = "Prior repair (verify before use). " + suggestion;
			if (text === this.sent.get(record.id)) return;
			return {id: record.id, text, reason: "repair"};
		}
		if (weightFor(this.state, context, "transfer") < -0.5) return;
		for (const concept of this.concepts) {
			const id = "class:" + concept;
			const hint = this.peers.has(concept) && guidance(concept);
			if (hint && !this.sent.has(id)) return {id, text: "Cross-project hypothesis (verify locally). " + hint, reason: "transfer"};
		}
	}

	stage(advice: Advice) { this.sent.set(advice.id, advice.text); }
	deliver(id: string) {
		this.delivered.add(id);
		if (!this.edited.has(id)) this.edited.set(id, new Set());
	}

	include(id: string) {
		const shown = this.experiment.include(id);
		if (this.experiment.result()) this.assignedAt ??= this.trace.checkCount;
		return shown;
	}

	async finish(clean: boolean, labels: { signal: string; passed: boolean }[]) {
		const passed = clean ? this.trace.outcome() : undefined;
		const cases = clean ? await this.trace.finish() : [];
		// Merely displaying advice or passing a different check gives no reuse credit.
		if (passed !== undefined) {
			for (const {record} of this.state.solved) {
				if (record.files.some(f => this.edited.get(record.id)?.has(f.path))
					&& this.trace.checked(record.checkId) === passed) labels.push({signal: "repair", passed});
			}
			for (const id of this.delivered) {
				if (id.startsWith("class:") && this.edited.get(id)?.size && this.trace.attempted(id.slice(6)) === passed) {
					labels.push({signal: "transfer", passed});
				}
			}
		}
		await recordOutcomes(this.dir, this.root, this.prompt, labels, {
			cases, share: this.share, sample: this.experiment.result(this.trace.checkCount === this.assignedAt ? undefined : passed),
		});
	}
}
