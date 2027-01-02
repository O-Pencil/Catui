/**
 * [WHO]: Detects and masks secrets in text and embedded JSON
 * [FROM]: Catnip logging rules for text with no dynamically registered values
 * [TO]: Runner, prompt guards and reports
 * [HERE]: scripts/heuristic-learning/redaction.ts
 */

type LogValue = string | number | boolean | bigint | null | undefined | LogValue[] | { [key: string]: LogValue };

const SECRET_LABEL = `[A-Za-z0-9_.-]{0,64}(?:password|passwd|passphrase|secret|token|credential|authorization|cookie|api[_-]?key|private[_-]?key|signing[_-]?key)[A-Za-z0-9_.-]{0,64}`;

const BEARER_SECRET = /Bearer\s+[A-Za-z0-9._~+/=-]{8,}/giu;
const AUTH_HEADER_SECRET = /(authorization["']?\s*[=:]+\s*)[A-Za-z][A-Za-z0-9_-]{0,31}\s+[A-Za-z0-9._~+/=-]{8,}/giu;
const CREDENTIAL_ASSIGNMENT = new RegExp(
	String.raw`(["']?(?:${SECRET_LABEL})["']?\s*[=:]+\s*)(\[redacted\]|"[^"]*"|'[^']*'|[^\s,;)}\]]+)`,
	"giu",
);
const KNOWN_SECRET_PREFIXES =
	/(^|[^A-Za-z0-9_-])(?:(?:sk-ant|sk-|sk_|xai-|ghp_|gho_|ghu_|ghr_|ghs_|github_pat_|AKIA|xox[abeoprs]-|xapp-|glpat-|rk_live_|rk_test_)[A-Za-z0-9._-]{8,}|whsec_[A-Za-z0-9+/=._-]{8,}|AIza[A-Za-z0-9_-]{30,}|(?:npm|hf|gsk)_[A-Za-z0-9]{30,}|ASIA[A-Z0-9]{16}(?![A-Za-z0-9])|ya29\.[A-Za-z0-9_-]{20,}|oba1\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}|1\/\/0[A-Za-z0-9_-]{20,}|GOCSPX-[A-Za-z0-9_-]{20,}|(?:bot)?\d{6,12}:[A-Za-z0-9_-]{35}(?![A-Za-z0-9_-]))/g;
const WEBHOOK_URL_SECRET =
	/(https:\/\/(?:hooks\.slack\.com\/(?:services|workflows|triggers)\/|(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/(?:v\d+\/)?webhooks\/))(?!\[redacted\])[^\s"'<>?#)\]]+/giu;
const JSON_WEB_TOKEN = /(^|[^A-Za-z0-9_-])eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g;
const PEM_PRIVATE_KEY =
	/-----BEGIN [A-Z0-9 ]{0,40}PRIVATE KEY-----(?:[\s\S]{0,16384}?-----END [A-Z0-9 ]{0,40}PRIVATE KEY-----|(?:\\[rn]|\s)*[A-Za-z0-9+/=]{16,}[\s\S]*$)/gu;
const COOKIE_HEADER =
	/(\bcookie["']?\s*:\s*["']?)[^\s=;,"'\\]{1,256}=(?:\\.|"[^"\r\n\\]{0,4096}"(?=;|[ \t]*(?:[\r\n]|$))|[^\r\n"'\\])*/giu;
const QUERY_SECRET = /([?&](?:key|code|ticket|sig)=)(?!\[redacted\])(?=[^&#\s"'<>)\]]{0,256}\d)[^&#\s"'<>)\]]{8,}/giu;
const URL_PASSWORD = /(\b[a-z][a-z0-9+.-]{0,31}:\/\/[^\s:/?#@[\]"'<>]{0,256}:)[^\s/?#@"'<>]{1,256}(?=@)/giu;
const EMAIL = /[A-Z0-9._%+-]{1,64}@[A-Z0-9.-]{1,255}\.[A-Z]{2,24}/giu;
const SECRET_KEY = new RegExp(`^(?:${SECRET_LABEL}|keys?)$`, "iu");

const JSON_BARE_KEY = /("keys?"\s*:\s*)(\[redacted\]|"[^"]*"|'[^']*'|[^\s,;)}\]]+)/giu;

const HEADER_KEY = /^headers$/iu;

export function redactText(value: string): string {
	return redact(value, true);
}

export function containsSecret(value: string): boolean {
	return redact(value, true, "keep") !== value;
}

type UnscannedText = "drop" | "keep";

function redact(value: string, emails: boolean, unscanned: UnscannedText = "drop"): string {
	return redactSerializedJson(value, emails) ?? applyTextRules(redactEmbeddedJson(value, emails, unscanned), emails);
}

function redactKeyFormatsBeforeLabels(value: string): string {
	return value
		.replace(PEM_PRIVATE_KEY, "[redacted]")
		.replace(COOKIE_HEADER, "$1[redacted]")
		.replace(AUTH_HEADER_SECRET, "$1[redacted]")
		.replace(BEARER_SECRET, "[redacted]");
}

function redactKeyFormatsAfterLabels(value: string): string {
	return value
		.replace(URL_PASSWORD, "$1[redacted]")
		.replace(WEBHOOK_URL_SECRET, "$1[redacted]")
		.replace(KNOWN_SECRET_PREFIXES, "$1[redacted]")
		.replace(JSON_WEB_TOKEN, "$1[redacted]");
}

function applyTextRules(value: string, emails: boolean): string {
	const labeled = redactKeyFormatsBeforeLabels(value)
		.replace(CREDENTIAL_ASSIGNMENT, redactAssignedValue)
		.replace(JSON_BARE_KEY, redactAssignedValue)
		.replace(QUERY_SECRET, "$1[redacted]");
	const redacted = redactKeyFormatsAfterLabels(labeled);
	return emails ? redacted.replace(EMAIL, "[redacted-email]") : redacted;
}

const MAX_EMBEDDED_SCANS = 16;

const UNSCANNED = "[redacted-unscanned]";

const JSON_ONLY_SECRET_SHAPE = new RegExp(
	String.raw`"headers"\s*:|"(?:name|key)"\s*:\s*"(?:${SECRET_LABEL}|keys?)"|(?:^|[^A-Za-z0-9_.-])(?:["']?(?:${SECRET_LABEL})["']?|"keys?")\s*[=:]\s*[{[]`,
	"iu",
);

const JSON_ESCAPE = /\\(?:u([0-9A-Fa-f]{4})|(["\\/bfnrt]))/gu;

const JSON_ESCAPED_CHARACTERS: Record<string, string> = { b: "\b", f: "\f", n: "\n", r: "\r", t: "\t" };

function jsonUnescaped(text: string): string {
	return text.replace(JSON_ESCAPE, (_escape: string, code: string | undefined, character: string) =>
		code ? String.fromCharCode(Number.parseInt(code, 16)) : (JSON_ESCAPED_CHARACTERS[character] ?? character),
	);
}

function hidesSecret(text: string, emails: boolean): boolean {
	const decoded = jsonUnescaped(text);
	return JSON_ONLY_SECRET_SHAPE.test(decoded) || (decoded !== text && applyTextRules(decoded, emails) !== decoded);
}

function keptOrUnscanned(text: string, emails: boolean): string {
	return hidesSecret(text, emails) ? UNSCANNED : text;
}

function redactEmbeddedJson(value: string, emails: boolean, unscanned: UnscannedText): string {
	let result = "";
	let index = 0;
	let scans = 0;
	while (index < value.length) {
		const start = findPayloadStart(value, index);
		if (start < 0) break;
		if (scans >= MAX_EMBEDDED_SCANS) {
			if (unscanned === "keep") return result + value.slice(index, start) + keptOrUnscanned(value.slice(start), emails);
			return `${result + value.slice(index, start)}${UNSCANNED}`;
		}
		scans += 1;
		const end = findBalancedEnd(value, start);
		if (end < 0 && startsLikeJson(value, start)) {
			if (unscanned !== "keep" || hidesSecret(value.slice(start), emails))
				return `${result + value.slice(index, start)}${UNSCANNED}`;
		}
		const parsed = end < 0 ? null : parseRedacted(value.slice(start, end), emails);
		if (parsed === null) {
			if (end >= 0 && startsLikeJson(value, start)) {
				result +=
					value.slice(index, start) +
					(unscanned === "keep" ? keptOrUnscanned(value.slice(start, end), emails) : UNSCANNED);
				index = end;
				continue;
			}
			let next = start + 1;
			while (value[next] === "{" || value[next] === "[") next += 1;
			result += value.slice(index, next);
			index = next;
			continue;
		}
		result += value.slice(index, start) + parsed;
		index = end;
	}
	return result + value.slice(index);
}

const parseLogValue: (text: string) => LogValue = JSON.parse;

function parseRedacted(candidate: string, emails: boolean): string | null {
	try {
		const parsed = parseLogValue(candidate);
		const converted = convertValue(parsed, new Set<object>(), { emails, unscanned: "drop" });
		if (unchangedKeyCount(parsed, converted) === writtenKeyCount(candidate)) return candidate;
		return JSON.stringify(converted) ?? null;
	} catch {
		return null;
	}
}

function unchangedKeyCount(parsed: unknown, converted: unknown): number {
	if (parsed === null || typeof parsed !== "object") return parsed === converted ? 0 : -1;
	if (converted === null || typeof converted !== "object" || Array.isArray(parsed) !== Array.isArray(converted))
		return -1;
	const entries = Object.entries(parsed);
	const convertedEntries = Object.entries(converted);
	if (entries.length !== convertedEntries.length) return -1;
	let count = Array.isArray(parsed) ? 0 : entries.length;
	for (const [index, [key, value]] of entries.entries()) {
		const [convertedKey, convertedValue] = convertedEntries[index] ?? [];
		const inner = key === convertedKey ? unchangedKeyCount(value, convertedValue) : -1;
		if (inner < 0) return -1;
		count += inner;
	}
	return count;
}

function writtenKeyCount(text: string) {
	let count = 0;
	for (let index = 0; index < text.length; index += 1) {
		if (text[index] !== '"') continue;
		index += 1;
		while (index < text.length && text[index] !== '"') index += text[index] === "\\" ? 2 : 1;
		let next = index + 1;
		while (text[next] === " " || text[next] === "\t" || text[next] === "\n" || text[next] === "\r") next += 1;
		if (text[next] === ":") count += 1;
	}
	return count;
}

function startsLikeJson(value: string, start: number): boolean {
	for (let index = start + 1; index < value.length; index += 1) {
		const char = value[index];
		if (char === " " || char === "\t" || char === "\n" || char === "\r" || char === "{" || char === "[") continue;
		return char === '"';
	}
	return false;
}

function findPayloadStart(value: string, from: number): number {
	for (let index = from; index < value.length; index += 1) {
		const char = value[index];
		if (char === "{" || char === "[") return index;
	}
	return -1;
}

function findBalancedEnd(value: string, start: number): number {
	let depth = 0;
	let inString = false;
	let escaped = false;
	for (let index = start; index < value.length; index += 1) {
		const char = value[index];
		if (inString) {
			if (escaped) escaped = false;
			else if (char === "\\") escaped = true;
			else if (char === '"') inString = false;
			continue;
		}
		if (char === '"') inString = true;
		else if (char === "{" || char === "[") depth += 1;
		else if (char === "}" || char === "]") {
			depth -= 1;
			if (depth === 0) return index + 1;
			if (depth < 0) return -1;
		}
	}
	return -1;
}

function redactAssignedValue(_match: string, label: string, value: string): string {
	const quote = value.startsWith('"') ? '"' : value.startsWith("'") ? "'" : "";
	return `${label}${quote}[redacted]${quote}`;
}

function redactSerializedJson(value: string, emails: boolean): string | null {
	const trimmed = value.trim();
	if (!trimmed.startsWith("{") && !trimmed.startsWith("[")) return null;
	return parseRedacted(trimmed, emails);
}

interface ConversionRules {
	emails: boolean;
	unscanned: UnscannedText;
}

const MAX_CONVERSION_DEPTH = 32;

function convertValue(value: unknown, seen: Set<object>, rules: ConversionRules, depth = 0): LogValue {
	const text = (input: string) => redact(input, rules.emails, rules.unscanned);
	if (typeof value === "string") return text(value);
	if (value === null || typeof value === "number" || typeof value === "boolean") return value;
	if (Array.isArray(value)) {
		if (seen.has(value)) return "[circular]";
		if (depth >= MAX_CONVERSION_DEPTH) return "[too deep]";
		seen.add(value);
		return value.map((entry: LogValue) => convertValue(entry, seen, rules, depth + 1));
	}
	if (typeof value === "object") {
		if (seen.has(value)) return "[circular]";
		if (depth >= MAX_CONVERSION_DEPTH) return "[too deep]";
		seen.add(value);
		let entries: [string, unknown][];
		try {
			entries = Object.entries(value);
		} catch {
			return "[unserializable]";
		}
		const secretPair = entries.some(
			([key, entry]) => (key === "name" || key === "key") && typeof entry === "string" && SECRET_KEY.test(entry),
		);
		return Object.fromEntries(
			entries.map(([key, entry]): [string, LogValue] => [
				text(key),
				secretPair && key === "value" ? "[redacted]" : convertEntry(key, entry, seen, rules, depth),
			]),
		);
	}
	try {
		return text(String(value));
	} catch {
		return "[unserializable]";
	}
}

function convertEntry(key: string, entry: unknown, seen: Set<object>, rules: ConversionRules, depth: number): LogValue {
	if (SECRET_KEY.test(key)) return "[redacted]";
	const converted = convertValue(entry, seen, rules, depth + 1);
	if (!HEADER_KEY.test(key) || entry === null || typeof entry !== "object") return converted;
	return redactHeaderStrings(converted);
}

function redactHeaderStrings(value: LogValue): LogValue {
	if (typeof value === "string") return "[redacted]";
	if (Array.isArray(value)) return value.map(redactHeaderStrings);
	if (value !== null && typeof value === "object") {
		return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, redactHeaderStrings(entry)]));
	}
	return value;
}
