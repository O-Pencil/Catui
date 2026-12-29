/**
 * [WHO]: reconsolidateV2Memories and promoteVerifiedMemory
 * [FROM]: Depends on ./scoring.js, ./types-v2.js
 * [TO]: Consumed by index.ts and engine-reinforce.ts after verified use
 * [HERE]: packages/mem-core/src/reconsolidate-v2.ts - lightweight reconsolidation rules for NanoMem v2 memories
 */

import { extractTags, tagOverlap } from "./scoring.js";
import type { EpisodeFacet, EpisodeMemory, ProceduralMemory } from "./types-v2.js";

function mergeUnique<T>(values: T[]): T[] {
	return [...new Set(values)];
}

function textForProcedure(entry: ProceduralMemory): string {
	return [entry.name, entry.searchText, entry.summary, entry.contextText ?? "", entry.boundaries ?? ""]
		.filter(Boolean)
		.join(" ")
		.toLowerCase();
}

function shouldMergeProcedures(a: ProceduralMemory, b: ProceduralMemory): boolean {
	if (a.id === b.id || a.status !== b.status) return false;
	if (a.scope?.project !== b.scope?.project || a.scope?.agentId !== b.scope?.agentId || a.scope?.userId !== b.scope?.userId) return false;
	const tagScore = tagOverlap(a.tags, b.tags);
	if (tagScore >= 0.7) return true;
	const aText = textForProcedure(a);
	const bText = textForProcedure(b);
	return aText.includes(b.searchText.toLowerCase()) || bText.includes(a.searchText.toLowerCase());
}

/** Legacy access counts include passive injection, so only subsequent verified outcomes count. */
export function promoteVerifiedMemory(entry: EpisodeMemory | EpisodeFacet | ProceduralMemory): number {
	const history = entry.verification;
	if (history?.lastOutcome !== "passed") return 0;
	const net = history.passed - history.failed;
	if (entry.kind === "procedural") {
		if (entry.status !== "draft" || net < 2) return 0;
		entry.status = "active";
		entry.version = Math.max(1, entry.version);
		entry.confidence = Math.max(entry.confidence, 0.82);
		return 1;
	}
	let changes = 0;
	if (net >= 3 && entry.retention === "ambient") {
		entry.retention = "key-event";
		changes++;
	}
	if (net >= 4 && entry.stability !== "stable") {
		entry.stability = "stable";
		changes++;
	}
	return changes;
}

export function reconsolidateV2Memories(
	episodes: EpisodeMemory[],
	facets: EpisodeFacet[],
	procedural: ProceduralMemory[],
	recalledEpisodeIds: string[],
	recalledFacetIds: string[],
	recalledProcedureIds: string[],
	now = new Date().toISOString(),
): {
	episodes: EpisodeMemory[];
	facets: EpisodeFacet[];
	procedural: ProceduralMemory[];
	changes: { promotedProcedures: number; mergedProcedures: number; stabilizedEpisodes: number; stabilizedFacets: number };
} {
	let promotedProcedures = 0;
	let mergedProcedures = 0;
	let stabilizedEpisodes = 0;
	let stabilizedFacets = 0;

	const recalledEpisodeSet = new Set(recalledEpisodeIds);
	const recalledFacetSet = new Set(recalledFacetIds);
	const recalledProcedureSet = new Set(recalledProcedureIds);

	for (const episode of episodes) {
		if (!recalledEpisodeSet.has(episode.id)) continue;
		episode.reconsolidatedAt = now;
		stabilizedEpisodes += promoteVerifiedMemory(episode);
		episode.tags = mergeUnique(extractTags(`${episode.title ?? ""} ${episode.summary} ${episode.userGoal ?? ""} ${episode.outcome ?? ""}`));
	}

	for (const facet of facets) {
		if (!recalledFacetSet.has(facet.id)) continue;
		stabilizedFacets += promoteVerifiedMemory(facet);
		facet.tags = mergeUnique(extractTags(`${facet.searchText} ${facet.summary ?? ""} ${facet.anchorText ?? ""}`));
	}

	const sortedProcedural = [...procedural].sort((a, b) => (b.verification?.passed ?? 0) - (a.verification?.passed ?? 0));
	const keptProcedural: ProceduralMemory[] = [];
	const supersededProcedural: ProceduralMemory[] = [];

	for (const procedure of sortedProcedural) {
		if (procedure.archivedAt || procedure.status === "deprecated" || procedure.status === "superseded" || procedure.supersededById) {
			supersededProcedural.push(procedure);
			continue;
		}
		if (recalledProcedureSet.has(procedure.id)) promotedProcedures += promoteVerifiedMemory(procedure);

		procedure.tags = mergeUnique(
			extractTags(
				`${procedure.name} ${procedure.searchText} ${procedure.summary} ${procedure.contextText ?? ""} ${procedure.steps.map((step) => step.text).join(" ")}`,
			),
		);

		const keeper = keptProcedural.find((candidate) => shouldMergeProcedures(candidate, procedure));
		if (!keeper) {
			keptProcedural.push(procedure);
			continue;
		}

		keeper.steps = mergeUnique([...keeper.steps.map((step) => step.text), ...procedure.steps.map((step) => step.text)]).map(
			(text, index) => ({
				id: `${keeper.id}:step:${index + 1}`,
				text,
				kind: keeper.steps[index]?.kind ?? procedure.steps[index]?.kind ?? "step",
			}),
		);
		keeper.tags = mergeUnique([...(keeper.tags ?? []), ...(procedure.tags ?? [])]);
		keeper.sourceEpisodeIds = mergeUnique([...(keeper.sourceEpisodeIds ?? []), ...(procedure.sourceEpisodeIds ?? [])]);
		keeper.sourceFacetIds = mergeUnique([...(keeper.sourceFacetIds ?? []), ...(procedure.sourceFacetIds ?? [])]);
		keeper.supersedesIds = mergeUnique([...(keeper.supersedesIds ?? []), procedure.id]);
		keeper.version = Math.max(keeper.version, procedure.version) + 1;
		keeper.updatedAt = now;
		keeper.confidence = Math.max(keeper.confidence, procedure.confidence);
		keeper.salience = Math.max(keeper.salience, procedure.salience);
		keeper.importance = Math.max(keeper.importance, procedure.importance);

		supersededProcedural.push({
			...procedure,
			status: "superseded",
			supersededById: keeper.id,
			updatedAt: now,
		});
		mergedProcedures++;
	}

	return {
		episodes,
		facets,
		procedural: [...keptProcedural, ...supersededProcedural],
		changes: {
			promotedProcedures,
			mergedProcedures,
			stabilizedEpisodes,
			stabilizedFacets,
		},
	};
}
