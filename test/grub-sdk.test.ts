/**
 * [WHO]: Offline smoke for Grub behavior modes, transient candidate feedback and real Bash event ordering
 * [FROM]: SDK, isolated resource loader and a scripted assistant stream
 * [TO]: Critical harness suite
 * [HERE]: test/grub-sdk.test.ts - exercise the command as a user would
 */
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { AssistantMessageEventStream } from "@catui/ai/events";
import { AuthStorage } from "../core/platform/config/auth-storage.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { createAgentSession } from "../core/runtime/sdk.js";
import { SessionManager } from "../core/session/session-manager.js";
import { bashTool } from "../core/tools/bash.js";
import grubExtension from "../extensions/builtin/grub/index.js";
import { discoverActiveTasks, loadState } from "../extensions/builtin/grub/grub-persistence.js";
import { verificationCommand, type ContractKind } from "../extensions/builtin/grub/verification/verification.js";
import { writeFeatureList } from "../extensions/builtin/grub/grub-feature-list.js";

for (const kind of ["bugfix", "feature", "refactor"] as const) {
	test(`SDK executes both frozen ${kind} phases through the real extension hooks`, { timeout: 20000 }, t => exercise(t, kind));
}

test("Grub adds a public counterexample only after a candidate fails and requires a fresh pass",
	{ timeout: 20000 }, t => exercise(t, "bugfix", true));

async function exercise(t: test.TestContext, kind: ContractKind, failFirst = false) {
	const root = mkdtempSync(join(tmpdir(), "grub-sdk-"));
	t.after(() => rmSync(root, { force: true, recursive: true }));
	const cwd = join(root, "project"), agentDir = join(root, "agent");
	mkdirSync(cwd);
	mkdirSync(agentDir);
	const source = join(cwd, "limit.mjs");
	const original = {
		bugfix: "export const full = (n, threshold = 10) => n > threshold;",
		feature: "export const version = 1;",
		refactor: "export function full(n, threshold = 10) { return threshold <= n; }",
	};
	writeFileSync(source, original[kind]);
	if (kind === "refactor") {
		writeFileSync(join(cwd, "observations.mjs"), `
import { full } from "./limit.mjs";
export const inputs = [["$n","$n"], [0,"$n"]];
export const actual = ([n, threshold]) => full(n, threshold);`);
	}
	const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
	const loader = new DefaultResourceLoader({
		cwd, agentDir, settingsManager, noExtensions: true, extensionFactories: [grubExtension],
		noSkills: true, noPromptTemplates: true, noThemes: true, agentsFilesOverride: () => ({ agentsFiles: [] }),
		systemPrompt: "Test verifier dispatch.",
	});
	await loader.reload();
	const authStorage = AuthStorage.inMemory();
	authStorage.setRuntimeApiKey("offline", "offline");
	// The SDK binds its own Bash instance. Child node --test must run as a new test process.
	const testContext = process.env.NODE_TEST_CONTEXT;
	delete process.env.NODE_TEST_CONTEXT;
	t.after(() => { if (testContext !== undefined) process.env.NODE_TEST_CONTEXT = testContext; });
	const { session } = await createAgentSession({
		cwd, agentDir, agentCtx: { id: "test", path: agentDir }, settingsManager, resourceLoader: loader,
		sessionManager: SessionManager.inMemory(cwd), silent: true, enableMCP: false, authStorage,
		model: { id: "fixture", name: "Fixture", api: "grub-test", provider: "offline", baseUrl: "https://fixture.invalid",
			input: ["text"], reasoning: false, contextWindow: 128000, maxTokens: 1024,
			cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } },
		tools: [bashTool], allowedTools: ["bash"], maxTurnsPerPrompt: 4, maxModelErrorRecoveryAttempts: 0,
	});
	t.after(() => session.dispose());
	await session.bindExtensions({});
	let step = 0;
	const seen: string[] = [];
	const hints: number[] = [];
	session.agent.streamFn = (model, context) => {
		const task = discoverActiveTasks(cwd)[0].task;
		const setup = step < 2;
		const phase = setup ? "baseline" : "candidate";
		seen.push(task.phase);
		if (failFirst) {
			// The runner itself prints a public example in the baseline and in the failed candidate.
			// Count only the extra guidance in this request, excluding both original tool outputs.
			const count = (messages: unknown) => JSON.stringify(messages).split("Public counterexample: ").length - 1;
			hints.push(count(context.messages) - count(session.messages));
		}
		if (step === 0) {
			assert.match(context.systemPrompt!, /verifier author/);
			if (kind !== "refactor") writeFileSync(join(task.harnessDirectory, "spec.mjs"), `
import * as api from "../../limit.mjs";
export const cases = [
  [["$n","$n"], true, false, true],
  [[0,"$n"], false, false, true],
];
export const actual = ([n, threshold]) => api.full?.(n, threshold) ?? null;`);
		}
		if (step === 2) {
			assert.match(context.systemPrompt!, kind === "bugfix" ? /repairer/ : /requested change/);
		}
		if (step === (failFirst ? 3 : 2)) {
			writeFileSync(source, "export const full = (n, threshold = 10) => n >= threshold;");
			const list = task.featureListBaseline!;
			writeFeatureList(task.featureListPath, { ...list, features: list.features.map(f => ({
				...f, passes: true, evidence: "At capacity full(10) is true.",
			})) });
		}
		const stream = new AssistantMessageEventStream();
		const id = failFirst && step === 2 ? "failed-candidate" : phase;
		const action = step === 0 || step === 2 || (failFirst && step === 3);
		step++;
		const reason = action ? "toolUse" : "stop";
		const command = verificationCommand(task.id, phase, false, kind);
		const decision = { status: setup ? "continue" : "complete", summary: "Checked", nextStep: "Update implementation" };
		const counters = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
		queueMicrotask(() => stream.push({ type: "done", reason, message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: [action ? { type: "toolCall", name: "bash", id, arguments: { command } }
				: { type: "text", text: `<loop-state>${JSON.stringify(decision)}</loop-state>` }],
			stopReason: reason, timestamp: Date.now(),
			usage: { ...counters, totalTokens: 0, cost: { ...counters, total: 0 } },
		} }));
		return stream;
	};
	const goal = { bugfix: "Fix equality", feature: "Add full()", refactor: "--spec observations.mjs Simplify full()" };
	assert.ok(await session.tryExecuteExtensionCommand(`/grub --${kind} --max-iter 2 ${goal[kind]}`));
	const statePath = discoverActiveTasks(cwd)[0].task.stateFilePath;
	let state = loadState(statePath)!.task;
	for (let i = 0; i < 200 && state.status === "running"; i++) {
		await wait(40);
		state = loadState(statePath)!.task;
	}
	assert.equal(state.status, "complete", JSON.stringify({ seen, error: state.lastError, decision: state.lastDecision,
		results: session.agent.state.messages.filter(m => m.role === "toolResult") }));
	if (failFirst) {
		assert.deepEqual(seen, ["initializer", "initializer", "execution", "execution", "execution"]);
		const results = session.messages.filter(m => m.role === "toolResult");
		assert.deepEqual(results.map(result => result.isError), [false, true, false]);
		assert.match(JSON.stringify(results[1].content), /Candidate failed .*public examples/);
		assert.deepEqual(hints, [0, 0, 0, 1, 0]);
	} else assert.deepEqual(seen, ["initializer", "initializer", "execution", "execution"]);
	assert.equal(state.contract?.kind, kind);
	assert.equal(state.contract?.baseline?.failed, { bugfix: 500, feature: 1000, refactor: 0 }[kind]);
	assert.equal(state.contract?.candidate?.holdout, 250);
}
