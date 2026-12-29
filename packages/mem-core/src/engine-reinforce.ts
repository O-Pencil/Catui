/**
 * [WHO]: createRecallFeedback and verificationName track exposure, matched edits and verified outcomes per request
 * [FROM]: Local event keys, scoped legacy and V2 memory stores, verified promotion policy
 * [TO]: extension.ts observes existing tool and agent lifecycle events
 * [HERE]: packages/mem-core/src/engine-reinforce.ts - evidence for learning, isolated from retrieval
 */
import { createHash } from "node:crypto";
import { basename, join } from "node:path";
import type { NanomemConfig } from "./config.js";
import { keysOf } from "./event-recall.js";
import { fileStamp, textKeys, workspaceFile } from "./event-signals.js";
import { isCurrentSemantic, sameOwner } from "./memory-correction.js";
import { promoteVerifiedMemory } from "./reconsolidate-v2.js";
import { readJson, writeJson } from "./store.js";
import { getV2Paths } from "./store-v2.js";
import type { MemoryEntry } from "./types.js";
import type { EpisodeFacet, EpisodeMemory, ProceduralMemory, SemanticMemory } from "./types-v2.js";

export type FeedbackEntry = EpisodeMemory | EpisodeFacet | SemanticMemory | ProceduralMemory | MemoryEntry;

interface Candidate {
	entry: FeedbackEntry;
	keys: Set<string>;
}

interface Use {
	entry: FeedbackEntry;
	path: string;
	checks: Map<string, boolean>;
}

function eligible(entry: FeedbackEntry, cfg: NanomemConfig, project: string): boolean {
	if (entry.archivedAt || !sameOwner(entry.scope, cfg.defaultScope)) return false;
	if (!("kind" in entry)) return entry.project === project;
	if (entry.scope?.project !== project) return false;
	if (entry.kind === "semantic" && !isCurrentSemantic(entry)) return false;
	if (entry.kind === "procedural" && (entry.supersededById || entry.status === "deprecated" || entry.status === "superseded")) return false;
	return true;
}

/** Prefer corroborating identifiers and abstain if the edit cannot distinguish two memories. */
function matchEdit(candidates: Iterable<Candidate>, path: string, args: Record<string, unknown>, root: string) {
	const changed = [args.newText, args.new_string, args.content]
		.filter((text): text is string => typeof text === "string").join("\n");
	const symbols = textKeys(changed, root).filter(key => key.startsWith("symbol:"));
	const best: FeedbackEntry[] = [];
	let highest = 0;
	for (const { entry, keys } of candidates) {
		const fileMatches = keys.has("file:" + path);
		if (!fileMatches && [...keys].some(key => key.startsWith("file:"))) continue;
		const symbolMatches = symbols.some(key => keys.has(key));
		const score = (fileMatches ? 2 : 0) + (symbolMatches ? 1 : 0);
		if (!score || score < highest) continue;
		if (score > highest) {
			best.length = 0;
			highest = score;
		}
		best.push(entry);
	}
	if (best.length < 2) return best[0];

	// A compiled procedure inherits its episode's triggers. Only its declared sources
	// can share the winning score without making attribution ambiguous.
	const procedure = best.find((entry): entry is ProceduralMemory => "kind" in entry && entry.kind === "procedural");
	if (!procedure) return;
	const sameSource = best.every(entry => entry === procedure || ("kind" in entry && (
		(entry.kind === "episode" && procedure.sourceEpisodeIds?.includes(entry.id)) ||
		(entry.kind === "facet" && procedure.sourceFacetIds?.includes(entry.id)) ||
		(entry.kind === "semantic" && entry.sourceEpisodeIds?.length === 1
			&& procedure.sourceEpisodeIds?.includes(entry.sourceEpisodeIds[0]!))
	)));
	return sameSource ? procedure : undefined;
}

// Only standalone foreground checks have attributable exit status. Neither the command
// nor any part of its output is copied into durable memory.
const checkCommand = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:test|build|typecheck)(?::[\w.-]+)?|node --test|(?:npx )?(?:vitest run|jest|tsc --noEmit)|(?:python3? -m )?pytest|(?:cargo|go|make|dotnet) (?:test|build))(?: |$)/;
const nonCheck = /(?:^| )(?:--?(?:help|version|dry-run|listTests|list-tests|listFilesOnly|collect-only|co|setup-plan|if-present|passWithNoTests|showConfig|watch|h|V)|list|help)(?:[= ]|$)/i;
const makePreview = /^make .* (?:-[nqt]|--(?:just-print|recon|question|touch))(?: |$)/;
const noTests = /\b(?:no tests?(?: files?)? (?:found|to run|collected)|no test files|tests?\s*[:=]?\s*0\b|0 (?:tests?|items?)\b|1\.\.0\b)/i;
const noPass = /\b(?:0 (?:passing|passed)|pass\s*[:=]?\s*0)\b/i;
const incomplete = /\b(?:timed out|timeout exceeded|permission denied|command not found|missing script|(?:command|process) (?:aborted|cancell?ed|killed))\b/i;
const placeholderScript = /^\s*>\s*(?:true|echo|exit 0)(?:\s|$)/m;

export function verificationName(value: unknown): string | undefined {
	if (typeof value !== "string" || value.length > 512) return;
	const command = value.trim();
	if (!/^[\w@ .:/=-]+$/.test(command) || nonCheck.test(command) || makePreview.test(command)) return;
	return checkCommand.exec(command)?.[0].split(":")[0]?.trim();
}

function validation(
	action: Use, args: Record<string, unknown>, isError: boolean, resultText: string, exitCode?: number,
) {
	if (args.run_in_background || args.task_id || typeof args.command !== "string") return;
	const command = args.command.trim();
	if (!verificationName(command)) return;
	const tests = command.match(/[\w./-]+\.(?:test|spec)\.[a-z]+/gi);
	if (tests && !tests.some(test =>
		basename(test).replace(/\.(?:test|spec)\./, ".") === basename(action.path).replace(/\.(?:test|spec)\./, "."))) return;
	const text = resultText.slice(-8192).replace(/\x1b\[[0-9;]*m/g, "");
	if (noTests.test(text) || incomplete.test(text) || placeholderScript.test(text)) return;
	// Catui throws on foreground failure and includes the exit code in its final line.
	const code = exitCode ?? (isError ? Number(text.match(/Command exited with code (\d+)\s*$/)?.[1]) : NaN);
	if (!Number.isInteger(code) || code < 0 || code >= 124 || (code === 0 && (isError || noPass.test(text)))) return;
	const key = createHash("sha256").update(command).digest("hex");
	action.checks.set(key, code === 0);
}

function tableFor(dir: string, entry: FeedbackEntry): string {
	if ("kind" in entry) {
		const paths = getV2Paths(dir);
		return {
			semantic: paths.semanticPath, procedural: paths.proceduralPath,
			episode: paths.episodesPath, facet: paths.facetsPath,
		}[entry.kind];
	}
	const name = {
		fact: "knowledge", decision: "knowledge", entity: "knowledge", lesson: "lessons",
		event: "events", preference: "preferences", pattern: "facets", struggle: "facets",
	}[entry.type];
	return join(dir, name + ".json");
}

function applyOutcome(entry: FeedbackEntry, passed: boolean, cfg: NanomemConfig, now: string) {
	entry.salience = Math.max(1, Math.min(10, (entry.salience ?? entry.importance) + (passed ? 1 : -2)));
	if (passed) entry.accessCount = (entry.accessCount ?? 0) + 1;
	if (!("kind" in entry)) {
		if (passed) entry.lastAccessed = now;
		const strength = entry.strength ?? cfg.halfLife[entry.type] ?? 30;
		entry.strength = Math.max(1, passed ? strength * cfg.strengthGrowthFactor : strength / cfg.strengthGrowthFactor);
		return;
	}
	if (passed) entry.lastAccessedAt = now;
	entry.confidence = Math.min(1, Math.max(0, entry.confidence + (passed ? 0.05 : -0.15)));
	entry.verification = {
		passed: (entry.verification?.passed ?? 0) + Number(passed),
		failed: (entry.verification?.failed ?? 0) + Number(!passed),
		lastOutcome: passed ? "passed" : "failed", at: now,
	};
	if (!passed && entry.kind === "procedural") entry.status = "draft";
	if (passed && entry.kind !== "semantic") promoteVerifiedMemory(entry);
}

/** Update current rows only. A deletion, correction or new revision cancels pending credit. */
async function saveOutcomes(cfg: NanomemConfig, project: string, root: string, actions: Use[]) {
	const byPath = new Map<string, Use[]>();
	for (const action of actions) {
		if (!action.checks.size) continue;
		const path = tableFor(cfg.memoryDir, action.entry);
		if (!byPath.has(path)) byPath.set(path, []);
		byPath.get(path)!.push(action);
	}
	const now = new Date().toISOString();
	for (const [path, uses] of byPath) {
		const rows = await readJson<FeedbackEntry[]>(path, []);
		if (!Array.isArray(rows)) continue;
		let changed = false;
		for (const { entry, checks, path: changedPath } of uses) {
			const current = rows.find(row => row?.id === entry.id && eligible(row, cfg, project));
			if (!current) continue;
			if ("kind" in entry && (!("kind" in current) || current.kind !== entry.kind || current.updatedAt !== entry.updatedAt)) continue;
			if (entry.summary !== current.summary || ("detail" in entry && entry.detail !== ("detail" in current ? current.detail : undefined))) continue;
			const passed = ![...checks.values()].includes(false);
			if (passed && "kind" in current) {
				const source = current.triggers?.files.find(file => file.path === changedPath);
				if (source?.stamp) {
					const stamp = await fileStamp(root, changedPath);
					if (!stamp) continue;
					source.stamp = stamp;
				}
			}
			applyOutcome(current, passed, cfg, now);
			changed = true;
		}
		if (changed) await writeJson(path, rows);
	}
}

/** One instance per extension, with no global cache or background work. */
export function createRecallFeedback(cfg: NanomemConfig, project: string, root = process.cwd()) {
	const exposed = new Map<string, Candidate>();
	const actions = new Map<FeedbackEntry, Use>();
	let generation: number | undefined;
	let current: Use | undefined;
	function reset() {
		generation = undefined;
		current = undefined;
		exposed.clear();
		actions.clear();
	}
	return {
		begin(policyGeneration: number) {
			reset();
			generation = policyGeneration;
		},
		expose(entries: FeedbackEntry[]) {
			if (generation === undefined) return;
			for (const entry of entries) {
				if (!eligible(entry, cfg, project)) continue;
				const key = ("kind" in entry ? entry.kind : entry.type) + ":" + entry.id;
				if (!exposed.has(key)) exposed.set(key, { entry, keys: keysOf(entry, root) });
			}
		},
		observe(toolName: string, args: Record<string, unknown>, isError: boolean, resultText: string, exitCode?: number) {
			if (generation === undefined || !exposed.size) return;
			if (toolName === "edit" || toolName === "write") {
				if (isError) return;
				current = undefined;
				const path = workspaceFile(root, args.path ?? args.file_path ?? args.file);
				if (!path) return;
				// A check on the previous contents cannot validate the new revision.
				for (const [prior, action] of actions) if (action.path === path) actions.delete(prior);
				const entry = matchEdit(exposed.values(), path, args, root);
				if (!entry) return;
				current = { entry, path, checks: new Map() };
				actions.set(entry, current);
			} else if (toolName === "bash" && current) {
				validation(current, args, isError, resultText, exitCode);
			}
		},
		async finish(policyGeneration: number, success: boolean) {
			const completed = success && generation === policyGeneration ? [...actions.values()] : [];
			reset();
			if (completed.length) await saveOutcomes(cfg, project, root, completed);
		},
	};
}
