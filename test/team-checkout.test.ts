/**
 * [WHO]: Checkout isolation, dependency, acceptance and handoff regression cases
 * [FROM]: TeamRuntime, executePreset, runLeaderOrchestration and temporary Git repositories
 * [TO]: Critical harness regression suite
 * [HERE]: test/team-checkout.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { TeamRuntime } from "../extensions/builtin/team/team-runtime.js";
import { executePreset } from "../extensions/builtin/team/team-presets.js";
import { runLeaderOrchestration } from "../extensions/builtin/team/team-orchestrator.js";
import teamExtension from "../extensions/builtin/team/index.js";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import type { ExtensionAPI, ExtensionCommandContext, RegisteredCommand } from "../core/extensions-host/types.js";

function git(cwd: string, ...args: string[]) {
	return execFileSync("git", ["-c", "core.hooksPath=/dev/null", "-c", "user.name=Test", "-c",
		"user.email=local@example.invalid", "-c", "commit.gpgsign=false", ...args], { cwd, stdio: "ignore" });
}

test("Team keeps checkouts, tasks, messages and worktrees separate across A/B/A, linked worktrees and moved roots", async t => {
	const root = mkdtempSync(join(tmpdir(), "catui-teams-"));
	const storageDir = join(root, "teams");
	const a = join(root, "a"), b = join(root, "b"), c = join(root, "c");
	mkdirSync(storageDir);
	writeFileSync(join(storageDir, "legacy.json"), JSON.stringify({ identity: { id: "legacy", name: "old" }, cwd: a }));
	for (const repo of [a, b]) {
		mkdirSync(repo);
		git(repo, "init");
		writeFileSync(join(repo, "marker"), repo);
		git(repo, "add", "marker");
		git(repo, "commit", "-m", "initial");
	}
	git(a, "worktree", "add", "--detach", c);
	const projects: TeamRuntime[] = [];
	const open = async (projectRoot: string) => {
		const runtime = new TeamRuntime({ projectRoot, storageDir });
		projects.push(runtime);
		await runtime.load();
		return runtime;
	};
	t.after(async () => {
		for (const runtime of projects.reverse()) {
			for (const actor of runtime.getAllTeammates()) await runtime.terminate(actor.identity.name);
			await runtime.dispose();
		}
		rmSync(root, { recursive: true, force: true, maxRetries: 5 });
	});
	const first = await open(a);
	assert.deepEqual(first.getAllTeammates(), []);
	const result = await executePreset(first, "duo", "query", a);
	await first.addTask("private to A");
	await first.sendTeammateMail("Ada", "Theo", "note");
	await assert.rejects(executePreset(first, "duo", "different", b), /different checkout/);
	await first.dispose();
	const second = await open(b);
	assert.deepEqual(await second.listTasks(), []);
	assert.deepEqual(second.getMailbox().list(), []);
	const other = await executePreset(second, "duo", "query", b);
	for (const member of other.teammates) {
		assert.equal(readFileSync(join(member.cwd, "marker"), "utf8"), b);
	}
	assert.notEqual(result.teammates[0].identity.id, other.teammates[0].identity.id);
	mkdirSync(join(a, "nested"));
	const restored = await open(join(a, "nested"));
	assert.equal(restored.getTeammate("Theo")?.identity.id, first.getTeammate("Theo")?.identity.id);
	assert.equal((await restored.listTasks())[0].title, "private to A");
	assert.ok(restored.getMailbox().list().length);
	assert.deepEqual((await open(c)).getAllTeammates(), []);
	const plain = join(root, "plain");
	mkdirSync(plain);
	const old = await open(plain);
	await old.spawn({ name: "reader", role: "researcher", baseCwd: plain });
	const moved = join(root, "moved");
	renameSync(plain, moved);
	assert.deepEqual((await open(moved)).getAllTeammates(), []);
	mkdirSync(plain);
	assert.deepEqual((await open(plain)).getAllTeammates(), []);
});

async function plan(subtasks: {owner: string; task: string; dependsOn: string[]}[], maxTurns = 6, failure = false) {
	const root = mkdtempSync(join(tmpdir(), "catui-team-graph-"));
	const runtime = new TeamRuntime({ storageDir: join(root, "state"), projectRoot: root });
	const calls: string[] = [];
	runtime.send = async name => {
		calls.push(name);
		const success = !failure || name !== "Theo";
		return { success, response: name === "Ada" ? "@Theo verify behavior" : "initialized", teammateName: name,
			teammateId: name, durationMs: 1, error: success ? undefined : "failed check" };
	};
	try {
		const result = await runLeaderOrchestration(runtime, {
			baseCwd: root, taskDescription: "analyze modules", maxTurns, emitUtterance() {},
			completeSimple: async prompt => JSON.stringify(prompt.includes("smallest useful") ?
				{ presetName: "duo" } : { subtasks: subtasks.map(task => ({ ...task, title: task.task })) }),
		});
		return { ...result, calls };
	} finally {
		for (const member of runtime.getAllTeammates()) await runtime.terminate(member.identity.name);
		await runtime.dispose();
		rmSync(root, { recursive: true, force: true, maxRetries: 5 });
	}
}

test("Team detects cyclic, self and missing dependencies without sending assignments", async () => {
	for (const dependency of ["Theo", "Ada", "unknown"]) {
		const { plan: outcome, calls } = await plan([
			{ owner: "Ada", task: "read", dependsOn: [dependency] },
			{ owner: "Theo", task: "write", dependsOn: ["Ada"] },
		]);
		assert.equal(outcome.completionState, "blocked");
		assert.match(outcome.blockedReason!, /cycle|ambiguous/);
		assert.deepEqual(calls, []);
	}
});

test("Team never counts a lone successful initialization as verified work", async () => {
	const run = await plan([{ owner: "Theo", task: "implement", dependsOn: [] }], 2);
	assert.equal(run.plan.completionState, "blocked");
	assert.deepEqual(run.calls, ["Theo", "Theo"]);
	assert.match(run.plan.blockedReason!, /limit/);
	assert.notEqual(run.plan.subtasks[0].status, "done");
});

test("A queued or failed handoff remains outstanding after all planned assignments succeed", async () => {
	const jobs = [{ owner: "Ada", task: "inspect", dependsOn: [] }];
	const pending = await plan(jobs, 1);
	assert.equal(pending.plan.completionState, "blocked");
	assert.equal(pending.handoffs[0].status, "pending");
	const failed = await plan(jobs, 2, true);
	assert.equal(failed.plan.completionState, "blocked");
	assert.equal(failed.handoffs[0].status, "blocked");
	assert.match(failed.plan.blockedReason!, /failed check/);
});

test("local legacy review rebuilds only name and role, preserving old files and isolating task controls", async t => {
	const root = mkdtempSync(join(tmpdir(), "catui-team-legacy-"));
	const [agentDir, cwd, other] = ["agent", "a", "b"].map(name => join(root, name));
	const storageDir = join(agentDir, "teams");
	for (const directory of [storageDir, cwd, other]) mkdirSync(directory, { recursive: true });
	const legacyPath = join(storageDir, "old-1.json");
	const old = JSON.stringify({
		identity: { id: "old-1", name: "Ada", role: "researcher", label: "private" },
		cwd: other, worktreePath: other, messages: [{ content: "secret note" }], mode: "execute",
		allowedPaths: [other], harness: { enabled: true, phase: "complete" },
	});
	writeFileSync(legacyPath, old);
	writeFileSync(join(storageDir, "old-2.json"), old.replace("old-1", "old-2").replace("Ada", "unsafe\\u001b"));
	writeFileSync(join(storageDir, "old-3.json"), JSON.stringify({ projectId: "elsewhere",
		identity: { id: "old-3", name: "Hidden", role: "researcher" } }));
	writeFileSync(join(root, "linked"), old.replace("old-1", "old-4").replace("Ada", "Linked"));
	symlinkSync(join(root, "linked"), join(storageDir, "old-4.json"));
	const supervision = new SessionSupervision();
	const commands = new Map<string, RegisteredCommand>();
	const events = new Map<string, Function>();
	const notices: string[] = [];
	const api = {
		agentDir, cwd, supervision, registerMessageRenderer() {}, registerTool() {}, sendMessage() {},
		registerCommand: (name: string, command: RegisteredCommand) => commands.set(name, command),
		on: (name: string, listener: Function) => events.set(name, listener),
	} as unknown as ExtensionAPI;
	let approved = false;
	const ctx = {
		cwd, agentDir, hasUI: true, sessionManager: { getSessionId: () => "one" },
		ui: { setStatus() {}, setWidget() {}, notify: (msg: string) => notices.push(msg), confirm: async () => approved },
	} as unknown as ExtensionCommandContext;
	await teamExtension(api);
	t.after(async () => {
		await events.get("session_shutdown")!();
		rmSync(root, { recursive: true, force: true, maxRetries: 5 });
	});
	const legacy = commands.get("team:legacy")!;
	assert.ok(!legacy.supervision);
	await legacy.handler("", { ...ctx, supervised: true });
	assert.doesNotMatch(notices.join("\n"), /Ada/);
	await legacy.handler("", ctx);
	assert.match(notices.at(-1)!, /old-1 · Ada \(researcher\)/);
	assert.doesNotMatch(notices.join("\n"), /private|secret|unsafe|Hidden|Linked|old-[234]/);
	assert.ok(!notices.join("\n").includes(other));
	await legacy.handler("rebuild old-1", ctx);
	approved = true;
	await legacy.handler("rebuild old-1", { ...ctx, hasUI: false });
	await legacy.handler("rebuild old-1", { ...ctx, supervised: true });
	assert.deepEqual(await supervision.localTasks(ctx), []);
	await legacy.handler("rebuild old-1", ctx);
	await legacy.handler("rebuild old-1", ctx);
	assert.match(notices.at(-1)!, /already uses/);
	const stored = new TeamRuntime({ storageDir, projectRoot: cwd });
	await stored.load();
	const ada = stored.getTeammate("Ada")!;
	assert.notEqual(ada.identity.id, "old-1");
	assert.equal(ada.mode, "research");
	assert.deepEqual(ada.messages, []);
	assert.equal(ada.harness, undefined);
	assert.equal(ada.worktreePath, undefined);
	assert.ok(!JSON.stringify(ada).includes(other));
	await stored.dispose();
	assert.equal(readFileSync(legacyPath, "utf8"), old);
	await commands.get("team:task")!.handler("add inspect", ctx);
	const rows = await supervision.localTasks(ctx);
	assert.deepEqual(rows.map(row => row.title), ["Ada", "inspect"]);
	assert.deepEqual(await supervision.localTasks({ ...ctx, cwd: other }), []);
	await rows[1].actions!.stop!();
	assert.equal((await supervision.localTasks(ctx))[1].status, "cancelled");
});
