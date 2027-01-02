/**
 * [WHO]: Entry migrations, branch traversal, audience-checked context projection and labeled tree assembly
 * [FROM]: Node UUIDs, session record types and runtime message constructors
 * [TO]: SessionManager and its public context helpers
 * [HERE]: core/session/session-history.ts - in-memory migration and projection of session records
 */
import type { AudienceAccess } from "catui-protocol";
import { checkJournalRecord } from "./audience.js";
import type { AgentMessage } from "@catui/agent-core";
import { randomUUID } from "node:crypto";
import { createBranchSummaryMessage, createCompactionSummaryMessage, createCustomMessage } from "../messages.js";
import type { CompactionEntry, FileEntry, SessionContext, SessionEntry, SessionTreeNode } from "./session-manager.js";

export const CURRENT_SESSION_VERSION = 3;

/** Generate a unique short ID (8 hex chars, collision-checked) */
export function generateId(byId: { has(id: string): boolean }): string {
	for (let i = 0; i < 100; i++) {
		const id = randomUUID().slice(0, 8);
		if (!byId.has(id)) return id;
	}
	// Fallback to full UUID if somehow we have collisions
	return randomUUID();
}

/** Migrate v1 → v2: add id/parentId tree structure. Mutates in place. */
function migrateV1ToV2(entries: FileEntry[]): void {
	const ids = new Set<string>();
	let prevId: string | null = null;

	for (const entry of entries) {
		if (entry.type === "session") {
			entry.version = 2;
			continue;
		}

		entry.id = generateId(ids);
		ids.add(entry.id);
		entry.parentId = prevId;
		prevId = entry.id;

		// Convert firstKeptEntryIndex to firstKeptEntryId for compaction
		if (entry.type === "compaction") {
			const comp = entry as CompactionEntry & { firstKeptEntryIndex?: number };
			if (typeof comp.firstKeptEntryIndex === "number") {
				const targetEntry = entries[comp.firstKeptEntryIndex];
				if (targetEntry && targetEntry.type !== "session") {
					comp.firstKeptEntryId = targetEntry.id;
				}
				delete comp.firstKeptEntryIndex;
			}
		}
	}
}

/** Migrate v2 → v3: rename hookMessage role to custom. Mutates in place. */
function migrateV2ToV3(entries: FileEntry[]): void {
	for (const entry of entries) {
		if (entry.type === "session") {
			entry.version = 3;
			continue;
		}

		// Update message entries with hookMessage role
		if (entry.type === "message") {
			const message = entry.message as { role: string };
			if (message?.role === "hookMessage") message.role = "custom";
		}
	}
}

/**
 * Run all necessary migrations to bring entries to current version.
 * Mutates entries in place. Returns true if any migration was applied.
 */
export function migrateToCurrentVersion(entries: FileEntry[]): boolean {
	const header = entries.find(e => e.type === "session");
	const version = header?.version ?? 1;

	if (version >= CURRENT_SESSION_VERSION) return false;

	if (version < 2) migrateV1ToV2(entries);
	if (version < 3) migrateV2ToV3(entries);

	return true;
}

/** Exported for testing */
export function migrateSessionEntries(entries: FileEntry[]): void {
	migrateToCurrentVersion(entries);
}

export function branchPath(leaf: SessionEntry | undefined, byId: Map<string, SessionEntry>): SessionEntry[] {
	const path: SessionEntry[] = [];
	for (let entry = leaf; entry; entry = entry.parentId ? byId.get(entry.parentId) : undefined) {
		path.push(entry);
	}
	return path.reverse();
}

export function getLatestCompactionEntry(entries: SessionEntry[], access?: AudienceAccess): CompactionEntry | null {
	for (const entry of entries) checkJournalRecord(entry, access);
	return latestOnCheckedBranch(entries);
}

/** Internal callers have already projected an authorized branch through the manager. */
export function latestOnCheckedBranch(entries: SessionEntry[]): CompactionEntry | null {
	return entries.findLast(entry => entry.type === "compaction") ?? null;
}

/**
 * Build the session context from entries using tree traversal.
 * If leafId is provided, walks from that entry to root.
 * Handles compaction and branch summaries along the path.
 */
export function buildSessionContext(
	entries: SessionEntry[],
	leafId?: string | null,
	byId?: Map<string, SessionEntry>,
	access?: AudienceAccess,
): SessionContext {
	for (const entry of entries) checkJournalRecord(entry, access);
	const index = byId ?? new Map(entries.map(entry => [entry.id, entry]));
	// Explicit null means "before the first entry". Unknown IDs fall back to the latest entry.
	const leaf = leafId === null ? undefined : (leafId ? index.get(leafId) : undefined) ?? entries.at(-1);
	const path = branchPath(leaf, index);
	let thinkingLevel = "off";
	let model: SessionContext["model"] = null;
	for (const entry of path) {
		if (entry.type === "thinking_level_change") thinkingLevel = entry.thinkingLevel;
		if (entry.type === "model_change") model = { provider: entry.provider, modelId: entry.modelId };
		if (entry.type === "message" && entry.message.role === "assistant") {
			model = { provider: entry.message.provider, modelId: entry.message.model };
		}
	}

	const messages: AgentMessage[] = [];
	const compaction = getLatestCompactionEntry(path, access);
	let start = 0;
	if (compaction) {
		messages.push(createCompactionSummaryMessage(compaction.summary, compaction.tokensBefore, compaction.timestamp));
		const cutoff = path.findIndex(e => e.type === "compaction" && e.id === compaction.id);
		const kept = path.findIndex(e => e.id === compaction.firstKeptEntryId);
		start = kept >= 0 && kept < cutoff ? kept : cutoff + 1;
	}

	// Compactions themselves do not project to messages. The latest summary is already first.
	for (let i = start; i < path.length; i++) {
		const entry = path[i];
		if (entry.type === "message") {
			messages.push(entry.message);
		} else if (entry.type === "custom_message") {
			messages.push(createCustomMessage(entry.customType, entry.content, entry.display, entry.details, entry.timestamp));
		} else if (entry.type === "branch_summary" && entry.summary) {
			messages.push(createBranchSummaryMessage(entry.summary, entry.fromId, entry.timestamp));
		}
	}
	return { messages, thinkingLevel, model };
}

export function sessionTree(entries: SessionEntry[], labels: ReadonlyMap<string, string>): SessionTreeNode[] {
	const nodes = new Map<string, SessionTreeNode>();
	const roots: SessionTreeNode[] = [];
	for (const entry of entries) {
		nodes.set(entry.id, { entry, children: [], label: labels.get(entry.id) });
	}
	for (const { id, parentId } of entries) {
		const parent = parentId === null || parentId === id ? undefined : nodes.get(parentId);
		(parent?.children ?? roots).push(nodes.get(id)!);
	}

	// Preserve insertion order for roots, including orphans. Sort only reachable children.
	const stack = [...roots];
	while (stack.length) {
		const { children } = stack.pop()!;
		children.sort((a, b) => new Date(a.entry.timestamp).getTime() - new Date(b.entry.timestamp).getTime());
		stack.push(...children);
	}
	return roots;
}
