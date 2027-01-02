/**
 * [WHO]: User evidence checks, scoped rule replacement, retraction and active-version checks
 * [FROM]: Existing legacy and V2 memory records, privacy filters and Node UUIDs
 * [TO]: NanoMem dual writes, semantic mapping, search and archive revival
 * [HERE]: packages/mem-core/src/memory-correction.ts - version decisions before similarity matching
 */
import { randomUUID } from "node:crypto";
import { filterPII } from "./privacy.js";
import { isDeepStrictEqual } from "node:util";
import type { ExtractedItem, MemoryEntry, MemoryScope } from "./types.js";
import type { SemanticMemory } from "./types-v2.js";

type RuleTables = { knowledge: MemoryEntry[]; preferences: MemoryEntry[]; semantic: SemanticMemory[] };
type Rule = MemoryEntry | SemanticMemory;

export function sameOwner(a?: MemoryScope, b?: MemoryScope): boolean {
	return a?.agentId === b?.agentId && a?.userId === b?.userId
		&& a?.workspaceId === b?.workspaceId && a?.branch === b?.branch
		&& isDeepStrictEqual(a?.origin, b?.origin) && isDeepStrictEqual(a?.visibility, b?.visibility);
}

export function isRetired(entry: SemanticMemory): boolean {
	return !!entry.supersededById || (!!entry.validTo && Date.parse(entry.validTo) <= Date.now());
}

export function isCurrentSemantic(entry: SemanticMemory): boolean {
	return !entry.archivedAt && !isRetired(entry);
}

const normalize = (text?: string) => (text ?? "").normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
export { normalize as normalizeRuleName };
const typeOf = (entry: Rule) => "semanticType" in entry ? entry.semanticType : entry.type;
const generic = /^(?:(?:user|project|my|the) )?(?:unnamed|untitled|unknown|default|preference|decision|rule|fact|memory|setting|note|choice|other)s?$|^(?:用户|项目)?(?:偏好|决策|规则|记忆|设置|事实|未命名)$/u;

function subject(name?: string): string {
	const key = normalize(name);
	return key.length >= 2 && !generic.test(key) ? key : "";
}

function durable(item: ExtractedItem): boolean {
	return item.stability !== "situational" && !item.stateData && !!normalize(item.summary || item.detail || item.content);
}

export function needsCorrectionLookup(item: ExtractedItem, explicit: boolean): boolean {
	return item.type === "retract" || (explicit && durable(item) && !!subject(item.name)
		&& (item.type === "preference" || item.type === "decision"));
}

function ruleValue(summary?: string) {
	return normalize(summary)
		.replace(/^(?:(?:use|using|prefer) |(?:使)?用\s*)/, "").replace(/[.。!]$/, "").trim();
}

/** Match a whole identifier even in mixed-language instructions, e.g. npm next to Chinese text. */
function valueMention(text: string, item: ExtractedItem) {
	const value = ruleValue(item.summary || item.detail || item.content);
	if (!value || value.length > 200) return;
	const literal = value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	return new RegExp((/^\w/.test(value) ? "(?<![\\w-])" : "") + literal + (/\w$/.test(value) ? "(?![\\w-])" : "")).exec(text);
}

function withdraws(text: string, item: ExtractedItem) {
	const match = valueMention(text, item);
	if (!match) return false;
	const before = text.slice(0, match.index).trimEnd();
	const after = text.slice(match.index + match[0].length).trimStart();
	return /\b(?:stop using|forget|drop|remove|retract|replace|no longer use|never use|do not use|don't use|instead of|(?:switch|move|change|migrate) from)$/.test(before)
		|| /(?:撤销|忘掉|忘记|取消|弃用|停用|(?:不再|别再?|不要再?|停止)(?:使)?用|而不是|不用)$/.test(before)
		|| /^(?:改[为成用]|换[成为]|切换[到至]|不再使用|不用了)/.test(after);
}

/** A model-proposed withdrawal must be grounded in the latest user instruction. */
export function guardCorrections(items: ExtractedItem[], conversation: string): ExtractedItem[] {
	const withdrawals = items.filter(item => item.type === "retract");
	const users = conversation.match(/^User:.*$/gm);
	const latest = normalize(users?.at(-1)?.slice(5) ?? (/^(?:Assistant|System time):/m.test(conversation) ? "" : conversation))
		.replace(/[`"“”]/g, "");
	const temporary = /\b(?:this time|once|for this (?:run|task|session) only|temporarily)\b|仅本次|仅这次|就这次|这次先|暂时|临时/;
	const uncertain = /\?|\b(?:if|whether|should we|how to|explain|(?:don't|do not|never) (?:switch|stop|change|replace|remove|forget))\b|假如|如果|是否|要不要|怎么|如何|(?:不要|别)(?:改|切换|停|换|忘)/;
	const transient = !latest || temporary.test(latest);
	if (!withdrawals.length && !transient) return items;
	const confirmed = new Set(withdrawals.filter(item => !transient && !uncertain.test(latest) && withdraws(latest, item)));
	return items.filter(item => {
		if (item.type === "retract") return confirmed.has(item);
		if (transient && durable(item) && (item.type === "preference" || item.type === "decision")) return false;
		const related = withdrawals.filter(old => normalize(old.name) === normalize(item.name));
		return !related.length || (related.every(old => confirmed.has(old)) && !!valueMention(latest, item));
	});
}

function sameValue(entry: Rule, item: ExtractedItem): boolean {
	const detail = normalize(filterPII(item.detail || item.content || ""));
	return (detail ? detail === normalize(entry.detail) : normalize(item.summary) === normalize(entry.summary))
		&& (!item.summary || normalize(item.summary) === normalize(entry.summary));
}

export function sameRule(entry: Rule, item: ExtractedItem): boolean {
	return normalize(entry.name) === normalize(item.name) && sameValue(entry, item);
}

function matchesRetraction(entry: Rule | ExtractedItem, item: ExtractedItem): boolean {
	const prior = [normalize(entry.summary), normalize(entry.detail)].filter(Boolean);
	const value = normalize(item.summary || filterPII(item.detail || item.content || ""));
	const topic = subject(item.name);
	if (topic && value !== topic && topic !== subject(entry.name)) return false;
	if (prior.includes(value)) return true;
	// A short old value must match a complete token in the same named rule (npm vs pnpm).
	if (!topic || subject(entry.name) !== topic) return false;
	return value.length >= 2 && prior.some(text => ruleValue(text) === ruleValue(value)
		|| text.split(/[^\p{L}\p{N}_-]+/u).includes(value));
}

function history(entry: MemoryEntry, now: string): SemanticMemory {
	return {
		id: "semantic:legacy:" + entry.id, kind: "semantic", semanticType: entry.type,
		scope: { ...entry.scope, project: entry.project }, name: entry.name ?? "", summary: entry.summary ?? "",
		detail: entry.detail ?? entry.content, createdAt: entry.created, updatedAt: now, validTo: now,
		tags: entry.tags, accessCount: entry.accessCount, importance: entry.importance, salience: entry.salience ?? entry.importance,
		retention: entry.retention ?? "ambient", stability: entry.stability ?? "stable", confidence: 0.8,
	};
}

/** Retain history in V2. Legacy tables are current-only projections used by exact ID and full-text lookup. */
export function prepareCorrections(
	items: ExtractedItem[], explicit: boolean, project: string, scope: MemoryScope | undefined,
	active: RuleTables, archive: RuleTables,
) {
	const now = new Date().toISOString();
	const stores = [active, archive];
	const changedArchive = new Set<keyof RuleTables>();
	const replaced = new Map<ExtractedItem, SemanticMemory[]>();
	const scoped = (row: Rule) => sameOwner(row.scope, scope)
		&& ("semanticType" in row ? row.scope?.project : row.project) === project;
	const retired = stores.flatMap(store => store.semantic.filter(entry => scoped(entry) && isRetired(entry)));
	for (const item of items.filter(item => needsCorrectionLookup(item, explicit))) {
		const key = subject(item.name);
		const matches = (row: Rule) => {
			if (!scoped(row) || !["fact", "decision", "preference"].includes(typeOf(row))) return false;
			if ("semanticType" in row && isRetired(row)) return false;
			if (item.type === "retract") return matchesRetraction(row, item);
			return row.stability !== "situational" && typeOf(row) === item.type && subject(row.name) === key && !sameValue(row, item);
		};
		const rows = stores.flatMap(store => [...store.semantic, ...store.knowledge, ...store.preferences]).filter(matches);
		// A first extraction can contain both sides of a correction, in either order.
		// Keep the withdrawn value as history so later transcript replays cannot restore it.
		if (item.type === "retract" && key && !rows.length) {
			const prior = items.filter(old => subject(old.name) === key && durable(old)
				&& ["fact", "decision", "preference"].includes(old.type) && matchesRetraction(old, item));
			const old = prior[0];
			if (prior.length === 1 && old && old.type !== "retract"
				&& !retired.some(row => row.semanticType === old.type && sameRule(row, old))) {
				rows.push({
					id: "withdrawn:" + randomUUID(), type: old.type, name: old.name, summary: old.summary,
					detail: filterPII(old.detail || old.content || ""), project, scope, created: now,
					tags: [], accessCount: 0, importance: 1,
				});
			}
		}
		if (!rows.length) continue;
		// A guessed match must never invalidate several unrelated instructions.
		if (item.type === "retract" && new Set(rows.map(row => JSON.stringify([
			typeOf(row), normalize(row.name), normalize(row.summary),
		]))).size !== 1) continue;

		const first = rows[0]!;
		const name = subject(first.name) || key;
		const successors = item.type === "retract"
			? items.filter(next => ["fact", "decision", "preference"].includes(next.type)
				&& name && subject(next.name) === name && !sameValue(first, next))
			: [item];
		if (successors.length > 1 || successors.some(next => !durable(next))) continue;
		const previous = rows.filter((row): row is SemanticMemory => "semanticType" in row);
		if (!previous.length && !("semanticType" in first)) {
			const record = history(first, now);
			active.semantic.push(record);
			previous.push(record);
		}
		for (const entry of previous) {
			entry.validTo = now;
			entry.updatedAt = now;
			if (archive.semantic.includes(entry)) changedArchive.add("semantic");
		}
		retired.push(...previous);
		if (successors[0]) replaced.set(successors[0], [...(replaced.get(successors[0]) ?? []), ...previous]);
		const obsolete = new Set(rows);
		for (const store of stores) {
			for (const table of ["knowledge", "preferences"] as const) {
				const bucket = store[table];
				for (let i = bucket.length - 1; i >= 0; i--) {
					if (!obsolete.has(bucket[i]!)) continue;
					bucket.splice(i, 1);
					if (store === archive) changedArchive.add(table);
				}
			}
		}
	}
	return {
		changedArchive,
		accept(item: ExtractedItem) {
			if (item.type === "retract") return false;
			if (explicit || replaced.has(item)) return true;
			// Extraction can see the same prior exchange again on a later turn.
			return !retired.some(old => old.semanticType === item.type && sameRule(old, item));
		},
		link(item: ExtractedItem, entry: SemanticMemory) {
			const previous = replaced.get(item);
			if (!previous) return;
			for (const old of previous) old.supersededById = entry.id;
			entry.supersedesIds = [...new Set([...(entry.supersedesIds ?? []), ...previous.map(old => old.id)])];
			entry.validFrom = now;
		},
	};
}
