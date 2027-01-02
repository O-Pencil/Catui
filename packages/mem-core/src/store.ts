/**
 * [WHO]: JSON persistence, strict episode reads, settled write groups, entry migration, project-aware eviction and episodeKey
 * [FROM]: Node crypto, filesystem, path and legacy memory types
 * [TO]: MemoryStore, episode mapping and local metadata readers
 * [HERE]: packages/mem-core/src/store.ts - legacy memory tables and episode files
 */


import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import type { Episode, MemoryEntry, Meta, WorkEntry } from "./types.js";

async function ensureDir(dir: string): Promise<void> {
	if (!existsSync(dir)) await mkdir(dir, { recursive: true });
}

export async function readJson<T>(path: string, fallback: T): Promise<T> {
	try {
		if (!existsSync(path)) return fallback;
		const raw = await readFile(path, "utf-8");
		return JSON.parse(raw) as T;
	} catch {
		return fallback;
	}
}

export async function writeJson(path: string, data: unknown): Promise<void> {
	await ensureDir(dirname(path));
	await writeFile(path, JSON.stringify(data, null, 2), "utf-8");
}

/** Do not report a failed multi-table operation while sibling writes are still running. */
export async function finishWrites(writes: (Promise<void> | undefined)[]): Promise<void> {
	const results = await Promise.allSettled(writes);
	for (const result of results) if (result.status === "rejected") throw result.reason;
}

// ─── Migration helpers ──────────────────────────────────────

/** Derive a short name (≤30 chars) from content text */
function deriveNameFromContent(content: string): string {
	if (!content) return "untitled";
	const words = content.split(/\s+/).filter((w) => w.length > 0);
	const name = words.slice(0, 5).join(" ");
	return name.length > 30 ? `${name.slice(0, 27)}...` : name || "untitled";
}

/** Derive a summary (≤150 chars) from content text, breaking at sentence boundary */
function deriveSummaryFromContent(content: string): string {
	if (!content) return "";
	if (content.length <= 150) return content;
	// Try to break at a sentence boundary
	const cut = content.slice(0, 160).search(/[。.!！?？]\s*/);
	if (cut > 50) return content.slice(0, cut + 1);
	return `${content.slice(0, 147)}...`;
}

/** Auto-migrate old-format entry (content only) to name/summary/detail */
export function migrateEntry(entry: MemoryEntry): MemoryEntry {
	if (entry.name && entry.summary) return entry;
	const content = entry.content || entry.detail || "";
	return {
		...entry,
		name: entry.name || deriveNameFromContent(content),
		summary: entry.summary || deriveSummaryFromContent(content),
		detail: entry.detail || content,
	};
}

// ─── MemoryEntry CRUD ───────────────────────────────────────

export async function loadEntries(path: string): Promise<MemoryEntry[]> {
	const entries = await readJson<unknown>(path, []);
	if (!Array.isArray(entries)) return [];
	return entries.filter(isMemoryEntryLike).map(migrateEntry);
}

export function isMemoryEntryLike(value: unknown): value is MemoryEntry {
	if (typeof value !== "object" || value === null) return false;
	const entry = value as Partial<MemoryEntry>;
	return (
		typeof entry.id === "string" &&
		typeof entry.type === "string" &&
		Array.isArray(entry.tags) &&
		typeof entry.project === "string" &&
		typeof entry.importance === "number" &&
		typeof entry.created === "string" &&
		typeof entry.accessCount === "number"
	);
}

function retain<T extends MemoryEntry | WorkEntry>(rows: T[], max: number, utility: (entry: T) => number): T[] {
	if (rows.length <= max) return rows;
	// The writable view already isolates owners. A protected owner may work in several projects.
	if (rows[0]?.scope?.origin) {
		const projects = new Map<string, T[]>();
		for (const row of rows) {
			const group = projects.get(row.project);
			if (group) group.push(row);
			else projects.set(row.project, [row]);
		}
		return Array.from(projects.values()).flatMap(group =>
			group.length <= max ? group : group.sort((a, b) => utility(b) - utility(a)).slice(0, max));
	}
	rows.sort((a, b) => utility(b) - utility(a));
	rows.length = max;
	return rows;
}

export async function saveEntries(
	path: string,
	entries: MemoryEntry[],
	max: number,
	utilityFn: (e: MemoryEntry) => number,
	persist: (path: string, rows: MemoryEntry[]) => Promise<void> = writeJson,
): Promise<void> {
	entries = retain(entries, max, utilityFn);
	// Keep content as alias of detail for backward compat with older NanoMem versions
	const persisted = entries.map((e) => ({ ...e, content: e.detail || e.content || e.summary || "" }));
	await persist(path, persisted);
}

export async function loadEpisodes(episodesDir: string, strict = false): Promise<Episode[]> {
	if (!strict && !existsSync(episodesDir)) return [];
	const files = await readdir(episodesDir).catch(error => {
		if (error.code === "ENOENT") return [];
		throw error;
	});
	const results: Episode[] = [];
	for (const f of files) {
		if (!f.endsWith(".json")) continue;
		const path = join(episodesDir, f);
		const ep: Episode | null = strict ? JSON.parse(await readFile(path, "utf8")) : await readJson(path, null);
		if (strict && (!ep || typeof ep.sessionId !== "string" || typeof ep.project !== "string"
			|| typeof ep.summary !== "string" || typeof ep.date !== "string" || typeof ep.consolidated !== "boolean"
			|| ![ep.tags, ep.errors, ep.filesModified, ep.keyObservations].every(Array.isArray))) {
			throw new Error("Invalid memory episode");
		}
		if (ep) results.push(ep);
	}
	return results;
}

/** Protected episode paths and derived IDs must not collide across projects or audiences. */
export function episodeKey(ep: Episode): string {
	const s = ep.scope;
	if (!s?.origin) return ep.sessionId;
	const o = s.origin;
	return createHash("sha256").update(JSON.stringify([o.agentId, o.surface, o.threadId, o.channelId,
		o.audience.kind, o.audience.audienceId, s.userId, ep.project, s.workspaceId, s.branch, ep.sessionId])).digest("hex");
}

export async function saveEpisode(episodesDir: string, ep: Episode): Promise<void> {
	await ensureDir(episodesDir);
	const name = ep.scope?.origin ? episodeKey(ep) : `${ep.date}-${ep.sessionId.slice(0, 8)}`;
	await writeJson(join(episodesDir, name + ".json"), ep);
}

export async function loadWork(path: string): Promise<WorkEntry[]> {
	return readJson<WorkEntry[]>(path, []);
}

export async function saveWork(
	path: string,
	entries: WorkEntry[],
	max: number,
	utilityFn: (w: WorkEntry) => number,
	persist: (path: string, rows: WorkEntry[]) => Promise<void> = writeJson,
): Promise<void> {
	await persist(path, retain(entries, max, utilityFn));
}

export async function loadMeta(path: string): Promise<Meta> {
	return readJson<Meta>(path, { totalSessions: 0, version: 1 });
}

export { deriveNameFromContent, deriveSummaryFromContent };
