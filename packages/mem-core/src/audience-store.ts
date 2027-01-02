/**
 * [WHO]: MemoryStore binds readable and writable partitions to one engine and validates embedded tables
 * [FROM]: Host audience capability, memory scope, legacy and V2 JSON stores
 * [TO]: NanoMemEngine, episode sync and exact deletion
 * [HERE]: packages/mem-core/src/audience-store.ts - filter before projection, preserve foreign rows on replacement
 */
import { readFile } from "node:fs/promises";
import { embeddedWrite, type NanomemConfig } from "./config.js";
import { sameOwner } from "./memory-correction.js";
import { canRecall, hasLabels } from "./privacy.js";
import * as disk from "./store.js";
import { getV2Paths, type NanoMemV2Paths } from "./store-v2.js";
import type { Episode, MemoryEntry, MemoryScope, WorkEntry } from "./types.js";
import type { EpisodeFacet, EpisodeMemory, MemoryLink, ProceduralMemory, SemanticMemory } from "./types-v2.js";

type Row = { scope?: MemoryScope; project?: string; id?: string };

async function readRows<T extends Row>(path: string): Promise<T[]> {
	const raw = await readFile(path, "utf8").catch(error => {
		if (error.code === "ENOENT") return "[]";
		throw error;
	});
	const rows = JSON.parse(raw);
	if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== "object" || Array.isArray(row))) throw new Error("Invalid memory table");
	return rows;
}

export class MemoryStore {
	constructor(private readonly cfg: NanomemConfig, private readonly writing = false) {}

	recheck(rows: Row[]) {
		if (this.cfg.access && !rows.every(this.accepts)) throw new Error("Memory access revoked");
	}

	allowsQuery(scope?: MemoryScope, project = scope?.project) {
		const bound = this.cfg.defaultScope;
		if (!this.cfg.access) return !hasLabels(scope);
		if (hasLabels(scope) && !sameOwner(scope, bound)) return false;
		if (bound?.project !== undefined && project !== undefined && project !== bound.project) return false;
		return (["agentId", "userId", "workspaceId", "branch"] as const).every(key =>
			scope?.[key] === undefined || scope[key] === bound?.[key]);
	}

	assertWrite(project?: string) {
		const { access, defaultScope } = this.cfg;
		if (!access) return;
		if (access.origin.audience.kind === "isolated" || !canRecall(defaultScope, access)
			|| (project !== undefined && defaultScope?.project !== undefined && defaultScope.project !== project)) {
			throw new Error("Memory write denied");
		}
	}

	accepts = (row: Row): boolean => {
		const { access, defaultScope: bound } = this.cfg;
		const s = row.scope;
		if (!access) return !hasLabels(s);
		if (!s || !canRecall(s, access) || s.userId !== bound?.userId || s.workspaceId !== bound?.workspaceId
			|| s.branch !== bound?.branch || (row.project !== undefined && s.project !== undefined && row.project !== s.project)
			|| (bound?.project !== undefined && (row.project ?? s.project) !== bound.project)) return false;
		return !this.writing || (access.origin.audience.kind !== "isolated" && sameOwner(s, bound));
	};

	private async load<T extends Row>(path: string, valid: (row: T) => boolean): Promise<T[]> {
		const rows = this.cfg.access ? await readRows<T>(path) : await disk.readJson<T[]>(path, []);
		if (this.cfg[embeddedWrite] && rows.some(row => !row.id || typeof row.id !== "string" || !valid(row))) {
			throw new Error("Invalid memory table row");
		}
		return this.select(rows);
	}

	private select<T extends Row>(rows: T[]): T[] {
		if (!Array.isArray(rows)) return [];
		if (!this.cfg.access && this.writing && rows.some(row => hasLabels(row?.scope))) throw new Error("Audience access required");
		return rows.filter(row => row && this.accepts(row));
	}

	/** Only the selected partition participates in eviction, deduplication and removal. */
	async replace<T extends Row>(path: string, next: T[]) {
		// Local mutation loads already reject labeled tables. Protected replacement retains all other partitions.
		if (!this.cfg.access) return disk.writeJson(path, next);
		const original = await readRows<T>(path);
		this.assertWrite();
		if (!this.writing || !next.every(this.accepts)) throw new Error("Memory partition mismatch");
		const untouched = original.filter(row => !this.accepts(row));
		this.cfg[embeddedWrite]?.();
		await disk.writeJson(path, untouched.concat(next));
	}

	async loadEntries(path: string) {
		const entries = await this.load<MemoryEntry>(path, disk.isMemoryEntryLike);
		let rows = entries.filter(disk.isMemoryEntryLike).map(disk.migrateEntry);
		if (this.cfg.access && !this.writing) {
			if (rows.some(row => row.sourceEpisodeIds?.length)) {
				const episodes = await this.loadV2Episodes(getV2Paths(this.cfg.memoryDir));
				const sources = new Map(episodes.map(ep => [ep.id, ep.scope]));
				rows = rows.filter(row => row.sourceEpisodeIds?.every(id => {
					const scope = sources.get(id);
					return scope?.project === row.project && sameOwner(scope, row.scope);
				}) ?? true);
			}
			const byId = new Map(rows.map(row => [row.id, row]));
			for (const row of rows) {
				const linked = (id: string) => {
					const other = byId.get(id);
					return !!other && other.project === row.project && sameOwner(row.scope, other.scope);
				};
				row.relatedIds = row.relatedIds?.filter(linked);
				row.relations = row.relations?.filter(r => linked(r.id));
			}
		}
		return rows;
	}

	async loadWork(path: string) {
		const rows = await this.load<WorkEntry>(path, row => typeof row.goal === "string" && typeof row.summary === "string"
			&& typeof row.created === "string" && typeof row.project === "string" && Array.isArray(row.tags));
		if (this.cfg.access && !this.writing) for (const row of rows) row.relatedIds = [];
		return rows;
	}

	async loadEpisodes(path: string) {
		return this.select(await disk.loadEpisodes(path, !!this.cfg[embeddedWrite]));
	}

	async persistEpisode(path: string, episode: Episode) {
		this.assertWrite(episode.project);
		if (!this.accepts(episode)) throw new Error("Invalid episode owner");
		this.cfg[embeddedWrite]?.();
		await disk.saveEpisode(path, episode);
	}

	loadV2Episodes(p: NanoMemV2Paths) {
		return this.load<EpisodeMemory>(p.episodesPath, row => row.kind === "episode" && typeof row.summary === "string"
			&& [row.tags, row.facetIds, row.derivedSemanticIds, row.derivedProcedureIds].every(Array.isArray));
	}
	loadV2Facets(p: NanoMemV2Paths) {
		return this.load<EpisodeFacet>(p.facetsPath, row => row.kind === "facet" && typeof row.episodeId === "string"
			&& typeof row.searchText === "string" && Array.isArray(row.tags));
	}
	loadV2Semantic(p: NanoMemV2Paths) {
		return this.load<SemanticMemory>(p.semanticPath, row => row.kind === "semantic" && typeof row.name === "string"
			&& typeof row.summary === "string" && Array.isArray(row.tags));
	}
	loadV2Procedural(p: NanoMemV2Paths) {
		return this.load<ProceduralMemory>(p.proceduralPath, row => row.kind === "procedural" && typeof row.summary === "string"
			&& typeof row.searchText === "string" && Array.isArray(row.tags) && Array.isArray(row.steps));
	}
	saveV2Episodes(p: NanoMemV2Paths, rows: EpisodeMemory[]) { return this.replace(p.episodesPath, rows); }
	saveV2Facets(p: NanoMemV2Paths, rows: EpisodeFacet[]) { return this.replace(p.facetsPath, rows); }
	saveV2Semantic(p: NanoMemV2Paths, rows: SemanticMemory[]) { return this.replace(p.semanticPath, rows); }
	saveV2Procedural(p: NanoMemV2Paths, rows: ProceduralMemory[]) { return this.replace(p.proceduralPath, rows); }

	loadV2Links(p: NanoMemV2Paths) {
		return this.load<MemoryLink>(p.linksPath, row => typeof row.fromId === "string" && typeof row.toId === "string");
	}

	/** Resolve references only within the same authorized partition. Never return a dangling private ID. */
	async snapshot(p: NanoMemV2Paths, includeLinks = true) {
		const [episodes, facets, semantic, procedural, links] = await Promise.all([
			this.loadV2Episodes(p), this.loadV2Facets(p), this.loadV2Semantic(p), this.loadV2Procedural(p),
			includeLinks ? this.loadV2Links(p) : [],
		]);
		if (!this.cfg.access) return { episodes, facets, semantic, procedural, links };
		return this.projectGraph(episodes, facets, semantic, procedural, links);
	}

	projectGraph(episodes: EpisodeMemory[], facets: EpisodeFacet[], semantic: SemanticMemory[],
		procedural: ProceduralMemory[], links: MemoryLink[]) {
		const byId = new Map<string, MemoryScope>();
		const linked = (row: Row, id: string) => {
			const target = byId.get(id);
			return !!target && target.project === row.scope?.project && sameOwner(row.scope, target);
		};
		for (const ep of episodes) byId.set(ep.id, ep.scope!);
		const derived = <T extends EpisodeFacet | SemanticMemory | ProceduralMemory>(rows: T[]) => rows.filter(row => {
			const valid = (id: string) => linked(row, id);
			if (row.sourceEpisodeIds?.some(id => !valid(id)) || (row.kind === "facet" && !valid(row.episodeId))
				|| (row.kind === "procedural" && (row.sourceFacetIds?.some(id => !valid(id))
					|| row.sourceSemanticIds?.some(id => !valid(id))))) return false;
			byId.set(row.id, row.scope!);
			return true;
		});
		const visible = { episodes, facets: derived(facets), semantic: derived(semantic), procedural: derived(procedural) };
		for (const ep of episodes) {
			const valid = (id: string) => linked(ep, id);
			ep.facetIds = ep.facetIds.filter(valid);
			ep.derivedSemanticIds = ep.derivedSemanticIds.filter(valid);
			ep.derivedProcedureIds = ep.derivedProcedureIds.filter(valid);
		}
		for (const row of [...visible.semantic, ...visible.procedural]) {
			const valid = (id: string) => linked(row, id);
			if (row.supersedesIds) {
				row.supersedesIds = row.supersedesIds.filter(valid);
				if (!row.supersedesIds.length) delete row.supersedesIds;
			}
			if (row.supersededById && !valid(row.supersededById)) delete row.supersededById;
			if (row.kind === "semantic" && row.conflictWithIds) {
				row.conflictWithIds = row.conflictWithIds.filter(valid);
				if (!row.conflictWithIds.length) delete row.conflictWithIds;
			}
		}
		for (const row of [...episodes, ...visible.facets, ...visible.semantic, ...visible.procedural]) {
			if (row.evidence) row.evidence = row.evidence.filter(e => !e.sourceId || linked(row, e.sourceId));
			if (row.embedding) delete row.embedding;
			if (!this.accepts(row)) throw new Error("Memory access revoked");
		}
		const visibleLinks = links.filter(link =>
			this.accepts(link) && linked(link, link.fromId) && linked(link, link.toId));
		for (const link of visibleLinks) {
			if (link.evidence) link.evidence = link.evidence.filter(e => !e.sourceId || linked(link, e.sourceId));
		}
		return { ...visible, links: visibleLinks };
	}

	saveV2Links(p: NanoMemV2Paths, rows: MemoryLink[]) { return this.replace(p.linksPath, rows); }

	async saveEntries(path: string, entries: MemoryEntry[], max: number, utility: (entry: MemoryEntry) => number) {
		return disk.saveEntries(path, entries, max, utility, (path, rows) => this.replace(path, rows));
	}

	async saveWork(path: string, entries: WorkEntry[], max: number, utility: (entry: WorkEntry) => number) {
		return disk.saveWork(path, entries, max, utility, (path, rows) => this.replace(path, rows));
	}
}
