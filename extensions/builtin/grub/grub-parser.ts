/**
 * [WHO]: Grub and ordinary verification command parsers, help and completions
 * [FROM]: Depends on ./grub-types, ./grub-i18n and ./verification/verification for contract kinds
 * [TO]: Consumed by extension entry point (./index.ts)
 * [HERE]: extensions/builtin/grub/grub-parser.ts - /grub commands, behavior contracts and manual review
 */

import type { ParsedGrubCommand } from "./grub-types.js";
import { grubText, type GrubLocale } from "./grub-i18n.js";
import { contractKinds, type ContractKind } from "./verification/verification.js";

interface TokenizedArgs {
	positional: string[];
	flags: Record<string, string | boolean>;
	error?: string;
}

type GrubArgumentCompletionContext = {
	commandName: string;
	argumentText: string;
	argumentPrefix: string;
	tokenIndex: number;
	previousTokens: string[];
};

type GrubCompletionItem = {
	value: string;
	label: string;
	description: string;
};

const ROOT_COMPLETIONS: readonly GrubCompletionItem[] = [
	{ value: "status", label: "status", description: "Show current progress" },
	{ value: "resume", label: "resume", description: "Continue a saved task" },
	{ value: "verify", label: "verify", description: "Review a task started with --manual" },
	{ value: "stop", label: "stop", description: "Stop the current task" },
	{ value: "help", label: "help", description: "Show usage help" },
];

const descriptions: Record<ContractKind, string> = {
	bugfix: "Reproduce a bug before edits and verify the repair against frozen checks",
	feature: "Freeze examples of the new behavior before implementing it",
	refactor: "Record original behavior and verify it stays unchanged",
	checks: "Freeze project checks across the whole task",
};
const modeFlags = new Set<string>([...contractKinds, "manual"]);
const CONTRACT_FLAGS: readonly GrubCompletionItem[] = [
	...contractKinds.map(kind => ({ value: `--${kind}`, label: `--${kind}`, description: descriptions[kind] })),
	{ value: "--spec", label: "--spec", description: "Use a project .mjs specification with a behavior contract" },
];
const START_FLAG_COMPLETIONS: readonly GrubCompletionItem[] = [
	...CONTRACT_FLAGS,
	{ value: "--max-iter", label: "--max-iter", description: "Limit total work rounds" },
	{ value: "--manual", label: "--manual", description: "Require local acceptance for tasks without automated tests" },
	{ value: "--max-fail", label: "--max-fail", description: "Stop after repeated failed rounds" },
];

const STATUS_FLAG_COMPLETIONS: readonly GrubCompletionItem[] = [
	{ value: "--json", label: "--json", description: "Show full saved details" },
];

function scanTokens(input: string): string[] {
	const tokens: string[] = [];
	let current = "";
	let quoted = false;
	let quote: "'" | '"' | undefined;
	let escaping = false;

	for (const char of input.trim()) {
		if (escaping) {
			current += char;
			escaping = false;
			continue;
		}
		if (char === "\\" && quote !== "'") {
			escaping = true;
			continue;
		}
		if ((char === "'" || char === '"') && !quote) {
			quote = char;
			quoted = true;
			continue;
		}
		if (char === quote) {
			quote = undefined;
			continue;
		}
		if (/\s/.test(char) && !quote) {
			if (current || quoted) {
				tokens.push(current);
				current = "";
				quoted = false;
			}
			continue;
		}
		current += char;
	}

	if (escaping) current += "\\";
	if (current || quoted) tokens.push(current);
	return tokens;
}

function tokenize(input: string): TokenizedArgs {
	const tokens = scanTokens(input);
	const positional: string[] = [];
	const flags: Record<string, string | boolean> = {};
	const knownValueFlags = new Set(["max-iter", "max-iterations", "max-fail", "max-failures"]);
	for (let i = 0; i < tokens.length; i += 1) {
		const tok = tokens[i];
		if (tok === "--") {
			positional.push(...tokens.slice(i + 1));
			break;
		}
		if (!tok.startsWith("--")) {
			positional.push(tok);
			continue;
		}
		const eq = tok.indexOf("=");
		const key = tok.slice(2, eq === -1 ? undefined : eq);
		const value = eq === -1 ? undefined : tok.slice(eq + 1);
		if (modeFlags.has(key)) {
			if (value !== undefined) return { positional, flags, error: `--${key} takes no value.` };
			if (flags[key]) return { positional, flags, error: `Use --${key} only once.` };
			flags[key] = true;
		} else if (key === "spec") {
			if (flags.spec) return { positional, flags, error: "Use --spec only once." };
			const path = value ?? tokens[++i];
			if (!path || path.startsWith("--") || !path.endsWith(".mjs")) {
				return { positional, flags, error: "Use --spec <file.mjs> with a project file." };
			}
			flags.spec = path;
		} else if (key === "json") {
			flags.json = value ?? true;
		} else if (knownValueFlags.has(key) && (value !== undefined || tokens[i + 1]?.startsWith("--") === false)) {
			flags[key] = value ?? tokens[++i];
		} else {
			positional.push(tok);
		}
	}
	return { positional, flags };
}

function filterCompletions(
	items: readonly GrubCompletionItem[],
	argumentPrefix: string,
): GrubCompletionItem[] | null {
	const prefix = argumentPrefix.trim().toLowerCase();
	const matches = items.filter((item) => item.value.startsWith(prefix));
	return matches.length > 0 ? [...matches] : null;
}

export function getGrubArgumentCompletions(
	argumentPrefix: string,
	context?: GrubArgumentCompletionContext,
): GrubCompletionItem[] | null {
	if (context?.previousTokens.includes("--")) return null;
	if (argumentPrefix.trim().startsWith("--")) {
		const firstToken = context?.previousTokens[0]?.toLowerCase();
		return filterCompletions(
			firstToken === "status" || firstToken === "list"
				? STATUS_FLAG_COMPLETIONS
				: START_FLAG_COMPLETIONS,
			argumentPrefix,
		);
	}

	if (!context || context.tokenIndex === 0) {
		return filterCompletions(ROOT_COMPLETIONS, argumentPrefix);
	}

	return null;
}

function parsePositiveInt(value: string | boolean | undefined): number | undefined {
	if (typeof value !== "string") return undefined;
	const n = Number.parseInt(value, 10);
	if (!Number.isFinite(n) || n <= 0) return undefined;
	return n;
}

function contractOptions(flags: TokenizedArgs["flags"]) {
	const kinds = contractKinds.filter(kind => flags[kind]);
	const spec = typeof flags.spec === "string" ? flags.spec : undefined;
	const kind = kinds[0] ?? (spec ? "checks" : undefined);
	const conflict = kinds.length > 1 || (flags.manual && kind);
	return { kind, spec, conflict };
}

export function getVerifyCompletions(prefix: string) {
	return filterCompletions([
		{ value: "status", label: "status", description: "Inspect the current request check" },
		{ value: "off", label: "off", description: "Disable automatic feedback in this session" },
		{ value: "on", label: "on", description: "Enable local format and code feedback" },
		...CONTRACT_FLAGS,
	], prefix);
}

type VerifyCommand = { type: "status" | "on" | "off" } | { type: "help"; reason?: string }
	| { type: "arm"; kind: ContractKind; spec?: string };

export function parseVerifyCommand(input: string): VerifyCommand {
	const raw = input.trim();
	if (!raw || raw === "status") return { type: "status" };
	if (raw === "on" || raw === "off") return { type: raw };
	const { positional, flags, error } = tokenize(raw);
	const { kind, spec, conflict } = contractOptions(flags);
	if (error || conflict || !kind || positional.length || Object.keys(flags).some(k => k !== kind && k !== "spec")) {
		return { type: "help", reason: error };
	}
	return { type: "arm", kind, spec };
}

export function parseGrubCommand(input: string): ParsedGrubCommand {
	const raw = input.trim();
	if (!raw) {
		return { type: "help", reason: "empty" };
	}

	const { positional, flags, error } = tokenize(raw);
	if (error) return { type: "help", reason: error };
	const { kind, spec, conflict } = contractOptions(flags);
	if (conflict) {
		return { type: "help", reason: "Use --checks, --bugfix, --feature, --refactor or --manual separately." };
	}
	// Explicit contract goals can start with command words such as "stop duplicating messages".
	const first = kind ? "" : positional[0]?.toLowerCase() ?? "";
	if (first === "verify" && positional.length === 1) return { type: "verify" };

	if (first === "status" || first === "list") {
		const json = flags.json === true || flags.json === "true" || positional.includes("--json");
		return { type: "status", json };
	}
	if (first === "stop" || first === "clear" || first === "cancel") {
		return { type: "stop" };
	}
	if (first === "resume" || first === "continue") {
		return { type: "resume" };
	}
	if (first === "help") {
		return { type: "help" };
	}

	const goal = positional.join(" ").trim();
	if (!goal) {
		return { type: "help", reason: "empty" };
	}

	return {
		type: "start",
		goal,
		...(flags.manual === true ? { manual: true } : {}),
		...(kind ? { kind } : {}),
		...(spec ? { spec } : {}),
		maxIterations: parsePositiveInt(flags["max-iter"]) ?? parsePositiveInt(flags["max-iterations"]),
		maxConsecutiveFailures: parsePositiveInt(flags["max-fail"]) ?? parsePositiveInt(flags["max-failures"]),
	};
}

export function buildGrubHelp(reason?: string, locale: GrubLocale = "en"): string {
	const text = grubText(locale);
	const lines: string[] = [];
	if (reason) {
		lines.push(`${text.prefix} ${reason}`);
	}
	lines.push(...text.usage);
	for (const kind of contractKinds) lines.push(`/grub --${kind} <goal> — ${descriptions[kind]}`);
	lines.push("Use --spec <file.mjs> alone for project-wide checks or add it to a focused mode.");
	lines.push("Use --manual for non-automated work. Inspect the checklist and run /grub verify to accept it locally.");
	return lines.join("\n");
}
