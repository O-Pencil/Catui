/**
 * [WHO]: searchSessionText, forkSearchHit - bounded, cancellable local transcript search and checked branch jump
 * [FROM]: Audience guard, Node streams, session-file revision snapshots, SessionManager and SessionInfo
 * [TO]: The resume picker and history regressions
 * [HERE]: core/session/session-search.ts - on-demand search separate from the eager list index
 */
import { AudienceDenied, checkJournalRecord } from "./audience.js";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { diskRevision, isSessionHeader } from "./session-file.js";
import { SessionManager, type FileEntry, type SessionInfo } from "./session-manager.js";

export interface SessionHit {
	session: SessionInfo;
	edition: string;
	role: string;
	entryId: string;
	parentId: string | null;
	snippet: string;
}

const hitLimit = 100;

function messageText(entry: FileEntry): string | undefined {
	if (entry.type !== "message" || !["user", "assistant"].includes(entry.message.role)) return;
	if (!("content" in entry.message)) return;
	const value = entry.message.content;
	if (typeof value === "string") return value;
	return value.map(part => part.type === "text" ? part.text : "").join("\n");
}

/** Search visible conversation text only. Hold at most one record plus bounded snippets. */
export async function searchSessionText(sessions: readonly SessionInfo[], query: string, signal: AbortSignal) {
	const needle = query.trim().toLowerCase();
	if (!needle) throw new Error("Type text before starting full search.");
	const hits: SessionHit[] = [];
	let skipped = 0;
	for (const session of sessions) {
		signal.throwIfAborted();
		const start = hits.length;
		try {
			const edition = diskRevision(session.path);
			if (!edition) throw new Error("Missing file");
			const input = createReadStream(session.path, { encoding: "utf8", signal });
			const reader = createInterface({ input, crlfDelay: Infinity });
			let header = false;
			try {
				for await (const line of reader) {
					signal.throwIfAborted();
					if (!line.trim()) continue;
					const entry = JSON.parse(line) as FileEntry;
					checkJournalRecord(entry);
					if (!header) {
						if (!isSessionHeader(entry) || entry.id !== session.id || (entry.version ?? 1) < 2) {
							throw new Error("Missing stable identifiers");
						}
						header = true;
						continue;
					}
					if (hits.length === hitLimit || entry.type !== "message" || !entry.id) continue;
					const text = messageText(entry);
					if (!text) continue;
					const offset = text.toLowerCase().indexOf(needle);
					if (offset < 0) continue;
					const snippet = text.slice(Math.max(0, offset - 30), offset + 180);
					hits.push({ session, edition, role: entry.message.role, entryId: entry.id, parentId: entry.parentId,
						snippet: Array.from(snippet).join("").replace(/\s+/gu, " ") });
				}
			} finally {
				reader.close();
				input.destroy();
			}
			if (!header || diskRevision(session.path) !== edition) throw new Error("Session changed");
			if (hits.length === hitLimit) break;
		} catch (error) {
			signal.throwIfAborted();
			hits.length = start;
			if (!(error instanceof AudienceDenied)) skipped++;
		}
	}
	signal.throwIfAborted();
	return { hits, skipped, limited: hits.length === hitLimit };
}

/** A history jump creates a fork so the original leaf remains resumable. */
export function forkSearchHit(hit: SessionHit): string {
	const session = SessionManager.open(hit.session.path);
	const entry = session.getEntry(hit.entryId);
	if (session.getSessionId() !== hit.session.id || diskRevision(hit.session.path) !== hit.edition ||
		entry?.type !== "message" || entry.parentId !== hit.parentId || entry.message.role !== hit.role) {
		throw new Error("The session changed. Search again before forking.");
	}
	try {
		const copy = session.createBranchedSession(hit.entryId);
		if (!copy) throw new Error("The matching session could not be forked.");
		return copy;
	} finally {
		session.releaseSessionFile();
	}
}
