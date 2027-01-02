/**
 * [WHO]: Lists session metadata, audience-checked search text and recent file counts
 * [FROM]: Audience guard, Node file streams, session header validation and session record types
 * [TO]: SessionManager list, listAll and countTouchedSince
 * [HERE]: core/session/session-listing.ts - tolerant picker scans, independent of journal mutation
 */
import type { AgentMessage } from "@catui/agent-core";
import type { Message, TextContent } from "@catui/ai/types";
import type { AudienceAccess } from "catui-protocol";
import { checkJournalRecord } from "./audience.js";
import { existsSync, readdirSync, statSync } from "node:fs";
import { open, readdir, stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { isSessionHeader, readJournal } from "./session-file.js";
import type { FileEntry, SessionHeader, SessionInfo, SessionListProgress } from "./session-manager.js";

const SESSION_LIST_CONCURRENCY = 2;
const SEARCH_HALF = 4 * 1024;
const SESSION_FIRST_MESSAGE_MAX_CHARS = 512;

function isValidSessionFile(filePath: string): boolean {
	try {
		return readJournal(filePath).entries.length > 0;
	} catch {
		return false;
	}
}

/** Exported for testing */
export function findMostRecentSession(sessionDir: string): string | null {
	try {
		const files = readdirSync(sessionDir)
			.filter((f) => f.endsWith(".jsonl"))
			.map((f) => join(sessionDir, f))
			.map((path) => ({ path, mtime: statSync(path).mtime }))
			.sort((a, b) => b.mtime.getTime() - a.mtime.getTime());

		return files.find(file => isValidSessionFile(file.path))?.path || null;
	} catch {
		return null;
	}
}

function isMessageWithContent(message: AgentMessage): message is Message {
	return typeof (message as Message).role === "string" && "content" in message;
}

function getMessageTextParts(message: Message): string[] {
	const content = message.content;
	if (typeof content === "string") return content ? [content] : [];
	return content
		.filter((block): block is TextContent => block.type === "text")
		.map((block) => block.text)
		.filter(Boolean);
}

function copyStringSlice(value: string, start: number, end?: number): string {
	return Array.from(value.slice(start, end)).join("");
}

/** Bound the index even for a single huge tool transcript. Copy slices to release the source. */
class SearchText {
	private full: string | null = "";
	private head = "";
	private tail = "";
	private hasText = false;

	append(text: string): void {
		if (!text) return;
		const space = this.hasText ? " " : "";
		this.hasText = true;
		const length = space.length + text.length;
		if (this.full !== null) {
			this.full = this.full.length + length <= 2 * SEARCH_HALF ? this.full + space + text : null;
		}
		if (this.head.length < SEARCH_HALF) {
			this.head += space;
			const remaining = SEARCH_HALF - this.head.length;
			if (remaining) this.head += copyStringSlice(text, 0, remaining);
		}
		// The original index omits the separator when a fragment fills the tail.
		if (length >= SEARCH_HALF) {
			this.tail = copyStringSlice(text, -SEARCH_HALF);
		} else {
			this.tail += space + text;
			if (this.tail.length > SEARCH_HALF) this.tail = copyStringSlice(this.tail, -SEARCH_HALF);
		}
	}

	value(): string {
		return this.full ?? this.head + this.tail;
	}
}

function getFirstMessageText(parts: string[]): string {
	let firstMessage = "";
	for (const part of parts) {
		const separator = firstMessage ? " " : "";
		const remaining = SESSION_FIRST_MESSAGE_MAX_CHARS - firstMessage.length;
		if (remaining <= 0) break;
		firstMessage += `${separator}${copyStringSlice(part, 0, remaining - separator.length)}`;
	}
	return firstMessage;
}

async function* checkedRows(filePath: string, access?: AudienceAccess) {
	const file = await open(filePath);
	try {
		for await (const line of file.readLines()) {
			if (!line.trim()) continue;
			let entry: FileEntry;
			try {
				entry = JSON.parse(line);
			} catch (error) {
				if (access) throw error;
				continue;
			}
			checkJournalRecord(entry, access);
			yield entry;
		}
	} finally {
		await file.close();
	}
}

async function buildSessionInfo(filePath: string, access?: AudienceAccess): Promise<SessionInfo | null> {
	try {
		const stats = await stat(filePath);
		let header: SessionHeader | undefined;
		let messageCount = 0;
		let firstMessage = "";
		let name: string | undefined;
		let lastActivityTime: number | undefined;
		const searchText = new SearchText();
		for await (const entry of checkedRows(filePath, access)) {
			if (!header) {
				if (!isSessionHeader(entry)) return null;
				header = entry;
				continue;
			}
			if (entry.type === "session_info" && entry.name) name = entry.name.trim();
			if (entry.type !== "message") continue;
			messageCount++;

			const { message } = entry;
			if (!isMessageWithContent(message) || (message.role !== "user" && message.role !== "assistant")) continue;
			const time = typeof message.timestamp === "number" ? message.timestamp
				: typeof entry.timestamp === "string" ? Date.parse(entry.timestamp) : NaN;
			if (!Number.isNaN(time)) lastActivityTime = Math.max(lastActivityTime ?? 0, time);

			const parts = getMessageTextParts(message);
			if (!firstMessage && message.role === "user") firstMessage = getFirstMessageText(parts);
			for (const part of parts) searchText.append(part);
		}
		if (!header) return null;

		const created = new Date(header.timestamp);
		const modified = lastActivityTime
			? new Date(lastActivityTime)
			: typeof header.timestamp === "string" && !Number.isNaN(created.getTime()) ? new Date(created) : stats.mtime;
		return {
			path: filePath,
			id: header.id,
			cwd: typeof header.cwd === "string" ? header.cwd : "",
			name,
			parentSessionPath: header.parentSession,
			created,
			modified,
			messageCount,
			firstMessage: firstMessage || "(no messages)",
			allMessagesText: searchText.value(),
		};
	} catch {
		return null;
	}
}

async function runWithConcurrency<T, R>(
	items: T[],
	concurrency: number,
	fn: (item: T) => Promise<R>,
): Promise<R[]> {
	const results: R[] = new Array(items.length);
	let nextIndex = 0;

	const worker = async () => {
		while (true) {
			const i = nextIndex++;
			if (i >= items.length) return;
			results[i] = await fn(items[i]!);
		}
	};

	const poolSize = Math.max(1, Math.min(concurrency, items.length || 1));
	await Promise.all(Array.from({ length: poolSize }, () => worker()));
	return results;
}

export async function listSessions(dir: string, scope: "project" | "all", onProgress?: SessionListProgress, access?: AudienceAccess): Promise<SessionInfo[]> {
	try {
		if (!existsSync(dir)) return [];
		const dirs = scope === "project" ? [dir] : (await readdir(dir, { withFileTypes: true }))
			.filter(entry => entry.isDirectory()).map(entry => join(dir, entry.name));
		// Report progress only after eligibility is known. Hidden files never contribute to totals.
		const files: string[] = [];
		for (const folder of dirs) {
			try {
				for (const file of await readdir(folder)) {
					if (file.endsWith(".jsonl")) files.push(join(folder, file));
				}
			} catch {
				// A missing or unreadable project does not hide the other projects.
			}
		}

		const results = await runWithConcurrency(files, SESSION_LIST_CONCURRENCY, file => buildSessionInfo(file, access));
		const visible = results.filter(info => info !== null);
		if (access) checkJournalRecord({ origin: access.origin, visibility: access.origin.audience }, access);
		for (let i = 1; i <= visible.length; i++) onProgress?.(i, visible.length);
		return visible.sort((a, b) => b.modified.getTime() - a.modified.getTime());
	} catch {
		return [];
	}
}

export async function countRecentFiles(dir: string, sinceMs: number, concurrency: number, options?: { excludeBasename?: string; access?: AudienceAccess }): Promise<number> {
	try {
		if (!existsSync(dir)) return 0;
		const files = (await readdir(dir)).filter(f =>
			f.endsWith(".jsonl") && (!options?.excludeBasename || basename(f, ".jsonl") !== options.excludeBasename),
		);
		const mtimes = await runWithConcurrency(files, concurrency, async file => {
			try {
				const path = join(dir, file);
				const time = (await stat(path)).mtimeMs;
				if (time <= sinceMs) return 0;
				let header = false;
				for await (const row of checkedRows(path, options?.access)) {
					if (options?.access && !header && !isSessionHeader(row)) return 0;
					header = true;
				}
				return header || !options?.access ? time : 0;
			} catch {
				return 0;
			}
		});
		if (options?.access) checkJournalRecord({ origin: options.access.origin, visibility: options.access.origin.audience }, options.access);
		return mtimes.filter(m => m > sinceMs).length;
	} catch {
		return 0;
	}
}
