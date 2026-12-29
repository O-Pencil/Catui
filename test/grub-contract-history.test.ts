/**
 * [WHO]: Exercises portable Grub feature checks and behavior snapshots on four historical changes
 * [FROM]: Local Git objects, reusable project specs, isolated TypeScript fixtures, tsx and the production verifier executable
 * [TO]: Offline regression checks for feature acceptance and refactor equivalence
 * [HERE]: test/grub-contract-history.test.ts - no model, repository checkout changes or network
 */
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const runner = join(root, "extensions/builtin/grub/verification/runner.mjs");
const git = { cwd: root, env: { ...process.env, GIT_NO_LAZY_FETCH: "1" } };

// Keep the specs byte-identical across runs. Place moved historical modules
// at their current paths in the temporary project without changing the source.
function currentPath(file: string): string {
	return file.replace("extensions/defaults/grub/", "extensions/builtin/grub/")
		.replace("packages/ai/src/", "core/lib/ai/src/");
}

function history(
	policy: { kind: "feature"; unmet: number } | { kind: "refactor" }, name: string, revision: string,
	files: string[], spec: string, regression: [string, string],
) {
	const parent = revision + "^";
	const available = spawnSync("git", ["rev-parse", "--verify", parent], { ...git, stdio: "ignore" });
	assert.ifError(available.error);
	test(policy.kind + " " + name, { skip: available.status === 0 ? false : "Historical parent unavailable" }, t => {
		const cwd = mkdtempSync(join(tmpdir(), "grub-history-"));
		t.after(() => rmSync(cwd, { recursive: true, force: true }));
		writeFileSync(join(cwd, "package.json"), '{"private":true,"type":"module"}');
		symlinkSync(join(root, "node_modules"), join(cwd, "node_modules"), "junction");
		const path = "scripts/benchmarks/behavior/" + spec + ".mjs";
		mkdirSync(dirname(join(cwd, path)), { recursive: true });
		copyFileSync(join(root, path), join(cwd, path));
		function materialize(ref: string) {
			for (const file of files) {
				const target = join(cwd, currentPath(file));
				mkdirSync(dirname(target), { recursive: true });
				writeFileSync(target, execFileSync("git", ["show", ref + ":" + file], git));
			}
		}
		function run(...args: string[]) {
			const env = { ...process.env };
			delete env.NODE_TEST_CONTEXT;
			const result = spawnSync(process.execPath, ["--import", "tsx", runner, ...args, path], {
				cwd, env, encoding: "utf8", timeout: 40_000,
			});
			assert.ifError(result.error);
			return { status: result.status, output: result.stdout + result.stderr };
		}

		function verified(phase: "baseline" | "candidate", ...args: string[]): string {
			const { status, output } = run(...args);
			assert.equal(status, 0, output);
			const match = /^GRUB_PROOF (.+)$/m.exec(output);
			assert.ok(match, output);
			const proof = JSON.parse(match[1]);
			assert.match(proof.corpus, /^[0-9a-f]{64}$/);
			assert.deepEqual(proof, {
				kind: policy.kind, phase, count: 1000, failed: 0, holdout: 250,
				mutants: policy.kind === "refactor" ? 0 : 2, corpus: proof.corpus,
			});
			return proof.corpus;
		}
		let compare: string[] = [];
		if (policy.kind === "refactor") {
			materialize(parent);
			compare = ["--compare", verified("baseline", "--snapshot")];
		} else {
			// An entire new API can be absent. The spec maps absence to a
			// normal value so crashes cannot serve as a failing example.
			const existed = execFileSync("git", ["ls-tree", "--name-only", parent, "--", files[0]], git).length > 0;
			if (existed) materialize(parent);
			const before = run();
			assert.equal(before.status, 1, before.output);
			assert.ok(before.output.includes(`Candidate failed ${policy.unmet} public`), before.output);
			assert.doesNotMatch(before.output, /GRUB_PROOF/);
		}
		materialize(revision);
		const after = verified("candidate", ...compare);
		if (policy.kind === "refactor") assert.equal(after, compare[1]);

		const source = join(cwd, currentPath(files[0]));
		const clean = readFileSync(source, "utf8");
		assert.equal(clean.split(regression[0]).length, 2, "Regression should target a unique expression");
		writeFileSync(source, clean.replace(...regression));
		const broken = run(...compare);
		assert.equal(broken.status, 1, broken.output);
		assert.doesNotMatch(broken.output, /GRUB_PROOF/);
		assert.match(broken.output, policy.kind === "refactor" ? /Refactor behavior or specification changed/ : /Candidate failed \d+ public/);
	});
}

history({ kind: "feature", unmet: 1000 }, "accepts new local tool budgets and rejects an incorrect grep limit",
	"c63ed67f596564513d6fee3b914b243af8de629f", ["extensions/optional/local-model-enhancement/budget.ts"],
	"tool-limits", ["grep: 30", "grep: 120"]);

history({ kind: "feature", unmet: 750 }, "preserves quoted goals, unknown options and the Grub option terminator",
	"3fc119c9394770b06f9cff87144b6c45dd74dc62",
	["extensions/defaults/grub/grub-parser.ts", "extensions/defaults/grub/grub-i18n.ts"],
	"grub-options", ['if (tok === "--")', 'if (tok === "---")']);

history({ kind: "refactor" }, "preserves structural scores and detects incorrectly counted modified files",
	"a1f86bc33f5abd0d6609e60715d728ccf930b3db",
	["engine-scoring-v2", "scoring", "turn-context"].map(file => "packages/mem-core/src/" + file + ".ts"),
	"structural-boost", ['if (typeof f === "string") entryPaths.push(f);', 'entryPaths.push(String(f));']);

history({ kind: "refactor" }, "preserves async event completion and detects an extra empty event",
	"7f66cc176cd73d7141b20f923feb90631bb1f971", ["packages/ai/src/utils/event-stream.ts"],
	"event-stream", ["waiter({ value: undefined, done: true });", "waiter({ value: undefined, done: false });"]);
