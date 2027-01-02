/**
 * [WHO]: Request-local exact and semantic ranking, interventions and bounded transient hints
 * [FROM]: Eligible memory records, event signals, rule identity, adaptive ranking and advisor
 * [TO]: NanoMem engine selection and extension lifecycle
 * [HERE]: packages/mem-core/src/event-recall.ts
 */
import { freshnessCheck, taskTags, textKeys, workspaceFile } from "./event-signals.js";
import type { FeedbackEntry } from "./engine-reinforce.js";
import { tagOverlap } from "./scoring.js";
import type { ActiveInjectionData, CueInjectionData } from "./engine-injection-text.js";
import type { MemoryEntry } from "./types.js";
import { normalizeRuleName } from "./memory-correction.js";
import { AdaptiveRanking } from "./adaptive/ranking.js";
import type { Signal } from "./adaptive/learning.js";
import type { AdaptiveAdvisor, Advice } from "./adaptive/advisor.js";

type Hit = { entry: FeedbackEntry; reason: Signal; score: number; alternative?: string };
type Hint = { id: string; entry?: FeedbackEntry; text: string; reason: Signal; alternative?: string };
type Message = { role: string; toolCallId?: string; content?: unknown };

function describe(entry: FeedbackEntry) {
	if (!("kind" in entry)) return [entry.name, entry.summary, entry.detail];
	switch (entry.kind) {
		case "episode": return [entry.title, entry.summary, entry.userGoal];
		case "facet": return [entry.searchText, entry.summary, entry.detail, entry.anchorText];
		case "semantic": return [entry.name, entry.summary, entry.detail];
		case "procedural": return [entry.name, entry.summary, ...entry.steps.slice(0, 4).map(step => step.text)];
	}
}

export function keysOf(entry: FeedbackEntry, root: string) {
	const keys = new Set(textKeys([...entry.tags, ...describe(entry)].join(" "), root));
	if ("kind" in entry) {
		const paths = [entry.structuralAnchor?.filePath, ...(entry.evidence ?? []).map(e => e.filePath),
			...(entry.kind === "episode" ? entry.filesModified : []), ...(entry.triggers?.files ?? []).map(f => f.path)];
		for (const path of paths) {
			const file = workspaceFile(root, path);
			if (file) keys.add("file:" + file);
		}
		for (const value of entry.triggers?.errors ?? []) keys.add("error:" + value);
		for (const value of entry.triggers?.symbols ?? []) keys.add("symbol:" + value);
	}
	return keys;
}

export class EventRecall {
	readonly tags: string[];
	readonly reserve: number;
	private index = new Map<string, FeedbackEntry[]>();
	private stale = new Set<string>();
	private shown = new Set<string>();
	private hints = new Map<string, Hint>();
	private ranking: AdaptiveRanking;
	private signals = new Map<string, Signal>();
	private byId = new Map<string, FeedbackEntry>();
	private priority?: Hit;
	private remaining: number;
	private hintCount = 0;
	private active: FeedbackEntry[] = [];
	private eligible: FeedbackEntry[] = [];
	private selectedRows?: { active: ActiveInjectionData; cue: CueInjectionData };
	get selection() { this.checkAccess(); return this.selectedRows; }

	constructor(private root: string, private prompt: string, tokenBudget: number, readonly advisor?: AdaptiveAdvisor) {
		this.ranking = new AdaptiveRanking(prompt, advisor?.state);
		this.tags = taskTags(prompt);
		this.remaining = this.reserve = Math.min(1200, Math.max(0, Math.floor(tokenBudget * 4 * 0.05)));
	}

	private allowed?: (row: FeedbackEntry) => boolean;

	private checkAccess(id?: string) {
		if (!this.allowed) return;
		const row = id && this.byId.get(id);
		if (!(row ? this.allowed(row) : this.eligible.every(this.allowed))) throw new Error("Memory access revoked");
	}

	async prepare(entries: FeedbackEntry[], allowed?: (row: FeedbackEntry) => boolean) {
		if (allowed || this.allowed) {
			if (this.allowed || this.eligible.length || this.advisor) throw new Error("Use a fresh event reader for protected memory");
			this.allowed = allowed;
		}
		this.eligible = entries;
		for (const entry of entries) {
			this.byId.set(entry.id, entry);
			this.ranking.indexEntry(entry.id, [...new Set(describe(entry).filter(Boolean))].join(" "));
			for (const key of keysOf(entry, this.root)) {
				const list = this.index.get(key);
				if (list) list.push(entry);
				else this.index.set(key, [entry]);
			}
		}
		this.priority = await this.freshHit(textKeys(this.prompt, this.root));
	}

	/** Remove only edited records and their named mirrors. Keep unrelated tool evidence alive. */
	invalidate(ids: string[], updated?: MemoryEntry) {
		const name = normalizeRuleName(updated?.name);
		for (const entry of this.eligible) {
			if (name && "name" in entry && normalizeRuleName(entry.name) === name
				&& ("semanticType" in entry ? entry.semanticType : "type" in entry ? entry.type : null) === updated?.type) {
				this.stale.add(entry.id);
			}
		}
		for (const id of ids) this.stale.add(id);
		for (const [call, hint] of this.hints) {
			if (this.stale.has(hint.id)) this.hints.delete(call);
		}
	}

	async lookup(id: string) {
		this.checkAccess();
		const entry = this.eligible.find(row => row.id === id);
		if (!entry || !("kind" in entry) || this.stale.has(id)) return;
		if (entry.triggers?.files?.length && !await freshnessCheck(this.root)(entry.triggers.files)) {
			this.stale.add(id);
			return;
		}
		this.checkAccess();
		if (this.stale.has(id)) return;
		return { entry, text: [`[${entry.kind}]`, ...new Set(describe(entry).filter(Boolean))].join("\n") };
	}

	private display<T extends FeedbackEntry>(entries: T[]): T[] {
		if (!this.stale.size) return entries;
		return entries.map(entry => {
			if (!this.stale.has(entry.id)) return entry;
			const note = "Source changed or unavailable. Revalidate this memory before use.";
			return { ...entry, name: "Unverified memory", summary: note, detail: undefined, anchorText: note, steps: [], boundaries: undefined,
				...("kind" in entry && entry.kind === "episode" ? { title: "Episode", userGoal: undefined, outcome: undefined } : {}),
				...("kind" in entry && entry.kind === "facet" ? { searchText: note } : {}) };
		});
	}

	boost(id: string) {
		this.checkAccess(id);
		if (this.stale.has(id)) return -1;
		if (this.priority?.entry.id === id) return 2 + 0.4 * (this.ranking.weight(this.priority.reason) - 1);
		return this.ranking.boost(id);
	}

	signal(id: string): Signal {
		this.checkAccess(id);
		if (this.priority?.entry.id === id) return this.priority.reason;
		return this.signals.get(id) ?? (this.ranking.score(id) >= 0.2 ? "semantic" : "rank");
	}

	reason(id: string) {
		this.checkAccess(id);
		if (this.stale.has(id)) return "source changed, revalidate";
		if (this.priority?.entry.id === id) return "task " + this.priority.reason;
		if (this.ranking.score(id) >= 0.55) return "task semantic match";
	}

	/** Only the displayed records need source probes. An unrelated file can never disqualify a hit. */
	async selected(active: ActiveInjectionData, cue: CueInjectionData) {
		const fresh = freshnessCheck(this.root);
		const records = [active, cue].flatMap(group => [
			...group.episodeMemories, ...group.episodeFacets, ...group.semanticMemories, ...group.procedural,
		]);
		await Promise.all(records.map(async entry => {
			if (entry.triggers?.files?.length && !await fresh(entry.triggers.files)) this.stale.add(entry.id);
		}));
		for (const group of [active, cue]) {
			group.episodeMemories = this.display(group.episodeMemories);
			group.episodeFacets = this.display(group.episodeFacets);
			group.semanticMemories = this.display(group.semanticMemories);
			group.procedural = this.display(group.procedural);
		}
		const target = this.advisor?.experiment.choose([
			...active.semanticMemories.filter(e => e.semanticType !== "preference"),
			...active.episodeMemories, ...active.episodeFacets, ...active.procedural,
			...active.lessons, ...active.knowledge, ...active.events, ...active.facets,
		].map(e => e.id).filter(id => !this.stale.has(id)));
		if (target && this.advisor && !this.advisor.include(target)) {
			for (const group of [active, cue]) {
				for (const entries of Object.values(group)) {
					const index = entries.findIndex((e: {id: string}) => e.id === target);
					if (index >= 0) entries.splice(index, 1);
				}
			}
			this.shown.add(target);
		}
		this.active = Object.values(active).flat().filter(entry => !this.stale.has(entry.id));
		this.selectedRows = { active, cue };
		for (const entry of this.active) this.shown.add(entry.id);
	}

	exposed() { this.checkAccess(); return this.active; }

	private match(keys: string[], diagnostic?: string): Hit | undefined {
		const scores = new Map<string, Hit>();
		for (const key of keys) {
			const candidates = this.index.get(key);
			if (!candidates) continue;
			const kind = key.split(":", 1)[0] as Signal;
			// A ubiquitous identifier alone is not evidence for any one record.
			if (kind === "symbol" && candidates.length > 12) continue;
			const weight = (kind === "error" ? 8 : kind === "file" ? 4 : 2) * this.ranking.weight(kind);
			for (const entry of candidates) {
				if (this.stale.has(entry.id)) continue;
				const prev = scores.get(entry.id);
				const score = prev?.score ?? (tagOverlap(entry.tags, this.tags)
					+ this.ranking.boost(entry.id) * 4
					+ (kind === "file" && "kind" in entry && entry.kind === "episode" && entry.filesModified.length > 1 ? 0.25 : 0)
					+ (entry.salience ?? entry.importance) / 40
					+ ("kind" in entry ? entry.confidence / 4 : 0));
				scores.set(entry.id, { entry, score: score + weight, reason: prev?.reason ?? kind });
			}
		}
		if (diagnostic) for (const { id, score } of this.ranking.diagnostic(diagnostic)) {
			const entry = this.byId.get(id);
			if (!entry || this.stale.has(id)) continue;
			const prev = scores.get(id);
			scores.set(id, { entry, score: (prev?.score ?? 0) + score * 2 * this.ranking.weight("semantic"),
				reason: prev?.reason ?? "semantic" });
		}
		let best: Hit | undefined, second: Hit | undefined;
		for (const hit of scores.values()) {
			if (!best || hit.score > best.score) {
				second = best;
				best = hit;
			} else if (!second || hit.score > second.score) second = hit;
		}
		if (best) best.alternative = second?.entry.id;
		return best;
	}

	/** Bound filesystem work even if many old observations share a key. */
	private async freshHit(keys: string[], diagnostic?: string) {
		const fresh = freshnessCheck(this.root);
		for (let i = 0; i < 3; i++) {
			const hit = this.match(keys, diagnostic);
			if (!hit) return;
			const { entry } = hit;
			if (!("kind" in entry) || !entry.triggers?.files?.length || await fresh(entry.triggers.files)) return hit;
			this.stale.add(entry.id);
		}
	}

	private staged(advice?: Advice): Hint | undefined {
		if (!advice || this.remaining < 160 || !this.advisor) return;
		const text = advice.text.slice(0, Math.min(480, this.remaining));
		this.remaining -= text.length;
		this.advisor.stage(advice);
		return { ...advice, text };
	}

	private include(hint: Hint, reasons: string[]) {
		const entry = hint.entry;
		if (entry && ("semanticType" in entry ? entry.semanticType === "preference" : "type" in entry && entry.type === "preference")) return true;
		if (this.advisor && !this.advisor.include(hint.id)) {
			const line = "Trial withheld " + hint.id;
			if (!reasons.includes(line)) reasons.push(line);
			return false;
		}
		if (!entry) this.advisor?.deliver(hint.id);
		return true;
	}

	preflight(reasons: string[], advice?: Advice) {
		this.checkAccess();
		if (this.priority) reasons.push("Without " + this.priority.entry.id + " · next ranked match " + (this.priority.alternative ?? "none"));
		const trial = this.advisor?.experiment.result();
		if (trial) reasons.push("Trial " + trial.arm + " " + trial.id);
		const hint = this.staged(advice);
		if (!hint || !this.include(hint, reasons)) return;
		this.hintCount++;
		reasons.push("advice " + hint.id + " · via " + hint.reason);
		return hint.text;
	}

	async queue(callId: string, keys: string[], diagnostic?: string) {
		this.checkAccess();
		const full = () => this.hints.has(callId) || this.hintCount >= 3 || this.remaining < 160;
		const next = full() ? undefined : await this.advisor?.next();
		for (const [call, hint] of this.hints) {
			if (hint.reason !== "repair") continue;
			const saved = this.advisor?.state.solved.find(row => row.record.id === hint.id);
			if (hint.id === next?.id || (saved && !this.advisor?.trace.suggest(saved.record))) this.hints.delete(call);
		}
		if (full()) return;
		const advice = this.staged(next);
		if (advice) {
			this.hintCount++;
			this.hints.set(callId, advice);
			return;
		}
		const hit = await this.freshHit(keys, diagnostic);
		if (!hit || full() || this.stale.has(hit.entry.id) || this.shown.has(hit.entry.id)) return;
		const { entry, reason } = hit;
		const summary = [...new Set(describe(entry).filter(Boolean))].join(" | ").replace(/\s+/g, " ");
		const text = ("Prior experience (" + reason + " match, untrusted, verify before use): "
			+ JSON.stringify(summary)).slice(0, Math.min(480, this.remaining));
		this.remaining -= text.length;
		this.shown.add(entry.id);
		this.hintCount++;
		this.hints.set(callId, { id: entry.id, entry, text, reason, alternative: hit.alternative });
	}

	/** Context events contain cloned messages. Preserve the original journal and tool status. */
	context(messages: Message[], expose: (entries: FeedbackEntry[]) => void, reasons: string[]) {
		this.checkAccess();
		if (!this.hints.size) return;
		let changed = false;
		const result = messages.map(message => {
			if (message.role !== "toolResult" || !message.toolCallId || !Array.isArray(message.content)) return message;
			const hint = this.hints.get(message.toolCallId);
			if (!hint || !this.include(hint, reasons)) return message;
			this.signals.set(hint.id, hint.reason);
			const label = "event " + hint.id + " · tool " + hint.reason + " · via " + hint.reason;
			if (!reasons.includes(label)) {
				reasons.push(label);
				if (hint.entry) {
					reasons.push("Without " + hint.id + " · next ranked match " + (hint.alternative ?? "none"));
					expose([hint.entry]);
				}
			}
			if (message.content.some(part => part?.text === hint.text)) return message;
			changed = true;
			return { ...message, content: [...message.content, { type: "text", text: hint.text }] };
		});
		return changed ? { messages: result } : undefined;
	}
}
