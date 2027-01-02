/**
 * [WHO]: Removes an exact saved ID and matching dual-written semantic or legacy entries
 * [FROM]: MemoryStore authorization, exact owner comparison, V2 paths and Node file primitives
 * [TO]: NanoMemEngine.forgetEntry
 * [HERE]: packages/mem-core/src/forget-memory.ts - active and archived records, excluding transcripts and backups
 */
import { randomUUID } from "node:crypto";
import { readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { MemoryStore } from "./audience-store.js";
import type { MemoryScope } from "./types.js";
import { sameOwner } from "./memory-correction.js";
import { getV2Paths } from "./store-v2.js";

interface Row {
	id?: string;
	name?: string;
	summary?: string;
	project?: string;
	scope?: MemoryScope;
	fromId?: string;
	toId?: string;
}

async function table(path: string, layer: "legacy" | "semantic" | "other" | "link") {
	const raw = await readFile(path, "utf8").catch((error) => {
		if (error.code === "ENOENT") return undefined;
		throw error;
	});
	if (raw === undefined) return;
	const rows: Row[] = JSON.parse(raw);
	if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== "object")) {
		throw new Error("Cannot remove a record from a malformed memory store.");
	}
	return { path, raw, rows, layer };
}

export async function forgetMemory(dir: string, id: string, store: MemoryStore): Promise<boolean> {
	if (!id) return false;
	const tables = (await Promise.all([dir, join(dir, "_archive")].flatMap(root => {
		const paths = getV2Paths(root);
		return [
			...["knowledge", "lessons", "events", "preferences", "facets"].map(name => table(join(root, name + ".json"), "legacy")),
			table(join(root, "work.json"), "other"), table(paths.semanticPath, "semantic"),
			table(paths.episodesPath, "other"), table(paths.proceduralPath, "other"),
			table(paths.facetsPath, "other"), table(paths.linksPath, "link"),
		];
	}))).filter(item => item !== undefined);
	const match = tables.find(item => item.layer !== "link" && item.rows.some(row => row.id === id && store.accepts(row)));
	if (!match) return false;
	const entry = match.rows.find(row => row.id === id && store.accepts(row))!;
	const ids = new Set([id]);
	const project = entry.project ?? entry.scope?.project;
	if (entry.name && entry.summary && project && (match.layer === "semantic" || match.layer === "legacy")) {
		const mirror = match.layer === "semantic" ? "legacy" : "semantic";
		for (const item of tables.filter(item => item.layer === mirror)) {
			for (const row of item.rows) {
				if (store.accepts(row) && sameOwner(row.scope, entry.scope) && row.id && row.name === entry.name && row.summary === entry.summary &&
					(row.project ?? row.scope?.project) === project) ids.add(row.id);
			}
		}
	}
	const inPartition = (row: Row) => store.accepts(row)
		&& (!entry.scope?.origin || (row.project ?? row.scope?.project) === project);
	const owned = new Set(tables.filter(t => t.layer !== "link").flatMap(t => t.rows.filter(inPartition).map(r => r.id)));
	for (const { path, raw, rows, layer } of tables) {
		const keep = rows.filter(row => {
			if (layer === "link") {
				if (!inPartition(row) || !owned.has(row.fromId) || !owned.has(row.toId)) return true;
				return !ids.has(row.fromId ?? "") && !ids.has(row.toId ?? "");
			}
			return !store.accepts(row) || !sameOwner(entry.scope, row.scope)
				|| (row.project ?? row.scope?.project) !== project || !ids.has(row.id ?? "");
		});
		if (keep.length === rows.length) continue;
		const temp = path + "." + randomUUID();
		try {
			await writeFile(temp, JSON.stringify(keep, null, 2), { mode: 0o600, flag: "wx" });
			if (await readFile(path, "utf8") !== raw) throw new Error("Memory changed while forgetting. Check the ID and retry.");
			store.assertWrite(project);
			await rename(temp, path);
		} finally {
			await rm(temp, { force: true });
		}
	}
	return true;
}
