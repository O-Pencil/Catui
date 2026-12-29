/**
 * [WHO]: Contextual reweighting of task and diagnostic matches
 * [FROM]: Local concepts, bounded historical evidence and scoped entry descriptions
 * [TO]: EventRecall before selection and on new tool evidence
 * [HERE]: packages/mem-core/src/adaptive/ranking.ts
 */
import { contextFor, emptyLearning, weightFor, type Learning, type Signal } from "./learning.js";
import { meaning, similarity, type Meaning } from "./semantics.js";

export class AdaptiveRanking {
	private query: Meaning;
	private context: string;
	private index = new Map<string, Meaning>();
	private scores = new Map<string, number>();

	constructor(prompt: string, private state: Learning = emptyLearning()) {
		this.query = meaning(prompt);
		this.context = contextFor(prompt);
	}

	indexEntry(id: string, description: string) {
		const features = meaning(description.slice(0, 512));
		this.index.set(id, features);
		this.scores.set(id, similarity(this.query, features));
	}

	weight(signal: Signal) {
		return 1 + 0.55 * weightFor(this.state, this.context, signal);
	}

	score(id: string) {
		return this.scores.get(id) ?? 0;
	}

	/** Preserve a decisive exact match while allowing softer evidence to reorder nearby records. */
	boost(id: string) {
		const semantic = this.score(id);
		return semantic >= 0.2 ? semantic * 0.38 * this.weight("semantic") : 0.08 * (this.weight("rank") - 1);
	}

	*diagnostic(text: string) {
		const query = meaning(text);
		for (const [id, candidate] of this.index) {
			const score = similarity(query, candidate);
			if (score >= 0.55) yield { id, score };
		}
	}
}
