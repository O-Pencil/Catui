/**
 * [WHO]: consolidateV2Memories from current episodic evidence and applicable procedures
 * [FROM]: Depends on local config, scope matching, scoring, store and legacy and V2 memory contracts
 * [TO]: Consumed by packages/mem-core/src/index.ts
 * [HERE]: packages/mem-core/src/consolidate-v2.ts - v2 episodic/procedural to semantic consolidation
 */

import type { NanomemConfig } from "./config.js";
import { sameOwner } from "./memory-correction.js";
import { extractTags } from "./scoring.js";
import { deriveNameFromContent, deriveSummaryFromContent } from "./store.js";
import type { MemoryEntry } from "./types.js";
import type { EpisodeFacet, EpisodeMemory, ProceduralMemory, SemanticMemory } from "./types-v2.js";

function makeId(prefix: string): string {
	return `${prefix}:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function toMemoryEntry(
	type: MemoryEntry["type"],
	episode: EpisodeMemory,
	content: string,
	importance: number,
	cfg: NanomemConfig,
): MemoryEntry {
	const detail = content.trim();
	const name = deriveNameFromContent(detail);
	const summary = deriveSummaryFromContent(detail);
	const now = new Date().toISOString();
	return {
		id: makeId("mem"),
		type,
		name,
		summary,
		detail,
		content: detail,
		tags: extractTags(`${name} ${summary} ${detail}`),
		project: episode.scope?.project || "unknown",
		importance,
		strength: cfg.halfLife[type] ?? 30,
		created: now,
		eventTime: now,
		accessCount: 0,
		relatedIds: [],
		scope: episode.scope ?? cfg.defaultScope,
		sourceEpisodeIds: [episode.id],
		retention: type === "event" || type === "lesson" || type === "decision" ? "key-event" : "ambient",
		salience: Math.max(4, importance),
		stability: type === "event" ? "stable" : "situational",
	};
}

function toSemanticMemory(
	semanticType: SemanticMemory["semanticType"],
	episode: EpisodeMemory,
	content: string,
	importance: number,
): SemanticMemory {
	const detail = content.trim();
	const name = deriveNameFromContent(detail);
	const summary = deriveSummaryFromContent(detail);
	const now = new Date().toISOString();
	return {
		id: makeId("semantic"),
		kind: "semantic",
		semanticType,
		name,
		summary,
		detail,
		accessCount: 0,
		importance,
		salience: Math.max(4, importance),
		confidence: 0.78,
		retention: semanticType === "event" || semanticType === "lesson" || semanticType === "decision" ? "key-event" : "ambient",
		stability: semanticType === "event" ? "stable" : "situational",
		tags: extractTags(`${name} ${summary} ${detail}`),
		sourceEpisodeIds: [episode.id],
		triggers: episode.triggers,
		evidence: [],
		scope: { ...episode.scope, project: episode.scope?.project || "unknown" },
		createdAt: now,
		updatedAt: now,
		abstractionLevel: "generalization",
	}
}

export function consolidateV2Memories(
	episodes: EpisodeMemory[],
	facets: EpisodeFacet[],
	procedural: ProceduralMemory[],
	cfg: NanomemConfig,
): {
	entries: MemoryEntry[];
	semantic: SemanticMemory[];
	episodeSemanticMap: Map<string, string[]>;
} {
	const entries: MemoryEntry[] = [];
	const semantic: SemanticMemory[] = [];
	const episodeSemanticMap = new Map<string, string[]>();

	for (const episode of episodes) {
		if (episode.archivedAt || episode.derivedSemanticIds?.length) continue;
		const related = (row: EpisodeFacet | ProceduralMemory) =>
			!row.archivedAt && sameOwner(row.scope, episode.scope) && row.scope?.project === episode.scope?.project;
		const episodeFacets = facets.filter((facet) => facet.episodeId === episode.id && related(facet));
		const producedIds: string[] = [];

		if (episode.importance >= 8 || episode.salience >= 8) {
			const content = [episode.summary, episode.userGoal ? `Goal: ${episode.userGoal}` : "", episode.outcome ? `Outcome: ${episode.outcome}` : ""]
				.filter(Boolean)
				.join("\n");
			const entry = toMemoryEntry("event", episode, content, Math.max(8, episode.importance), cfg);
			const sem = toSemanticMemory("event", episode, content, Math.max(8, episode.importance));
			entries.push(entry);
			semantic.push(sem);
			producedIds.push(sem.id);
		}

		for (const facet of episodeFacets) {
			if (facet.facetType === "error") {
				const content = `Recurring failure mode: ${facet.searchText}${facet.anchorText ? `\nContext: ${facet.anchorText}` : ""}`;
				const entry = toMemoryEntry("lesson", episode, content, Math.max(7, facet.importance), cfg);
				const sem = toSemanticMemory("lesson", episode, content, Math.max(7, facet.importance));
				entries.push(entry);
				semantic.push(sem);
				producedIds.push(sem.id);
			}
			if (facet.facetType === "insight") {
				const content = `Useful insight: ${facet.searchText}${facet.anchorText ? `\nFrom: ${facet.anchorText}` : ""}`;
				const entry = toMemoryEntry("fact", episode, content, Math.max(6, facet.importance), cfg);
				const sem = toSemanticMemory("fact", episode, content, Math.max(6, facet.importance));
				entries.push(entry);
				semantic.push(sem);
				producedIds.push(sem.id);
			}
			if (facet.facetType === "goal" && facet.searchText) {
				const content = `Goal pattern: ${facet.searchText}`;
				const sem = toSemanticMemory("decision", episode, content, Math.max(5, facet.importance));
				semantic.push(sem);
				producedIds.push(sem.id);
			}
		}

		for (const proc of procedural.filter((item) => related(item) && !item.supersededById &&
			item.status === "active" && item.sourceEpisodeIds?.includes(episode.id))) {
			const content = [proc.name, proc.summary, proc.boundaries ? `Boundaries: ${proc.boundaries}` : "", proc.steps.slice(0, 4).map((step) => step.text).join("\n")]
				.filter(Boolean)
				.join("\n");
			const entry = toMemoryEntry("decision", episode, content, Math.max(7, proc.importance), cfg);
			const sem = toSemanticMemory("decision", episode, content, Math.max(7, proc.importance));
			entries.push(entry);
			semantic.push(sem);
			producedIds.push(sem.id);
		}

		if (producedIds.length) {
			episodeSemanticMap.set(episode.id, producedIds);
		}
	}

	return { entries, semantic, episodeSemanticMap };
}
