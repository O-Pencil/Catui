/**
 * [WHO]: Workflow schema, permissions, team assignment, model routing and cancellation tests
 * [FROM]: Real local TeamRuntime with an offline child backend and a temporary user profile
 * [TO]: Agent continuity acceptance suite
 * [HERE]: test/workflow-templates.test.ts - deterministic execution without provider requests
 */
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { ExtensionCommandContext, RegisteredCommand } from "../core/extensions-host/types.js";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import type { SubAgentSpec, SubAgentResult } from "../core/sub-agent/sub-agent-types.js";
import { TeamRuntime } from "../extensions/builtin/team/team-runtime.js";
import { teamPermissionRows } from "../extensions/builtin/team/team-ui.js";
import { parseWorkflow, registerWorkflows } from "../extensions/builtin/team/workflow-template.js";

const first = { id: "map", role: "planner", prompt: "Map changes" };
const second = { id: "audit", role: "reviewer", prompt: "Check claims", dependsOn: ["map"] };
const template = { version: 1, maxAssignments: 2, timeoutSeconds: 120, steps: [second, first] };

test("strict declarative templates validate budgets, dependencies and allowed roles", () => {
  assert.deepEqual(parseWorkflow(template).steps.map(s => s.id), ["map", "audit"]);
  for (const patch of [
    { version: 2 }, { maxAssignments: 1 }, { maxAssignments: 9 }, { timeoutSeconds: 0 }, { timeoutSeconds: 1801 },
    { timeoutSeconds: 2.2 }, { command: "run" }, { steps: [] }, { steps: [first, first] }, { steps: [second] },
    { steps: [second, { ...first, dependsOn: ["audit"] }] }, { steps: [{ ...first, dependsOn: ["map"] }] },
    { steps: [first, { ...second, dependsOn: ["map", "map"] }] },
  ]) assert.throws(() => parseWorkflow({ ...template, ...patch }));
  for (const patch of [
    { role: "admin" }, { role: "constructor" }, { prompt: "" }, { prompt: "\u001b[31m" }, { id: "../other" },
    { mode: "execute" }, { path: "/tmp" }, { command: "run" }, { model: "unreviewed" },
  ]) assert.throws(() => parseWorkflow({ ...template, steps: [{ ...first, ...patch }] }));
});

async function setup(t: TestContext, respond: (spec: SubAgentSpec) => Promise<SubAgentResult> =
  async () => ({ success: true, response: "@Any do extra work" })) {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "catui-workflow-")));
  const cwd = join(root, "project");
  const agentDir = join(root, "agent");
  const path = join(agentDir, "workflows", "check.json");
  mkdirSync(cwd);
  mkdirSync(agentDir);
  const runtime = new TeamRuntime({ projectRoot: cwd, storageDir: join(agentDir, "teams") });
  await runtime.load();
  const calls: SubAgentSpec[] = [];
  (runtime as any).subAgentRuntime.spawn = async (spec: SubAgentSpec) => {
    calls.push(spec);
    const result = respond(spec);
    return { result: () => result, abort: async () => {}, terminate: async () => {} };
  };
  const supervision = new SessionSupervision();
  let command!: RegisteredCommand;
  let shutdown!: () => Promise<void>;
  const notices: string[] = [];
  const previews: string[] = [];
  let session = "first";
  let approve = false;
  const ctx = {
    agentDir, cwd, hasUI: true, sessionManager: { getSessionId: () => session },
    ui: {
      notify: (text: string) => notices.push(text),
      confirm: async (_: string, detail: string) => { previews.push(detail); return approve; },
    },
    model: { id: "fallback", provider: "local" },
    modelForRole: (role: string) => ({ id: role, provider: "offline" }),
  } as unknown as ExtensionCommandContext;
  registerWorkflows({
    supervision,
    on: (_: string, fn: typeof shutdown) => { shutdown = fn; },
    registerCommand: (name: string, cmd: RegisteredCommand) => { assert.equal(name, "workflow"); command = cmd; },
  } as never, async () => runtime);
  assert.equal(command.supervision, undefined);
  t.after(async () => {
    await shutdown();
    for (const member of runtime.getAllTeammates()) await runtime.terminate(member.identity.name);
    await runtime.dispose();
    rmSync(root, { recursive: true, force: true, maxRetries: 4 });
  });
  const exec = async (args: string) => command.handler(args, ctx);
  const rows = () => supervision.localTasks(ctx);
  async function wait(status: string) {
    for (let i = 0; i < 300; i++) {
      const row = (await rows()).at(-1);
      if (row?.status === status) return row;
      await sleep(10);
    }
    assert.fail("Workflow did not reach " + status + " · " + notices.join("\n"));
  }
  return { ctx, runtime, exec, wait, rows, path, calls, notices, previews,
    approve: () => { approve = true; }, switch: () => { session = "other"; } };
}

test("only a confirmed local run can create teammates, with safe profile-local template lookup", async t => {
  const f = await setup(t);
  await f.exec("list");
  assert.match(f.notices.at(-1)!, /No saved/);
  await f.exec("init check");
  writeFileSync(f.path, JSON.stringify(template));
  await f.exec("init check");
  assert.equal(readFileSync(f.path, "utf8"), JSON.stringify(template));
  await f.exec("show check");
  assert.match(f.notices.at(-1)!, /offline\/planning/);
  symlinkSync(f.path, join(f.ctx.agentDir, "workflows", "alias.json"));
  await f.exec("run alias test");
  await f.exec("run ../check test");
  f.ctx.supervised = true;
  await f.exec("run check test");
  f.ctx.supervised = false;
  f.ctx.hasUI = false;
  await f.exec("run check test");
  f.ctx.hasUI = true;
  assert.equal(f.previews.length, 0);
  await f.exec("run check test");
  assert.equal(f.previews.length, 1);
  f.approve();
  f.ctx.modelForRole = () => { throw new Error("Missing configured model"); };
  await f.exec("run check test");
  assert.match(f.notices.at(-1)!, /Missing configured model/);
  f.ctx.modelForRole = undefined;
  f.ctx.ui.confirm = async () => { f.switch(); return true; };
  await f.exec("run check test");
  assert.equal(f.calls.length, 0);
  assert.deepEqual(f.runtime.getAllTeammates(), []);
  assert.deepEqual(await f.runtime.listTasks(), []);
});

test("dependency order, per-role SDK restrictions, durable task links and no unplanned handoffs", async t => {
  const f = await setup(t);
  await f.exec("init check");
  writeFileSync(f.path, JSON.stringify(template));
  f.approve();
  await f.exec("run check /literal ${goal}");
  const result = await f.wait("done");
  assert.match(result.detail!, /@Any do extra work/);
  assert.match(f.previews[0]!, /offline\/review/);
  assert.deepEqual(f.calls.map(spec => spec.model?.id), ["planning", "review"]);
  assert.deepEqual(f.calls.map(spec => spec.toolPermission), ["read-only", "read-only"]);
  assert.match(f.calls[0].prompt, /\/literal \$\{goal\}/);
  assert.match(f.calls[1].prompt, /@Any do extra work/);
  const tasks = await f.runtime.listTasks();
  assert.deepEqual(tasks.map(task => task.status), ["done", "done"]);
  assert.deepEqual(tasks[1].dependsOn, [tasks[0].id]);
  f.switch();
  assert.deepEqual(await f.rows(), []);
});

test("a failed assignment blocks downstream steps and exposes the reason for review", async t => {
  const f = await setup(t, async () => ({ success: false, error: "Local check failed" }));
  f.approve();
  await f.exec("init check");
  await f.exec("run check sample");
  assert.match((await f.wait("error")).detail!, /Local check failed/);
  assert.equal(f.calls.length, 1);
  assert.equal((await f.runtime.listTasks())[0].status, "blocked");
});

test("pending permission tasks expose the owner approval command and only allow denial in the task view", async t => {
  const f = await setup(t);
  const request = f.runtime.getPermissionStore().request("worker", "reviewer", "mode_change_to_execute", "Switch to execute");
  const [row] = teamPermissionRows(f.runtime);
  assert.match(row.status, /waiting/);
  assert.ok(row.detail.includes("/team:approve " + request.id));
  assert.deepEqual(Object.keys(row.actions), ["deny"]);
  row.actions.deny();
  assert.equal(await request.decision, false);
  assert.deepEqual(teamPermissionRows(f.runtime), []);
  assert.throws(row.actions.deny, /expired/);
});

test("workflow stop reaches the running assignment and prevents any later sends", async t => {
  const f = await setup(t, async spec => new Promise(resolve => {
    spec.signal.addEventListener("abort", () => resolve({ success: false, error: "Aborted" }), { once: true });
  }));
  f.approve();
  await f.exec("init check");
  await f.exec("run check stop-test");
  const row = await f.wait("running");
  for (let i = 0; i < 200 && !f.calls.length; i++) await sleep(10);
  await row.actions!.stop!();
  await f.wait("stopped");
  assert.equal(f.calls.length, 1);
  assert.equal(f.calls[0].signal.aborted, true);
  assert.equal((await f.runtime.listTasks())[0].status, "cancelled");
});

test("coding is scoped to a new workspace for one send with no persistent execution grant", async t => {
  const f = await setup(t);
  await f.exec("init check");
  writeFileSync(f.path, JSON.stringify({ ...template, steps: [{ ...first, role: "implementer" }] }));
  f.approve();
  await f.exec("run check isolated");
  await f.wait("done");
  assert.equal(f.calls.length, 1);
  assert.notEqual(f.calls[0].cwd, f.ctx.cwd);
  assert.equal(f.calls[0].toolPermission, "workspace-write");
  assert.equal(f.calls[0].model?.id, "coding");
  assert.equal(f.runtime.getAllTeammates()[0].mode, "plan");
});
