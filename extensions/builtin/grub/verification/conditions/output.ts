/**
 * [WHO]: inferOutput and OutputCondition for directly requested record and text constraints
 * [FROM]: Bounded direct instruction lines and a complete response or write supplied by the caller
 * [TO]: Ordinary verification before reporting a local format warning
 * [HERE]: extensions/builtin/grub/verification/conditions/output.ts - no I/O or content in diagnostics
 */
import { instructions } from "./instructions.js";

export type OutputCondition = {
	target?: string;
	summary: string;
	check(text: string): string | undefined;
};

type Records = {
	format: "JSON array" | "JSON object" | "JSON Lines";
	count?: number;
	item?: "object" | "string";
	keys?: string[];
	exact?: boolean;
	unique?: string;
	sort?: { field: string; descending: boolean };
};

type TextLimits = { bullets?: number; words?: number; characters?: number };
type Value = string | number;
const maxOutput = 128 * 1024;
const oversized = "Unverified · Output is too large for the local condition check.";

function scalar(row: unknown, field: string): Value | undefined {
	if (field) {
		if (!isObject(row) || !Object.hasOwn(row, field)) return;
		row = row[field];
	}
	if (typeof row === "string" || (typeof row === "number" && Number.isFinite(row))) return row;
}

function isObject(row: unknown): row is Record<string, unknown> {
	return !!row && typeof row === "object" && !Array.isArray(row);
}

function checkRecords(spec: Records, text: string): string | undefined {
	let rows: unknown[];
	try {
		if (spec.format === "JSON Lines") {
			const lines = text.split(/\r?\n/);
			if (lines.at(-1) === "") lines.pop();
			rows = [];
			for (const line of lines) rows.push(JSON.parse(line));
		} else {
			const value: unknown = JSON.parse(text);
			if (spec.format === "JSON array" && !Array.isArray(value)) return "Expected a JSON array.";
			if (spec.format === "JSON object" && !isObject(value)) return "Expected a JSON object.";
			rows = Array.isArray(value) ? value : [value];
		}
	} catch {
		return "Invalid " + spec.format + " syntax. Check the complete output.";
	}
	if (spec.count !== undefined && rows.length !== spec.count) {
		return "Expected " + spec.count + " records. Found " + rows.length + ".";
	}
	const seen = new Set<Value>();
	let previous: Value | undefined;
	for (const [index, row] of rows.entries()) {
		const label = "Record " + (index + 1);
		if ((spec.item === "object" && !isObject(row)) || (spec.item === "string" && typeof row !== "string")) {
			return label + " must be a JSON " + spec.item + ".";
		}
		if (spec.keys && (!isObject(row) || spec.keys.some(key => !Object.hasOwn(row, key))
			|| (spec.exact && Object.keys(row).length !== spec.keys.length))) {
			return label + " does not match the requested keys.";
		}
		if (spec.unique !== undefined) {
			const current = scalar(row, spec.unique);
			if (current === undefined) return label + " lacks a comparable unique value.";
			if (seen.has(current)) return label + " repeats a value requested to be unique.";
			seen.add(current);
		}
		if (spec.sort) {
			const current = scalar(row, spec.sort.field);
			if (current === undefined) return label + " lacks a comparable sort value.";
			if (previous !== undefined && typeof current !== typeof previous) return label + " has a different sort value type.";
			if (previous !== undefined && (spec.sort.descending ? current > previous : current < previous)) {
				return label + " breaks the requested " + (spec.sort.descending ? "descending" : "ascending") + " order.";
			}
			previous = current;
		}
	}
}

function describe(spec: Records): string {
	return [spec.format, spec.count !== undefined && spec.count + " " + (spec.item ?? "record") + "s",
		spec.keys && spec.keys.length + (spec.exact ? " exact keys" : " required keys"),
		spec.unique !== undefined && "unique values", spec.sort && (spec.sort.descending ? "descending" : "ascending"),
	].filter(Boolean).join(" · ");
}

function checkText(limits: TextLimits, text: string): string | undefined {
	if (limits.bullets !== undefined) {
		const count = text.match(/^ {0,3}[-*+\u2022][ \t]+\S/gm)?.length ?? 0;
		if (count !== limits.bullets) return "Expected " + limits.bullets + " bullets. Found " + count + ".";
	}
	if (limits.words !== undefined) {
		const prose = limits.bullets === undefined ? text : text.replace(/^ {0,3}[-*+\u2022][ \t]+/gm, "");
		if ((prose.match(/\S+/g)?.length ?? 0) > limits.words) return "Exceeds " + limits.words + " words.";
	}
	if (limits.characters !== undefined && Array.from(text).length > limits.characters) return "Exceeds " + limits.characters + " characters.";
}

function parseRecords(body: string): Records | undefined {
	body = body.replace(/^((?:exactly )?\d{1,4} (?:distinct |unique )?(?:objects|strings|items|records)) (?:as|in) a json array$/i,
		"JSON array of $1");
	const array = /^(?:an? )?json array(?: (?:of|with|containing) (?:exactly )?(\d{1,4}) (distinct |unique )?(objects|strings|items|records))?$/i.exec(body);
	if (array) {
		const item = array[3]?.toLowerCase();
		return { format: "JSON array", count: array[1] ? Number(array[1]) : undefined,
			item: item === "strings" ? "string" : item === "objects" ? "object" : undefined,
			unique: array[2] && item === "strings" ? "" : undefined };
	}
	if (/^(?:a )?json object$/i.test(body)) return { format: "JSON object" };
	const lines = /^(?:(?:exactly )?(\d{1,4}) )?(?:jsonl|ndjson|json lines)(?: records| rows| lines)?(?: with (?:exactly )?(\d{1,4}) (?:records|rows|lines))?$/i.exec(body);
	if (lines && !(lines[1] && lines[2])) {
		return { format: "JSON Lines", count: lines[1] || lines[2] ? Number(lines[1] || lines[2]) : undefined };
	}
}

function applyClause(spec: Records, clause: string): boolean {
	const keys = /^(?:(?:each (?:object|record|row|item)|the object) (?:must (?:have|include|contain)|has|contains) )?(exactly |only |required )?(?:these |the following )?(?:keys|fields)\s*[:\uff1a]\s*(.+)$/i.exec(clause)
		?? /^(?:\u6bcf\u4e2a\u5bf9\u8c61|\u6bcf\u6761\u8bb0\u5f55|\u6bcf\u884c)(?:\u5fc5\u987b|\u5e94)?(\u4ec5|\u53ea)?(?:\u5305\u542b|\u542b\u6709|\u6709)(?:\u4ee5\u4e0b)?(?:\u5b57\u6bb5|\u952e)\s*[:\uff1a]\s*(.+)$/i.exec(clause);
	if (keys) {
		const names = keys[2].split(/[,\uff0c\u3001]/).map(name => name.trim());
		if (names.length > 32 || names.some(name => !/^[\p{L}_][\p{L}\d_-]{0,47}$/u.test(name))) return true;
		if (spec.keys || new Set(names).size !== names.length || spec.item === "string") return false;
		spec.keys = names;
		spec.exact = !!keys[1] && keys[1].trim().toLowerCase() !== "required";
	}
	const order = /^sort(?: by ([\p{L}_][\p{L}\d_-]{0,47}))? (?:in )?(asc(?:ending)?|desc(?:ending)?)(?: order)?$/iu.exec(clause)
		?? /^(?:\u6309\s*([\p{L}_][\p{L}\d_-]{0,47}?)\s*)?(\u5347\u5e8f|\u964d\u5e8f)(?:\u6392\u5217|\u6392\u5e8f)?$/u.exec(clause);
	if (order) {
		if (spec.sort || (!!order[1] && spec.item === "string")) return false;
		if (order[1] || spec.item !== "object") spec.sort = { field: order[1] ?? "", descending: /^(?:desc|\u964d\u5e8f)/i.test(order[2]) };
	}
	const unique = /^use unique ([\p{L}_][\p{L}\d_-]{0,47}) values$/iu.exec(clause)
		?? /^([\p{L}_][\p{L}\d_-]{0,47}?)\s*(?:\u5b57\u6bb5)?(?:\u5fc5\u987b\u552f\u4e00|\u4e0d\u80fd\u91cd\u590d|\u4e0d\u5f97\u91cd\u590d)$/u.exec(clause);
	if (unique) {
		if (spec.unique !== undefined || spec.item === "string") return false;
		spec.unique = unique[1];
	}
	return true;
}

function normalizeInstruction(clause: string): string {
	return clause.replace(/^\u8bf7?(?:\u53ea|\u4ec5)?(?:\u8f93\u51fa|\u8fd4\u56de|\u56de\u590d|\u751f\u6210|\u5199\u51fa|\u5217\u51fa)\s*/, "Return ")
		.replace(/(?:\uff0c|,)?\s{0,8}(?:\u4fdd\u5b58\u4e3a|\u5199\u5165|\u5199\u5230|\u5b58\u4e3a)\s*/u, " to ")
		.replace(/^(?:Return )(?:\u4e00\u4e2a\s*)?(?:\u5305\u542b|\u542b\u6709)?(?:\u6070\u597d|\u6b63\u597d)?\s*(\d{1,4})\s*\u4e2a(\u4e0d\u540c\u7684?|\u4e0d\u91cd\u590d\u7684?)?(\u5bf9\u8c61|\u5b57\u7b26\u4e32)\u7684\s*JSON\s*\u6570\u7ec4/i,
			(_, n, unique, item) => "Return a JSON array of " + n + (unique ? " distinct " : " ") + (item === "\u5bf9\u8c61" ? "objects" : "strings"))
		.replace(/^(?:Return )(?:\u4e00\u4e2a\s*)?JSON\s*\u6570\u7ec4(?:[\uff0c,]\s*(?:\u5305\u542b|\u5171|\u6070\u597d|\u6b63\u597d)?\s*(\d{1,4})\s*\u4e2a(\u5bf9\u8c61|\u5b57\u7b26\u4e32))?/i,
			(_, n, item) => "Return a JSON array" + (n ? " of " + n + (item === "\u5bf9\u8c61" ? " objects" : " strings") : ""))
		.replace(/^Return (?:\u6070\u597d|\u6b63\u597d)?\s*(\d{1,4})\s*(?:\u6761|\u884c)\s*(?:JSONL|JSON Lines)(?:\u8bb0\u5f55)?/i, "Return $1 JSONL records")
		.replace(/^Return (?:\u6070\u597d|\u6b63\u597d)?\s*(\d{1,4})\s*\u6761(?:\u8981\u70b9|\u9879\u76ee\u7b26\u53f7|\u5217\u8868\u9879)/, "Return $1 bullets");
}

/** Only direct, unambiguous instructions can bind an answer or a single relative file. */
export function inferOutput(prompt: string): OutputCondition | undefined {
	const limits: TextLimits = {};
	const clauses: string[] = [];
	let records: Records | undefined;
	let target: string | undefined;
	for (const line of instructions(prompt)) {
		if (line.includes("\x60")) continue;
		for (const raw of line.split(/[\uff1b;]|\uff0c(?=\u4e0d\u8d85\u8fc7|\u6700\u591a|\u9650|\u6bcf\u4e2a\u5bf9\u8c61|\u6bcf\u6761\u8bb0\u5f55|\u6309)/)) {
			if (!raw || /[?\uff1f]$/.test(raw)) continue;
			const clause = normalizeInstruction(raw.trim().replace(/[.!]$/, "").replace(/^please /i, ""));
			if (/^(?:do not|don't|never|avoid|no need to)\s+(?:\w+ )*(?:json|bullets?|words?|characters?)\b/i.test(clause)
				|| /^(?:\u8bf7)?(?:\u4e0d\u8981|\u907f\u514d|\u65e0\u9700|\u4e0d\u5fc5).{0,40}(?:JSON|\u8981\u70b9|\u5b57\u6570)/i.test(clause)) return;
			const directive = /^(?:write|save|return|output|reply with|respond with|give me|produce|export|generate|list)\s+(?:only )?(.+)$/i.exec(clause);
			let body = directive?.[1] ?? clause;
			const file = / (?:to|as) ((?:\.\/)?(?:[a-z0-9_-]+\/)*[a-z0-9_-]+\.(?:json|jsonl|ndjson|txt|md))$/i.exec(body);
			if (file && directive) {
				body = body.slice(0, file.index);
				if (target && target !== file[1]) return;
				target = file[1];
			}
			const spec = directive && parseRecords(body);
			if (file && directive && !spec && !/^(?:exactly )?\d{1,3} bullet|^it$|^the result$/i.test(body)) return;
			if (spec) {
				if (records) return;
				records = spec;
				continue;
			}
			const bullets = /^(?:exactly )?(\d{1,3}) bullet(?: points|s)(?:[ ,]+(?:in )?(?:at most|no more than) \d{1,4} (?:words|characters))?$/i.exec(body);
			if (bullets && directive) {
				if (limits.bullets !== undefined) return;
				limits.bullets = Number(bullets[1]);
				body = body.slice(body.toLowerCase().indexOf("bullet")).replace(/^bullet(?: points|s)[ ,]*/i, "");
			}
			const max = /^(?:(?:summarize|answer|reply|respond|keep it) )?(?:in )?(?:at most|no more than|max(?:imum)?(?: of)?) (\d{1,4}) (words?|characters?)$/i.exec(body);
			const chars = /^(?:\u8bf7)?(?:\u4e0d\u8d85\u8fc7|\u6700\u591a|\u9650)\s*(\d{1,4})\s*(?:\u5b57|\u4e2a\u5b57\u7b26)$/.exec(body);
			if (max || chars) {
				const unit = max?.[2].toLowerCase().startsWith("word") ? "words" : "characters";
				if (limits[unit] !== undefined) return;
				limits[unit] = Number(max?.[1] ?? chars?.[1]);
			}
			clauses.push(clause);
		}
	}
	if (records) {
		const spec = records;
		if (Object.keys(limits).length || !clauses.every(clause => applyClause(spec, clause))) return;
		if (spec.exact && [spec.unique, spec.sort?.field].some(key => key && !spec.keys?.includes(key))) return;
		return { target, summary: describe(spec), check: text => text.length <= maxOutput ? checkRecords(spec, text) : oversized };
	}
	const summary = Object.entries(limits).map(([unit, n]) => (unit === "bullets" ? "" : "max ") + n + " " + unit).join(" · ");
	if (summary) return { target, summary, check: text => text.length <= maxOutput ? checkText(limits, text) : oversized };
}
