/**
 * [WHO]: readJournal, recoverSessionCopy and SessionWriter for audience-bound, strictly validated session files and guarded appends
 * [FROM]: Audience binding, node:fs, node:crypto, proper-lockfile and session-manager file types
 * [TO]: SessionManager and the offline recovery CLI
 * [HERE]: core/session/session-file.ts - on-disk JSONL boundary
 */
import type { AudienceAccess } from "catui-protocol";
import { checkJournalRecord } from "./audience.js";
import { randomUUID } from "node:crypto";
import {
	appendFileSync, closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readFileSync,
	renameSync, unlinkSync, writeFileSync, type BigIntStats,
} from "node:fs";
import { resolve } from "node:path";
import { isUtf8 } from "node:buffer";
import lockfile from "proper-lockfile";
import type { FileEntry, SessionHeader } from "./session-manager.js";

export function isSessionHeader(entry: unknown): entry is SessionHeader {
	if (!entry || typeof entry !== "object") return false;
	const header = entry as Partial<SessionHeader>;
	return header.type === "session" && typeof header.id === "string" && !!header.id.trim()
		&& (header.cwd === undefined || typeof header.cwd === "string")
		&& (header.parentSession === undefined || typeof header.parentSession === "string")
		&& (header.version === undefined || Number.isSafeInteger(header.version) && header.version > 0);
}

function revision(stat: BigIntStats): string {
	if (!stat.isFile() || stat.nlink !== 1n) throw new Error("Session must be a regular file with no symbolic or hard links.");
	return [stat.dev, stat.ino, stat.size, stat.ctimeNs, stat.mtimeNs].join("/");
}

export function diskRevision(path: string): string | undefined {
	const stat = lstatSync(path, { bigint: true, throwIfNoEntry: false });
	return stat && revision(stat);
}

interface Journal {
	entries: FileEntry[];
	edition?: string;
	needsSeparator?: boolean;
	damage?: string;
}

function validate(entry: FileEntry, header: SessionHeader | undefined, seen: Set<string>): string | undefined {
	if (!header) return isSessionHeader(entry) ? undefined : "invalid session header";
	if (!entry || typeof entry.type !== "string" || entry.type === "session") return "invalid entry";
	if (entry.type === "message" && typeof entry.message?.role !== "string") return "invalid message";
	if ((header.version ?? 1) < 2) return;
	if (typeof entry.id !== "string" || !entry.id || seen.has(entry.id)) return "missing or duplicate entry ID";
	if (entry.parentId !== null && !seen.has(entry.parentId)) return "missing or out-of-order parent";
	seen.add(entry.id);
}

/** Read an immutable snapshot. Stop at the first broken link rather than silently splicing branches. */
export function readJournal(path: string, salvage = false, access?: AudienceAccess): Journal {
	const edition = diskRevision(path);
	if (!edition) return { entries: [] };
	const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
	let bytes: Buffer;
	try {
		if (edition !== revision(fstatSync(fd, { bigint: true }))) throw changed(path);
		bytes = readFileSync(fd);
		if (edition !== diskRevision(path)) throw changed(path);
	} finally {
		closeSync(fd);
	}
	const entries: FileEntry[] = [];
	const journal: Journal = { entries, edition, needsSeparator: bytes.length > 0 && bytes.at(-1) !== 10 };
	const seen = new Set<string>();
	const fail = (line: number, reason: string) => {
		journal.damage = `Invalid session ${path} at line ${line} (${reason}). Original file preserved.`;
		if (!salvage) throw new Error(journal.damage + " Use --recover-session <source> <new.jsonl> to copy a valid prefix.");
	};
	let line = 0;
	for (let start = 0; start < bytes.length;) {
		line++;
		const end = bytes.indexOf(10, start);
		const row = bytes.subarray(start, end < 0 ? bytes.length : end);
		start = end < 0 ? bytes.length : end + 1;
		if (!isUtf8(row)) { fail(line, "invalid UTF-8"); break; }
		const text = row.toString("utf8").trim();
		if (!text) continue;
		let entry: FileEntry;
		try { entry = JSON.parse(text); }
		catch { fail(line, "malformed JSON"); break; }
		// Authorization failure is never salvageable as a shorter transcript.
		if (entry && typeof entry === "object") checkJournalRecord(entry, access);
		const reason = validate(entry, entries[0] as SessionHeader | undefined, seen);
		if (reason) { fail(line, reason); break; }
		entries.push(entry);
	}
	if (bytes.length && !entries.length && !journal.damage) fail(1, "missing session header");
	return journal;
}

export function serializeEntries(entries: readonly FileEntry[]): string {
	return entries.map(e => JSON.stringify(e)).join("\n") + "\n";
}

/** Fork only the intact prefix to an exclusive destination. The source never acquires a writer. */
export function recoverSessionCopy(source: string, destination: string, access?: AudienceAccess): { count: number; damage?: string } {
	if (!destination.endsWith(".jsonl")) throw new Error("Choose a new .jsonl destination.");
	const { entries, damage } = readJournal(source, true, access);
	const header = entries[0];
	if (!isSessionHeader(header)) throw new Error(damage ?? "Cannot recover without a session header.");
	if (damage && entries.length === 1) throw new Error(damage + " No complete entries to recover.");
	entries[0] = { ...header, id: randomUUID(), timestamp: new Date().toISOString(), parentSession: resolve(source) };
	writeFileSync(destination, serializeEntries(entries), { flag: "wx", mode: 0o600 });
	return { count: entries.length - 1, damage };
}

function changed(path: string): Error {
	return new Error(`Session has changed: ${path}. Reopen it or use --recover-session <source> <new.jsonl> to fork a copy.`);
}

function busy(path: string): Error {
	return new Error(`Session is in use: ${path}. Close the other writer or use --recover-session <source> <new.jsonl> to fork a copy.`);
}

interface Lease { release: () => void; references: number; lost: boolean }
const localWriters = new Map<string, Lease>();
const lockOptions = (path: string) => ({ realpath: false, lockfilePath: path + ".catui-writer.lock", stale: 30000 });

/** Leases span writes. Reopened managers in this process still have to match the last file revision. */
export class SessionWriter {
	private lease?: Lease;
	private edition?: string;
	private needsSeparator: boolean;

	constructor(private path: string, journal?: Journal) {
		this.edition = journal?.edition;
		this.needsSeparator = !!journal?.needsSeparator;
		this.assertCurrent();
	}

	/** Confirmed removal must exclude even other writers in the same process. */
	static async withRemoval<T>(file: string, edition: string, remove: () => Promise<T>): Promise<T> {
		const path = resolve(file);
		if (localWriters.has(path) || lockfile.checkSync(path, lockOptions(path))) throw busy(path);
		// Keep this lock out of localWriters so an in-process append cannot share it.
		const release = lockfile.lockSync(path, lockOptions(path));
		try {
			if (diskRevision(path) !== edition) throw changed(path);
			return await remove();
		} finally {
			release();
		}
	}

	assertCurrent(): void {
		const path = this.path;
		if (diskRevision(path) !== this.edition) throw changed(path);
		if (!localWriters.has(path) && lockfile.checkSync(path, lockOptions(path))) throw busy(path);
	}

	private claim(): Lease {
		if (this.lease) return this.lease;
		let lease = localWriters.get(this.path);
		if (!lease) {
			try {
				const owner: Lease = {
					references: 0, lost: false,
					release: lockfile.lockSync(this.path, {
						...lockOptions(this.path),
						onCompromised: () => { owner.lost = true; },
					}),
				};
				localWriters.set(this.path, lease = owner);
			} catch (error) {
				if ((error as NodeJS.ErrnoException).code === "ELOCKED") throw busy(this.path);
				throw error;
			}
		}
		lease.references++;
		return this.lease = lease;
	}

	release(): void {
		const lease = this.lease;
		if (!lease) return;
		this.lease = undefined;
		if (--lease.references) return;
		localWriters.delete(this.path);
		if (!lease.lost) {
			try { lease.release(); } catch { /* A deleted or externally replaced lease must never be retried. */ }
		}
	}

	write(content: string, replace: boolean): void {
		try {
			if (this.claim().lost || diskRevision(this.path) !== this.edition) throw changed(this.path);
			if (replace && this.edition) {
				// A migration must either replace the whole journal or leave the previous version intact.
				const temp = this.path + "." + randomUUID() + ".tmp";
				const fd = openSync(temp, "wx", 0o600);
				try {
					try { writeFileSync(fd, content); fsyncSync(fd); } finally { closeSync(fd); }
					if (diskRevision(this.path) !== this.edition) throw changed(this.path);
					renameSync(temp, this.path);
					this.edition = diskRevision(this.path);
					if (!this.edition) throw changed(this.path);
				} catch (error) {
					try { unlinkSync(temp); } catch { /* Preserve the write error. */ }
					throw error;
				}
			} else {
				const flags = constants.O_WRONLY | constants.O_APPEND | (constants.O_NOFOLLOW ?? 0)
					| (this.edition ? 0 : constants.O_CREAT | constants.O_EXCL);
				const fd = openSync(this.path, flags, 0o600);
				try {
					const before = fstatSync(fd, { bigint: true });
					if (this.edition && revision(before) !== this.edition) throw changed(this.path);
					const bytes = Buffer.from((this.needsSeparator ? "\n" : "") + content);
					appendFileSync(fd, bytes);
					const after = fstatSync(fd, { bigint: true });
					if (after.size !== before.size + BigInt(bytes.length) || revision(after) !== diskRevision(this.path)) {
						throw changed(this.path);
					}
					this.edition = revision(after);
				} finally { closeSync(fd); }
			}
			this.needsSeparator = false;
		} catch (error) {
			this.release();
			throw error;
		}
	}
}
