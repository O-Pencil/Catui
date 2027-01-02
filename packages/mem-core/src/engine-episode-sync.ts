/**
 * [WHO]: Maps and syncs episodes without erasing verified outcomes or reviving retired procedures
 * [FROM]: Node structural comparison, settled store writes, V2 types, scope ownership, procedural compilation, scoring and structural anchors
 * [TO]: Consumed by engine.ts (saveEpisode, runStartupMaintenance)
 * [HERE]: packages/mem-core/src/engine-episode-sync.ts - episode-to-V2 sync and mapping
 */

import { isDeepStrictEqual } from "node:util";
import { currentStructuralAnchor } from "./engine-scoring-v2.js";
import { sameOwner } from "./memory-correction.js";
import { compileProcedureFromEpisode } from "./procedural-v2.js";
import { extractTags } from "./scoring.js";
import { loadV2Meta, saveV2Meta, type NanoMemV2Paths } from "./store-v2.js";
import type { MemoryStore } from "./audience-store.js";
import { episodeKey, finishWrites } from "./store.js";
import type { Episode } from "./types.js";
import type { EpisodeFacet, EpisodeMemory, FacetKind, MemoryLink, ProceduralMemory } from "./types-v2.js";

export function makeEpisodeMemoryId(ep: Episode): string {
	return `episode:${episodeKey(ep)}`;
}

export function mapEpisodeToV2(
	ep: Episode,
	now: string,
): {
	episode: EpisodeMemory;
	facets: EpisodeFacet[];
	links: MemoryLink[];
} {
	const episodeId = makeEpisodeMemoryId(ep);
	const baseTags = [...new Set([...(ep.tags ?? []), ...extractTags(`${ep.project} ${ep.summary} ${ep.userGoal ?? ""}`)])];
	const facetDefs: Array<{
		facetType: FacetKind;
		searchText: string;
		anchorText?: string;
		summary?: string;
		detail?: string;
		outcomeScore?: number;
		causalRole?: EpisodeFacet["causalRole"];
	}> = [];

	if (ep.userGoal?.trim()) {
		facetDefs.push({
			facetType: "goal",
			searchText: ep.userGoal.trim(),
			anchorText: ep.summary,
			summary: `Goal: ${ep.userGoal.trim()}`,
		});
	}

	for (const error of ep.errors.slice(0, 8)) {
		if (!error.trim()) continue;
		facetDefs.push({
			facetType: "error",
			searchText: error.trim(),
			anchorText: ep.summary,
			summary: `Error: ${error.trim()}`,
			causalRole: "signal",
			outcomeScore: Math.max(1, 6 - ep.errors.length),
		});
	}

	for (const observation of ep.keyObservations.slice(0, 8)) {
		if (!observation.trim()) continue;
		facetDefs.push({
			facetType: "insight",
			searchText: observation.trim(),
			anchorText: ep.summary,
			summary: `Insight: ${observation.trim()}`,
			causalRole: "resolution",
			outcomeScore: Math.min(10, ep.importance),
		});
	}

	if (ep.summary.trim()) {
		facetDefs.push({
			facetType: "outcome",
			searchText: ep.summary.trim().slice(0, 200),
			anchorText: ep.summary.trim(),
			summary: ep.summary.trim(),
			detail: [ep.userGoal ? `Goal: ${ep.userGoal}` : "", ep.errors.length ? `Errors: ${ep.errors.join("; ")}` : ""]
				.filter(Boolean)
				.join("\n"),
			causalRole: ep.errors.length > 0 ? "effect" : "signal",
			outcomeScore: ep.errors.length > 0 ? Math.max(3, ep.importance - 1) : ep.importance,
		});
	}

	const facets: EpisodeFacet[] = facetDefs.map((facet, index) => {
		const facetId = `${episodeId}:facet:${index + 1}`;
		const facetTags = [
			...new Set([
				...baseTags,
				facet.facetType,
				...extractTags(`${facet.searchText} ${facet.summary ?? ""} ${facet.anchorText ?? ""}`),
			]),
		].slice(0, 40);
		return {
			id: facetId,
			kind: "facet" as const,
			triggers: ep.triggers,
			episodeId,
			facetType: facet.facetType,
			searchText: facet.searchText,
			anchorText: facet.anchorText,
			summary: facet.summary,
			detail: facet.detail,
			accessCount: 0,
			importance: Math.max(1, Math.min(10, ep.importance)),
			salience: Math.max(1, Math.min(10, facet.outcomeScore ?? ep.importance)),
			confidence: 0.7,
			retention: ep.importance >= 8 ? ("key-event" as const) : ("ambient" as const),
			stability: ep.errors.length > 0 ? ("situational" as const) : ("stable" as const),
			tags: facetTags,
			sourceEpisodeIds: [episodeId],
			evidence: [],
			scope: { ...ep.scope, project: ep.project },
			createdAt: ep.startedAt ?? `${ep.date}T00:00:00.000Z`,
			updatedAt: now,
			entityRefs: [],
			aliases: [],
			causalRole: facet.causalRole,
			outcomeScore: facet.outcomeScore,
			structuralAnchor: ep.scope?.origin ? undefined : currentStructuralAnchor(),
		};
	});

	const links = facets.map((facet) => ({
		id: `${episodeId}->${facet.id}`,
		...(ep.scope?.origin ? { scope: { ...ep.scope, project: ep.project } } : {}),
		fromId: episodeId,
		toId: facet.id,
		type: "has-facet" as const,
		weight: 1,
		explicit: true,
		createdAt: now,
		updatedAt: now,
		evidence: [],
	}));

	const episode: EpisodeMemory = {
		id: episodeId,
		kind: "episode",
		triggers: ep.triggers,
		sessionId: ep.sessionId,
		title: ep.userGoal || ep.summary.slice(0, 80),
		summary: ep.summary,
		startedAt: ep.startedAt,
		endedAt: ep.endedAt,
		timeZone: ep.timeZone,
		userGoal: ep.userGoal,
		outcome: ep.errors.length ? "high-friction" : "completed",
		accessCount: 0,
		importance: Math.max(1, Math.min(10, ep.importance)),
		salience: Math.max(1, Math.min(10, ep.importance + Math.min(ep.errors.length, 2))),
		confidence: 0.85,
		retention: ep.importance >= 8 ? ("key-event" as const) : ("ambient" as const),
		stability: ep.errors.length > 0 ? ("situational" as const) : ("stable" as const),
		tags: baseTags.slice(0, 40),
		sourceEpisodeIds: [episodeId],
		evidence: [],
		scope: { ...ep.scope, project: ep.project },
		createdAt: ep.startedAt ?? `${ep.date}T00:00:00.000Z`,
		updatedAt: now,
		filesModified: ep.filesModified,
		toolsUsed: ep.toolsUsed,
		entities: [],
		facetIds: facets.map((facet) => facet.id),
		derivedSemanticIds: [],
		derivedProcedureIds: [],
		consolidatedAt: ep.consolidated ? now : undefined,
		structuralAnchor: ep.scope?.origin ? undefined : currentStructuralAnchor(),
	};

	return { episode, facets, links };
}

type Derived = EpisodeMemory | EpisodeFacet | ProceduralMemory;

/** Derived IDs survive episode rewrites, including positional facet IDs. Compare the actual advice. */
function revision(entry: Derived) {
	switch (entry.kind) {
		case "episode": return [entry.title, entry.summary, entry.userGoal, entry.outcome, entry.filesModified, entry.facetIds];
		case "facet": return [entry.facetType, entry.searchText, entry.anchorText, entry.summary, entry.detail];
		case "procedural": return [entry.name, entry.summary, entry.searchText, entry.contextText, entry.boundaries,
			entry.steps.map(step => [step.kind, step.text])];
	}
}

function sameRevision(next: Derived, previous?: Derived): boolean {
	return !!previous && previous.id === next.id && previous.scope?.project === next.scope?.project &&
		sameOwner(previous.scope, next.scope) && isDeepStrictEqual(revision(next), revision(previous));
}

function preserveHistory<T extends Derived>(next: T, previous?: T): T {
	if (!previous || !sameRevision(next, previous)) return next;
	if (previous.kind === "procedural" && (previous.status === "deprecated" || previous.status === "superseded" || previous.supersededById)) {
		return previous;
	}
	if (!previous.verification) return next;
	return {
		...next, verification: previous.verification, lastAccessedAt: previous.lastAccessedAt,
		accessCount: previous.accessCount, salience: previous.salience, confidence: previous.confidence,
		stability: previous.stability, retention: previous.retention, triggers: previous.triggers ?? next.triggers,
		...(previous.kind === "procedural" ? { status: previous.status, version: previous.version } : {}),
	};
}

export async function syncEpisodeToV2(
	ep: Episode,
	v2Paths: NanoMemV2Paths,
	store: MemoryStore,
): Promise<{ needsEmbeddingSync: boolean }> {
	const [episodes, facets, links, procedural, meta] = await Promise.all([
		store.loadV2Episodes(v2Paths),
		store.loadV2Facets(v2Paths),
		store.loadV2Links(v2Paths),
		store.loadV2Procedural(v2Paths),
		ep.scope?.origin ? undefined : loadV2Meta(v2Paths),
	]);

	const now = new Date().toISOString();
	const episodeId = makeEpisodeMemoryId(ep);
	const mapped = mapEpisodeToV2(ep, now);
	const previousFacets = new Map(facets.filter(item => item.episodeId === episodeId).map(item => [item.id, item]));
	const unchanged = mapped.facets.every(next => sameRevision(next, previousFacets.get(next.id)));
	if (unchanged) mapped.episode = preserveHistory(mapped.episode, episodes.find(item => item.id === episodeId));
	const nextEpisodes = episodes.filter((existing) => existing.id !== episodeId);
	nextEpisodes.push(mapped.episode);

	const nextFacets = facets.filter((facet) => facet.episodeId !== episodeId);
	nextFacets.push(...mapped.facets.map(next => preserveHistory(next, previousFacets.get(next.id))));

	const facetIds = new Set(mapped.facets.map((facet) => facet.id));
	const nextLinks = links.filter(
		(link) =>
			link.fromId !== episodeId &&
			link.toId !== episodeId &&
			!facetIds.has(link.fromId) &&
			!facetIds.has(link.toId),
	);
	nextLinks.push(...mapped.links);

	// A merged procedure may reference this episode as evidence while belonging to a different source.
	const compiledProcedure = compileProcedureFromEpisode(mapped.episode, mapped.facets, now);
	const nextProcedural = procedural.filter(item => compiledProcedure ? item.id !== compiledProcedure.id :
		item.sourceEpisodeIds?.length !== 1 || item.sourceEpisodeIds[0] !== episodeId);
	if (compiledProcedure) {
		nextProcedural.push(preserveHistory(compiledProcedure, procedural.find(item => item.id === compiledProcedure.id)));
		mapped.episode.derivedProcedureIds = [compiledProcedure.id];
	}

	await finishWrites([
		store.saveV2Episodes(v2Paths, nextEpisodes),
		store.saveV2Facets(v2Paths, nextFacets),
		store.saveV2Links(v2Paths, nextLinks),
		store.saveV2Procedural(v2Paths, nextProcedural),
		ep.scope?.origin ? undefined : saveV2Meta(v2Paths, {
			...meta,
			version: 2,
			lastMigrationAt: meta?.lastMigrationAt ?? now,
		}),
	]);

	return { needsEmbeddingSync: true };
}
