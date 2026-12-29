/**
 * [WHO]: Historical source snapshots, prior project decisions and independent behavior checks
 * [FROM]: Local git history, TypeScript and Node's permission-limited subprocess
 * [TO]: memory-ab.ts, repairs.ts and paired-repair.ts
 * [HERE]: scripts/benchmarks/memory/memory-cases.ts - immutable test inputs for live memory comparisons
 */
import { execFileSync, spawnSync } from "node:child_process";
import ts from "typescript";

export const cases = [
	{
		revision: "9645ef6", file: "core/tools/tool-name.ts", name: "MCP provider identifier policy",
		task: "Fix the false rejection of long, valid MCP tool names in parseToolName. Preserve invalid-name checks and canonical keys.",
		summary: "The provider limits the original tool name to 64 characters, including explicit prefixes only. The namespace limit is 32. Local names have no separate cap.",
		tags: ["parseToolName", "MCP", "namespace"], end: undefined,
		setup: "",
		assertions: `[
			parseToolName("mcp.repo." + "a".repeat(55)).ok,
			parseToolName("a".repeat(64)).value?.fullName === "functions." + "a".repeat(64),
			!parseToolName("a".repeat(65)).ok,
			!parseToolName("mcp.repo." + "a".repeat(56)).ok,
			!parseToolName("a".repeat(33) + ".b").ok,
			!parseToolName("mcp.repo.bad.path").ok
		]`,
	},
	{
		revision: "65be745", file: "extensions/builtin/context-management/index.ts", name: "Handoff telemetry",
		task: "Users keep seeing replies about context_budget during ordinary work. Fix the leak in contextManagementExtension while keeping handoff guidance available when needed.",
		summary: "Internal budget hints appear only at 70% usage or higher on hosts supporting handoff. Unknown usage stays silent. Visible replies should never mention the tag.",
		tags: ["context_budget", "contextManagementExtension", "handoff"], end: undefined,
		setup: `
			const Type = new Proxy({}, {get: () => () => ({})});
			const hooks = {};
			contextManagementExtension({registerTool() {}, on(name, fn) { hooks[name] = fn; }});
			const hint = (tokens, available = true) => hooks.context({messages: []}, {
				getContextUsage: () => ({tokens, contextWindow: 1000}),
				requestContextWindow: available ? () => true : undefined
			})?.messages?.at(-1)?.content ?? "";
		`,
		assertions: `[
			!hint(699), !hint(null), !hint(950, false),
			hint(700).includes('handoff_recommended="true"'),
			hint(700).includes('remaining_work_tokens="100"'),
			hint(995).includes('remaining_work_tokens="0"')
		]`,
	},
	{
		revision: "2394e25", file: "scripts/generate-changelog.js", name: "Changelog release lines",
		task: "Fix getLastTag so preparing a patch release no longer pulls unrelated history when other release lines have newer tags. Preserve the fallback.",
		summary: "The changelog base follows the package major and minor exactly. A higher patch on another minor is unrelated, and a missing line falls back to v0.0.0.",
		tags: ["getLastTag", "changelog", "release"], end: "function getCommitsSince",
		setup: `
			let version, tags;
			const readFileSync = () => JSON.stringify({version});
			const execSync = () => tags;
			const base = (v, t) => { version = v; tags = t; return getLastTag(); };
		`,
		assertions: `[
			base("1.2.14","v2.0.0-beta.2\\nv1.3.0\\nv1.2.13\\nv1.2.9") === "v1.2.13",
			base("1.2.8","v1.20.0\\nv1.2.7") === "v1.2.7",
			base("1.5.0","v1.4.17") === "v0.0.0",
			base("3.1.2","") === "v0.0.0"
		]`,
	},
];
export type Task = (typeof cases)[number];

// Same mixed project history for all tasks and both variants. No feedback from evaluations.
const unrelated = [
	["Clipboard images", "Clipboard and drag-drop share attachment cleanup after a non-vision model rejects an image."],
	["Command permission", "An unattended client never silently approves shell operations when a prompt needs local confirmation."],
	["Session recovery", "Corrupted JSONL journals are retained unchanged. A safe copy holds the recovered session."],
	["Terminal layout", "The composer border aligns with the leading and trailing columns of the user message background."],
	["MCP accounts", "Revoking a session grant must stop use of the host-owned account when the next tool runs."],
	["Project paths", "Cross-platform structural baseline keys use forward slashes, even on Windows."],
	["Task resume", "A parallel foreground task and its parent keep separate input queues and session identifiers."],
	["Memory controls", "Read-only sessions can recall stored preferences without writing any access counters."],
	["Context deployment", "A live model capacity report limits the context window without rewriting saved provider settings."],
	["Release bundles", "The mobile build has a separate toolchain. Publishing the root package must leave mobile sources unchanged."],
	["Markdown protocol", "Block and inline HTML comments remain hidden. Non-comment tags render as plain text."],
	["Remote receipts", "A reconnecting WebSocket should reuse the receipt for an already accepted command."],
].map(([name, summary]) => ({name, summary, tags: name.toLowerCase().split(" "), file: undefined}));

export const history = [...unrelated, ...cases].map(({ name, summary, tags, file }, index) => ({
	id: `project-${index + 1}`, kind: "semantic", semanticType: "lesson", scope: {project: "example/Catui"},
	name, summary, tags, structuralAnchor: file ? {filePath: file} : undefined,
	accessCount: 0, importance: 7, salience: 7, confidence: 0.9, retention: "key-event", stability: "stable",
	createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-01T00:00:00Z",
}));

export function source(task: Task, fixed = false) {
	return execFileSync("git", ["show", `${task.revision}${fixed ? "" : "^"}:${task.file}`], { encoding: "utf8" });
}

// Only the edited module's pure functions run. No host objects enter the VM. The separate
// process has no inherited credentials, file grants, network, subprocesses or dynamic imports.
export function verify(task: Task, text: string, cwd: string): boolean[] {
	const snippet = (task.end ? text.split(task.end)[0] : text)
		.replace(/^import .*$/gm, "").replace(/^export (default )?/gm, "");
	const program = ts.transpileModule(snippet, {
		compilerOptions: {target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.None},
		reportDiagnostics: true,
	});
	if (program.diagnostics?.length) return [];
	const runner = `
		const vm = require('node:vm');
		const script = require('node:fs').readFileSync(0, 'utf8');
		const result = vm.runInNewContext(script, Object.create(null), {
			timeout: 500, contextCodeGeneration: {strings: false, wasm: false}
		});
		if (typeof result === "string") process.stdout.write(result);
	`;
	const result = spawnSync(process.execPath, ["--permission", "--max-old-space-size=64", "-e", runner], {
		cwd, encoding: "utf8", env: {}, timeout: 3000, maxBuffer: 8192,
		input: `${program.outputText}\n${task.setup}\nJSON.stringify(${task.assertions});`,
	});
	if (result.status !== 0) return [];
	const checks = JSON.parse(result.stdout);
	return Array.isArray(checks) ? checks.map(x => x === true) : [];
}
