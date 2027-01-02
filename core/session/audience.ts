/**
 * [WHO]: createAudienceAccess, journal provenance checks and default labels
 * [FROM]: catui-protocol labels and the host's live authorization callback
 * [TO]: SDK session subpath, journal readers and SessionManager
 * [HERE]: core/session/audience.ts - authenticated audience matching
 */
import type { Audience, AudienceAccess, Origin, Provenance } from "catui-protocol";

function id(value: unknown): value is string {
	return typeof value === "string" && value.trim() === value && !!value && !value.includes("*");
}

function audience(value: Audience): boolean {
	return !!value && Object.keys(value).length === 2 && id(value.audienceId) && ["private", "channel", "isolated"].includes(value.kind);
}

function valid(origin: Origin): boolean {
	if (!origin || !id(origin.agentId) || !id(origin.threadId) || !audience(origin.audience)) return false;
	if (Object.keys(origin).some(key => !["agentId", "surface", "threadId", "channelId", "audience"].includes(key))) return false;
	const privateChat = origin.audience.kind === "private";
	return (origin.surface === "side-thread" || origin.surface === (privateChat ? "private" : "channel"))
		&& (privateChat ? origin.channelId === undefined : id(origin.channelId));
}

function sameAudience(a: Audience, b: Audience): boolean {
	return a.kind === b.kind && a.audienceId === b.audienceId;
}

function permits(target: Origin, record: Provenance): boolean {
	if (!record || !valid(record.origin) || !record.visibility) return false;
	const { origin, visibility } = record;
	if (origin.agentId !== target.agentId) return false;
	if (visibility.kind === "shared") {
		const ids = visibility.audienceIds;
		return Object.keys(visibility).length === 2 && origin.audience.kind !== "isolated" && target.audience.kind !== "isolated"
			&& Array.isArray(ids) && ids.length > 0 && ids.every(id) && ids.includes(target.audience.audienceId);
	}
	return audience(visibility) && sameAudience(origin.audience, visibility)
		&& sameAudience(target.audience, visibility) && origin.channelId === target.channelId;
}

export function createAudienceAccess(origin: Origin, stillAuthorized: (record: Provenance) => boolean): AudienceAccess {
	if (!valid(origin) || typeof stillAuthorized !== "function") throw new Error("Invalid audience binding");
	const { agentId, surface, threadId, channelId } = origin;
	const bound = Object.freeze({ agentId, surface, threadId, ...(channelId ? { channelId } : {}),
		audience: Object.freeze({ ...origin.audience }) });
	return Object.freeze({
		origin: bound,
		canRead: (record: Provenance) => permits(bound, record) && stillAuthorized(record) === true,
	});
}

export class AudienceDenied extends Error {
	constructor() { super("Session audience access denied"); }
}

/** A journal is replayed as a unit. A sharing grant never permits joining or relabeling it. */
export function checkJournalRecord(row: Partial<Provenance>, access?: AudienceAccess): void {
	if (!access) {
		if (row && typeof row === "object" && ("origin" in row || "visibility" in row)) throw new AudienceDenied();
		return;
	}
	const { origin, visibility } = row;
	const target = access.origin;
	if (!origin || !visibility || visibility.kind === "shared"
		|| origin.surface !== target.surface || origin.threadId !== target.threadId
		|| !permits(target, { origin, visibility }) || !access.canRead({ origin, visibility })) throw new AudienceDenied();
}

export function journalLabels(access?: AudienceAccess): Partial<Provenance> {
	if (!access) return {};
	const labels = { origin: access.origin, visibility: access.origin.audience };
	checkJournalRecord(labels, access);
	return labels;
}
