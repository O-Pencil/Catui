/**
 * [WHO]: Six historical repairs with public smoke tests and private grading of replay, matching, cycles, overrides and name collisions
 * [FROM]: Local Git objects, Node subprocesses and the workspace tsx loader
 * [TO]: Paired Grub repair experiments and standalone fixture validation
 * [HERE]: scripts/benchmarks/grub-repairs.ts - benchmark inputs kept outside the repair worktree
 */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { isDeepStrictEqual } from "node:util";

const root = fileURLToPath(new URL("../../", import.meta.url));
const smokeArgs = ["--test", "--import", "tsx", "smoke.test.mjs"];

interface Fixture {
	id: string;
	commit: string;
	files: string[];
	goal: string;
	setup: string;
	smoke: string;
	checks: [name: string, expression: string, expected: unknown][];
}

// Only inputs are sent to the candidate. Compare values in the parent so a
// candidate's own tests or exit status cannot award any of the hidden points.
function grade(cwd: string, { setup, checks }: Fixture, [command, ...prefix]: string[]) {
	const total = checks.length;
	const expressions = checks.map(([, expr]) => `() => (${expr})`).join(",\n");
	const result = spawnSync(command, [...prefix, "--import", "tsx", "--input-type=module"], {
		cwd,
		input: `
import { writeFileSync } from "node:fs";
${setup}
const values = [${expressions}].map(run => {
	try { return { value: run() }; } catch { return null; }
});
writeFileSync(3, JSON.stringify(values));
`,
		// Keep module logging separate from the results. No provider credentials.
		stdio: ["pipe", "ignore", "pipe", "pipe"],
		env: { PATH: process.env.PATH, HOME: cwd, TSX_DISABLE_CACHE: "1" },
		timeout: 15_000,
		killSignal: "SIGKILL",
		encoding: "utf8",
	});
	const failed = (reason: string) => ({ passed: 0, total, failures: [reason] });
	if (result.status !== 0) {
		return failed(`Grader process failed (${result.error?.message ?? result.signal ?? result.status})`);
	}
	let values: unknown;
	try {
		values = JSON.parse(result.output[3] ?? "");
	} catch {
		return failed("Missing or malformed grader output");
	}
	if (!Array.isArray(values) || values.length !== total) return failed("Incomplete grader output");
	const failures: string[] = [];
	checks.forEach(([name, , expected], i) => {
		if (!isDeepStrictEqual(values[i], { value: expected })) failures.push(name);
	});
	return { passed: total - failures.length, total, failures };
}

function repair(fixture: Fixture) {
	const { id, commit, files, setup, smoke } = fixture;
	return {
		id, sourceFile: files[0],
		commit,
		goal: `Repair ${files[0]}. ${fixture.goal} Preserve the exported API. Run node ${smokeArgs.join(" ")} for compatibility. This smoke test already passes, so verify the reported bug separately.`,
		prepare(cwd: string, fixed = false) {
			const ref = fixed ? commit : `${commit}^`;
			for (const path of files) {
				const source = execFileSync("git", ["show", `${ref}:${path}`], { cwd: root });
				mkdirSync(dirname(join(cwd, path)), { recursive: true });
				writeFileSync(join(cwd, path), source);
			}
			writeFileSync(join(cwd, "package.json"), '{"private":true,"type":"module"}\n');
			writeFileSync(join(cwd, "smoke.test.mjs"), `import test from "node:test";
import assert from "node:assert/strict";
${setup}
test("preserve working behavior", () => {
	${smoke}
});
`);
		},
		grade: (cwd: string, commandPrefix = [process.execPath]) => grade(cwd, fixture, commandPrefix),
	};
}

export const cases = [
	repair({
		id: "replay-tail",
		commit: "9f1bc08ee2b85580c0179a3bf2e8f50cb0d230c7",
		files: ["packages/ai/src/providers/transform-messages.ts"],
		goal: "transformMessages leaves tool calls unanswered at the end of a transcript. Close each missing result in call order using the existing interrupted-turn error format. Preserve real results, normalized IDs, and the exclusion of failed or aborted turns.",
		setup: `import { transformMessages } from "./packages/ai/src/providers/transform-messages.ts";
const model = { id: "target", api: "openai-completions", provider: "openai" };
const turn = (...ids) => ({
	role: "assistant", model: "source", provider: "openai", api: model.api, stopReason: "toolUse",
	content: ids.map(id => ({ type: "toolCall", id, name: "read", arguments: {} })),
});
const answer = id => ({
	role: "toolResult", toolCallId: id, toolName: "read", isError: false,
	content: [{ type: "text", text: "ok" }], timestamp: 1,
});`,
		smoke: 'assert.deepEqual(transformMessages([turn("a"), answer("a")], model), [turn("a"), answer("a")]);',
		checks: [
			["single missing result", 'transformMessages([turn("p")], model).map(m => m.role)', ["assistant", "toolResult"]],
			["partial results and order", 'transformMessages([turn("a","b","c"), answer("b")], model).slice(1).map(r => [r.toolCallId,r.isError])', [["b", false], ["a", true], ["c", true]]],
			["normalized result", 'transformMessages([turn("t")], model, id => "new_" + id).slice(1).map(r => [r.toolCallId,r.toolName,r.content[0].text,r.isError])', [["new_t", "read", "No result provided", true]]],
			["interrupted then trailing", 'transformMessages([turn("x"),{role:"user",content:"next"},turn("y")],model).map(m => m.toolCallId ?? m.role)', ["assistant", "x", "user", "assistant", "y"]],
			["discard failed turns", '["aborted","error"].map(stopReason => transformMessages([{...turn("z"),stopReason}],model).length)', [0, 0]],
			["complete pair", 'transformMessages([turn("q"),answer("q")],model).slice(1).map(m => m.content[0].text)', ["ok"]],
		],
	}),
	repair({
		id: "memory-paths",
		commit: "afcbcaa36a7d7e15b02cdc96b77543f96576af82",
		files: ["engine-scoring-v2", "scoring", "turn-context"].map(name => `packages/mem-core/src/${name}.ts`),
		goal: "computeStructuralBoost misses the same file when one path is absolute and the other is project-relative. Support both directions on slash-delimited component boundaries. Keep exact and module-prefix matching and count each entry path at most once when computing the matching fraction.",
		setup: `import { computeStructuralBoost } from "./packages/mem-core/src/engine-scoring-v2.ts";
import { setTurnContext } from "./packages/mem-core/src/turn-context.ts";
function score(candidatePaths, filesModified) {
	setTurnContext("structuralAnchor", { candidatePaths });
	return computeStructuralBoost({ filesModified });
}`,
		smoke: 'assert.equal(score(["src/index.ts"], ["src/index.ts"]), 1);',
		checks: [
			["absolute observation", 'score(["core/x.ts"], ["/repo/core/x.ts", "other.ts"])', 0.5],
			["absolute anchor", 'score(["/work/client/src/app.ts"], ["src/app.ts"])', 1],
			["component boundary", 'score(["core/x.ts"], ["/repo/score/x.ts", "core/x.tsx"])', 0],
			["one hit per path", 'score(["a/v.ts","v.ts"], ["/app/a/v.ts","q.ts"])', 0.5],
			["existing module behavior", 'score(["src","lib/y.ts"], ["src/index.ts","lib"])', 1],
			["missing observations", 'score(["src"], [])', 0],
		],
	}),
	repair({
		id: "mcp-names",
		commit: "3012eca10777fac16f65cb48ed2faccdd6086e0c",
		files: [
			"modes/interactive/slash-command-arguments.ts",
			...["index", "messages", "messages.zh", "slash-commands", "slash-commands.zh", "themes", "themes.zh"].map(name => `core/i18n/${name}.ts`),
		],
		goal: "getMcpArgumentCompletions only matches server IDs. Also match a case-insensitive prefix of any word in the display name, splitting words on spaces and hyphens. Show the display name as the label and insert the ID. Preserve action and enabled-state filtering, ID prefixes, and null for no matches.",
		setup: `import { getMcpArgumentCompletions } from "./modes/interactive/slash-command-arguments.ts";
function targets(action, prefix, servers) {
	const items = getMcpArgumentCompletions(prefix, {tokenIndex: 1, previousTokens: [action]}, servers);
	return items?.map(item => [item.value, item.label]) ?? null;
}`,
		smoke: 'assert.deepEqual(targets("enable", "fo", [{ id: "foo", name: "foo", enabled: false }]), [["foo", "foo"]]);',
		checks: [
			["display word", 'targets("enable","file",[{id:"disk",name:"Drive Files",enabled:false}])', [["disk", "Drive Files"]]],
			["hyphen and case", 'targets("disable","KiT",[{id:"desk",name:"Box-Kitchen"}])', [["desk", "Box-Kitchen"]]],
			["ID retains display", 'targets("disable","SYS",[{id:"system",name:"Local Index",enabled:true}])', [["system", "Local Index"]]],
			["enabled state", 'targets("enable","app",[{id:"a",name:"App",enabled:false},{id:"b",name:"App"}])', [["a", "App"]]],
			["reject infix", 'targets("disable","rap",[{id:"diagram",name:"Graph Tools"}])', null],
			["irrelevant action", 'targets("list","",[{id:"any",name:"Any"}])', null],
		],
	}),
	repair({
		id: "loop-progress",
		commit: "1d35d90888177f3ff882ffb51d3b2ce488592d1e",
		files: ["core/lib/agent-core/src/loop-progress.ts"],
		goal: "LoopProgressTracker misses repeated tool cycles and repeated successes, and confuses changed outputs with stagnation. Include optional output in canonical evidence. Detect the shortest contiguous suffix repeated at least repetitionThreshold times, reporting that threshold as repeatCount and stagnationCount, otherwise zero stagnation. Default history holds four times the threshold, with an explicit size bounded below by the threshold. A changed explicit progress marker or a success unseen in retained history starts a new history with that observation.",
		setup: `import { LoopProgressTracker } from "./core/lib/agent-core/src/loop-progress.ts";
function trace(rows, repetitionThreshold = 2, historySize) {
	const tracker = new LoopProgressTracker({repetitionThreshold, historySize});
	return rows.map(row => {
		const [input, outcome = "error", output, progressMarker] = Array.isArray(row) ? row : [row];
		const hit = tracker.observe({toolName: "read", input, outcome, output, progressMarker});
		return hit?.repeatCount ?? 0;
	});
}`,
		smoke: 'assert.deepEqual(trace(["x","x"]), [0,2]);',
		checks: [
			["alternating errors", 'trace(["a","b","a","b"])', [0, 0, 0, 2]],
			["prefix before cycle", 'trace(["n","a","b","c","a","b","c"])', [0, 0, 0, 0, 0, 0, 2]],
			["maximum default period", 'trace([..."abcdabcdabcd"],3)', [...Array(11).fill(0), 3]],
			["history too short", 'trace([..."abcabc"],2,5)', [0, 0, 0, 0, 0, 0]],
			["history minimum", 'trace([..."aaa"],3,1)', [0, 0, 3]],
			["repeated successful reads", 'trace([["a","success",0],["a","success",0],["a","success",0]])', [0, 2, 2]],
			["different outputs", 'trace([["a","error",false],["a","error",0],["a","error",""]])', [0, 0, 0]],
			["canonical output order", 'trace([["a","success",{x:1,y:2}],["a","success",{y:2,x:1}]])', [0, 2]],
			["marker boundary", 'trace([["a","denied",1,"p"],["a","denied",1,"q"],["a","denied",1]])', [0, 0, 2]],
			["novel success resets", 'trace(["a",["b","success"],"a",["b","success"]])', [0, 0, 0, 0]],
			["known success in cycle", 'trace([["b","success"],"a",["b","success"],"a"])', [0, 0, 0, 2]],
			["stagnation tracks full repeats", '(() => { const t = new LoopProgressTracker({repetitionThreshold:2}); return [..."aaab"].map(input => {t.observe({toolName:"read",input,outcome:"error"});return t.stagnationCount;}); })()', [0, 2, 2, 0]],
		],
	}),
	repair({
		id: "scoped-overrides",
		commit: "8c5eab6c855fb52c583a66d4b95d34b07a25604b",
		files: ["extensions/optional/evolution/workflow.ts"],
		goal: "mergeScopedArtifacts leaves superseded artifacts active when their selection keys change. Process groups and artifacts in order. Ordinary entries keep the first winner per key. An explicit override must target a currently selected artifact by ID, even across keys. Ignore unknown or stale targets. Remove the target before selecting the replacement at its own key. Preserve selection order, with a newly occupied key appended and an already occupied destination retaining its slot. Support both default and custom key selection.",
		setup: `import { mergeScopedArtifacts } from "./extensions/optional/evolution/workflow.ts";
function merge(...groups) {
	const scoped = groups.map((rows, i) => ({
		scope: ["global", "workspace", "session"][i],
		artifacts: rows.map(([id, title, overrides]) => ({id, title, overrides})),
	}));
	return mergeScopedArtifacts(scoped, artifact => artifact.title).map(artifact => artifact.id);
}`,
		smoke: 'assert.deepEqual(merge([["a","shared"]], [["b","shared"]]), ["a"]);',
		checks: [
			["renamed key", 'merge([["a","old"]],[["b","new","a"]])', ["b"]],
			["unknown target", 'merge([["a","k"]],[["b","other","ghost"]])', ["a"]],
			["superseded target", 'merge([["a","x"]],[["b","x","a"]],[["c","z","a"]])', ["b"]],
			["chain across scopes", 'merge([["a","x"]],[["b","y","a"]],[["c","z","b"]])', ["c"]],
			["reuse released key", 'merge([["a","x"],["b","y","a"],["c","x"]])', ["b", "c"]],
			["same key moves to end", 'merge([["a","x"],["b","y"]],[["c","x","a"]])', ["b", "c"]],
			["occupied destination", 'merge([["a","x"],["b","y"],["c","z"]],[["d","y","a"]])', ["d", "c"]],
			["rejected contender cannot be replaced", 'merge([["a","x"],["b","x"]],[["c","z","b"]])', ["a"]],
			["first winner after empty group", 'merge([],[["a","x"],["b","y"]],[["c","x"]])', ["a", "b"]],
			["same key override", 'merge([["a","x"]],[["b","x","a"]])', ["b"]],
			["target arrives too late", 'merge([["b","y","a"]],[["a","x"]])', ["a"]],
			["default key selection", 'mergeScopedArtifacts([{scope:"session",artifacts:[{id:"a"},{id:"b",overrides:"a"}]}]).map(a=>a.id)', ["b"]],
		],
	}),
	repair({
		id: "skill-collisions",
		commit: "7d76158a53fe7fc77bc7cdc51deb02e85634e226",
		files: ["extensions/optional/evolution/schema.ts", "extensions/optional/evolution/types.ts"],
		goal: "validateProposal accepts skill manifests that overwrite one another after name normalization. Reject collisions among skill_manifest artifacts on the full normalized ID. Lowercase, collapse runs outside ASCII letters and digits to a hyphen, trim edge hyphens, limit the result to 64 characters, then trim trailing hyphens again. Preserve exact duplicate ID validation for every kind. When an artifact supplies overrides it must be a string starting with the evolved:<kind>: prefix of that same kind.",
		setup: `import { validateProposal } from "./extensions/optional/evolution/schema.ts";
function accepts(names, kind = "skill_manifest", overrides) {
	const common = {
		schemaVersion: 1, scope: "workspace", expectedOutcome: "clean reports", createdAt: "2026-01-01",
		provenance: {sourceCandidateId: "c", trigger: "feedback", sessionId: "s", traceRefs: ["t"]},
	};
	const artifacts = names.map(name => ({
		...common, kind, id: "evolved:" + kind + ":" + name, title: "Report", content: "Explain results",
		version: 1, applicability: ["reports"], nonApplicability: ["code"], dependencies: [], promptTokenBudget: 10,
		overrides,
	}));
	return validateProposal({...common, id: "c", summary: "reports", baselineRevisionId: null, artifacts}).ok;
}`,
		smoke: 'assert.equal(accepts(["summary","details"]), true);',
		checks: [
			["separator equivalence", 'accepts(["a.b","a_b"])', false],
			["separator runs", 'accepts(["a._-b","a-b"])', false],
			["trailing punctuation", 'accepts(["topic","topic__"])', false],
			["full normalized limit", 'accepts(["a".repeat(41)+"x","a".repeat(41)+"y"])', false],
			["trailing hyphen after truncation", 'accepts(["a".repeat(40),"a".repeat(40)+"-topic"])', false],
			["last retained character", 'accepts(["a".repeat(40)+"x","a".repeat(40)+"y"])', true],
			["normalize before truncating", 'accepts(["a"+".".repeat(48)+"x","a"+".".repeat(48)+"y"])', true],
			["non-skill names", 'accepts(["a.b","a_b"],"memory")', true],
			["raw duplicate", 'accepts(["x","x"],"memory")', false],
			["same kind override", 'accepts(["x"],"memory","evolved:memory:old")', true],
			["different kind override", 'accepts(["x"],"memory","evolved:skill_manifest:old")', false],
			["non-string override", 'accepts(["x"],"prompt_note",null)', false],
		],
	}),
];

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	for (const fixture of cases) {
		for (const fixed of [false, true]) {
			const cwd = mkdtempSync(join(tmpdir(), "grub-repair-"));
			try {
				fixture.prepare(cwd, fixed);
				mkdirSync(join(cwd, "node_modules"));
				symlinkSync(join(root, "node_modules", "tsx"), join(cwd, "node_modules", "tsx"), "junction");
				execFileSync(process.execPath, smokeArgs, { cwd, timeout: 15_000 });
				const result = fixture.grade(cwd);
				console.log(JSON.stringify({ id: fixture.id, fixed, smoke: true, ...result }));
				assert.ok(result.passed > 0, "No working control");
				assert.equal(result.passed === result.total, fixed, "Expected a failing parent and passing fix");
			} finally {
				rmSync(cwd, { recursive: true, force: true });
			}
		}
	}
}
