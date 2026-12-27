/**
 * [WHO]: Terminal handoff, parent liveness, session and approval isolation regressions
 * [FROM]: ForegroundSession, SessionManager and the runtime session policy
 * [TO]: Offline continuity suite
 * [HERE]: test/continuity-parallel.test.ts
 */
import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { guardSessionLimits, restoreLimits, resumeArguments } from "../core/runtime/session-policy.js";
import { SessionManager } from "../core/session/session-manager.js";
import { CliApprovalClient } from "../modes/interactive/components/approval-selector.js";
import { ForegroundSession } from "../modes/interactive/controllers/foreground-session.js";

function context(manager: SessionManager, calls: string[]) {
  return {
    manager, cwd: manager.getCwd(),
    resumeArgs: resumeArguments({ permission: "read-only", memory: "off", noMcp: true, tools: ["read"] }),
    canLeave: () => true,
    ui: {
      start: () => calls.push("start"), stop: () => calls.push("stop"),
      requestRender: (force: boolean) => calls.push("render " + force),
      terminal: {
        drainInput: async () => { calls.push("drain"); },
        clearScreen: () => calls.push("clear"),
      } as never,
    },
    pausePolling: () => calls.push("pause"),
    resumePolling: () => calls.push("resume"),
  };
}

test("parent keeps working, child inherits limits and cannot reopen the ancestor", async t => {
  const cwd = mkdtempSync(join(tmpdir(), "foreground-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const manager = SessionManager.create(cwd, cwd);
  guardSessionLimits(cwd, manager, { permission: "read-only" });
  const parent = manager.getSessionId();
  const target = join(cwd, "target.jsonl");
  writeFileSync(target, JSON.stringify({
    type: "session", id: "target123", timestamp: new Date().toISOString(), cwd, version: 3,
  }) + "\n");
  const calls: string[] = [];
  const ctx = context(manager, calls);
  const foreground = new ForegroundSession(async plan => {
    assert.equal(foreground.active, true);
    assert.deepEqual(plan.args, ["--cwd", cwd, ...ctx.resumeArgs, "--session", target]);
    assert.equal(plan.parents.split(",").at(-1), parent);
    assert.equal(await new CliApprovalClient().request({ reason: "test", command: "test", description: "" }), "deny");
    await assert.rejects(foreground.open(ctx, ""), /in progress/);
    const old = process.env.CATUI_PARENT_SESSIONS;
    try {
      process.env.CATUI_PARENT_SESSIONS = plan.parents;
      assert.throws(() => restoreLimits(cwd, manager, {}), /foreground session/);
    } finally {
      if (old === undefined) delete process.env.CATUI_PARENT_SESSIONS;
      else process.env.CATUI_PARENT_SESSIONS = old;
    }
    await new Promise(resolve => setImmediate(resolve));
    manager.appendSessionInfo("still working");
  });

  await foreground.open(ctx, "target");
  assert.equal(manager.getSessionId(), parent);
  assert.equal(manager.getSessionName(), "still working");
  assert.equal(restoreLimits(cwd, manager, {}).permission, "read-only");
  assert.equal(foreground.active, false);
  assert.deepEqual(calls, ["pause", "drain", "stop", "resume", "clear", "render true", "start"]);
  manager.releaseSessionFile();
  await assert.rejects(foreground.open(ctx, "--permission ask"), /Usage/);
  await assert.rejects(foreground.open(ctx, "../other"), /Usage/);
  await assert.rejects(foreground.open(ctx, "missing"), /unique/);
});

test("in-memory parents stay ephemeral, pending approvals block handoff and failed launches restore TUI", async () => {
  const calls: string[] = [];
  const ctx = context(SessionManager.inMemory(process.cwd()), calls);
  const foreground = new ForegroundSession(async plan => {
    assert.ok(plan.args.includes("--no-session"));
    throw new Error("launch failed");
  });
  await assert.rejects(foreground.open(ctx, "target"), /no-session/);
  await assert.rejects(foreground.open({ ...ctx, canLeave: () => false }, ""), /dialog/);
  assert.deepEqual(calls, []);
  await assert.rejects(foreground.open(ctx, ""), /launch failed/);
  assert.equal(foreground.active, false);
  assert.equal(calls.at(-1), "start");
  CliApprovalClient.suspendForChild()();
});
