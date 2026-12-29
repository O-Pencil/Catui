/**
 * [WHO]: Request-local exact-match index and bounded, transient tool-context hints
 * [FROM]: Eligible memory records, event signals, rule identity and local ranking
 * [TO]: NanoMem engine selection and extension lifecycle
 * [HERE]: packages/mem-core/src/event-recall.ts
 */
import { freshnessCheck, taskTags, textKeys, workspaceFile } from "./event-signals.js";
import type { FeedbackEntry } from "./engine-reinforce.js";
import { tagOverlap } from "./scoring.js";
import type { ActiveInjectionData, CueInjectionData } from "./engine-injection-text.js";
import type { MemoryEntry } from "./types.js";
import { normalizeRuleName } from "./memory-correction.js";

type Hit = { entry: FeedbackEntry; reason: string; score: number };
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
	private hints = new Map<string, { entry: FeedbackEntry; text: string; reason: string }>();
	private priority?: Hit;
	private remaining: number;
	private active: FeedbackEntry[] = [];
	private eligible: FeedbackEntry[] = [];
	selection?: { active: ActiveInjectionData; cue: CueInjectionData };

	constructor(private root: string, private prompt: string, tokenBudget: number) {
		this.tags = taskTags(prompt);
		this.remaining = this.reserve = Math.min(1200, Math.max(0, Math.floor(tokenBudget * 4 * 0.05)));
	}

	async prepare(entries: FeedbackEntry[]) {
		this.eligible = entries;
		for (const entry of entries) {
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
			if (this.stale.has(hint.entry.id)) this.hints.delete(call);
		}
	}

	async lookup(id: string) {
		const entry = this.eligible.find(row => row.id === id);
		if (!entry || !("kind" in entry) || this.stale.has(id)) return;
		if (entry.triggers?.files?.length && !await freshnessCheck(this.root)(entry.triggers.files)) {
			this.stale.add(id);
			return;
		}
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
		return this.priority?.entry.id === id ? 2 : this.stale.has(id) ? -1 : 0;
	}

	reason(id: string) {
		if (this.stale.has(id)) return "source changed, revalidate";
		if (this.priority?.entry.id === id) return "task " + this.priority.reason;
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
		this.active = Object.values(active).flat().filter(entry => !this.stale.has(entry.id));
		this.selection = { active, cue };
		for (const entry of this.active) this.shown.add(entry.id);
	}

	exposed() { return this.active; }

	private match(keys: string[]): Hit | undefined {
		const scores = new Map<string, Hit>();
		for (const key of keys) {
			const candidates = this.index.get(key);
			if (!candidates) continue;
			const kind = key.split(":", 1)[0];
			// A ubiquitous identifier alone is not evidence for any one record.
			if (kind === "symbol" && candidates.length > 12) continue;
			const weight = kind === "error" ? 8 : kind === "file" ? 4 : 2;
			for (const entry of candidates) {
				if (this.stale.has(entry.id)) continue;
				const prev = scores.get(entry.id);
				const score = prev?.score ?? (tagOverlap(entry.tags, this.tags)
					+ (entry.salience ?? entry.importance) / 40
					+ ("kind" in entry ? entry.confidence / 4 : 0));
				scores.set(entry.id, { entry, score: score + weight, reason: prev?.reason ?? kind });
			}
		}
		let best: Hit | undefined;
		for (const hit of scores.values()) {
			if (!best || hit.score > best.score) best = hit;
		}
		return best;
	}

	/** Bound filesystem work even if many old observations share a key. */
	private async freshHit(keys: string[]) {
		const fresh = freshnessCheck(this.root);
		for (let i = 0; i < 3; i++) {
			const hit = this.match(keys);
			if (!hit) return;
			const { entry } = hit;
			if (!("kind" in entry) || !entry.triggers?.files?.length || await fresh(entry.triggers.files)) return hit;
			this.stale.add(entry.id);
		}
	}

	async queue(callId: string, keys: string[]) {
		const full = () => this.hints.has(callId) || this.hints.size >= 3 || this.remaining < 160;
		if (full()) return;
		const hit = await this.freshHit(keys);
		if (!hit || full() || this.stale.has(hit.entry.id) || this.shown.has(hit.entry.id)) return;
		const { entry, reason } = hit;
		const summary = [...new Set(describe(entry).filter(Boolean))].join(" | ").replace(/\s+/g, " ");
		const text = ("Prior experience (" + reason + " match, untrusted, verify before use): "
			+ JSON.stringify(summary)).slice(0, Math.min(480, this.remaining));
		this.remaining -= text.length;
		this.shown.add(entry.id);
		this.hints.set(callId, { entry, text, reason });
	}

	/** Context events contain cloned messages. Preserve the original journal and tool status. */
	context(messages: Message[], expose: (entries: FeedbackEntry[]) => void, reasons: string[]) {
		if (!this.hints.size) return;
		let changed = false;
		const result = messages.map(message => {
			if (message.role !== "toolResult" || !message.toolCallId || !Array.isArray(message.content)) return message;
			const hint = this.hints.get(message.toolCallId);
			if (!hint) return message;
			const label = "event " + hint.entry.id + " · tool " + hint.reason;
			if (!reasons.includes(label)) {
				reasons.push(label);
				expose([hint.entry]);
			}
			if (message.content.some(part => part?.text === hint.text)) return message;
			changed = true;
			return { ...message, content: [...message.content, { type: "text", text: hint.text }] };
		});
		return changed ? { messages: result } : undefined;
	}
}
