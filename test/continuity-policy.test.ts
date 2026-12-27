/**
 * [WHO]: CLI session restriction and file approval regressions
 * [FROM]: Real SessionManager, profile/CLI flags, ToolAccess and temporary directories
 * [TO]: Local and CI policy checks
 * [HERE]: test/continuity-policy.test.ts - offline fixtures
 */
import { strict as assert } from "node:assert";
import test from "node:test";
import { mkdtempSync, realpathSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "../cli/args.js";
import { createSessionManager } from "../cli/session-start.js";
import { SessionManager } from "../core/session/session-manager.js";
import { guardSessionLimits, restoreLimits, resumeArguments } from "../core/runtime/session-policy.js";
import { ToolAccess } from "../core/runtime/tool-permission.js";

test("session limits survive ID changes, strip credentials and prevent a live privilege expansion", t => {
  const dir = mkdtempSync(join(tmpdir(), "session-policy-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const manager = SessionManager.create(dir, dir);
  const opts = parseArgs(["--permission", "read-only", "--no-mcp", "--tools", "read,ls", "--memory", "off",
    "--memory-scope", "project", "--offline", "--mcp-startup", "lazy", "--api-key", "secret", "--token", "sensitive"]);
  guardSessionLimits(dir, manager, opts);
  const restored = restoreLimits(dir, manager, {});
  assert.equal(restored.permission, "read-only");
  assert.equal(restored.memory, "off");
  assert.equal(restored.memoryScope, "project");
  assert.deepEqual(restored.tools, ["ls", "read"]);
  assert.deepEqual(restoreLimits(dir, manager, { tools: ["write", "ls"] }).tools, ["ls"]);
  assert.throws(() => restoreLimits(dir, manager, { permission: "ask" }), /reset-session-policy/);
  assert.throws(() => guardSessionLimits(dir, manager, {}), /stricter/);
  assert.equal(parseArgs(resumeArguments(restored)).permission, "read-only");
  assert.equal(parseArgs(resumeArguments(restored)).offline, true);
  assert.equal(restoreLimits(dir, manager, {mcpStartup:"eager"}).mcpStartup, "lazy");
  assert.doesNotMatch(JSON.stringify(resumeArguments(opts)), /secret|sensitive/);
  const policies = join(dir, "session-policies");
  for (const item of readdirSync(policies)) assert.doesNotMatch(readFileSync(join(policies, item), "utf8"), /secret|sensitive/);
  manager.newSession();
  assert.equal(restoreLimits(dir, manager, {}).permission, "read-only");
  guardSessionLimits(dir, manager, {}, true);
  assert.deepEqual(restoreLimits(dir, manager, {}), {});
  assert.throws(() => parseArgs(["--continue", "--reset-session-policy"]), /explicit/);
  assert.throws(() => parseArgs(["--memory", "false"]), /requires/);
  assert.throws(() => parseArgs(["--session", "--offline"]), /requires a file/);
  assert.throws(() => parseArgs(["--mcp-startup", "false"]), /requires/);
});

test("continue, session file and ID on a nondefault agent restore the same effective policy", async t => {
  const dir = mkdtempSync(join(tmpdir(), "profile-session-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const ctx = { id: "fixture", path: dir };
  const initial = SessionManager.create(dir, undefined, ctx);
  guardSessionLimits(dir, initial, {permission:"ask", memory:"read-only", noMcp:true});
  initial.appendMessage({role:"user", content:"saved", timestamp:Date.now()});
  initial.releaseSessionFile();
  const ephemeral = SessionManager.inMemory(dir, ctx);
  guardSessionLimits(dir, ephemeral, {});
  assert.throws(() => ephemeral.setSessionFile(initial.getSessionFile()!), /stricter/);
  for (const arg of ["--continue", "--resume", "--session"]) {
    assert.throws(() => parseArgs(["--no-session", arg, "saved"]), /cannot be combined/);
  }
  for (const args of [["--continue"], ["--session", initial.getSessionFile()!], ["--session", initial.getSessionId()]]) {
    const parsed = parseArgs(args);
    const current = await createSessionManager(parsed, dir, ctx);
    assert.equal(current?.getSessionId(), initial.getSessionId());
    assert.deepEqual(restoreLimits(dir, current!, parsed), {permission:"ask", memory:"read-only", noMcp:true});
    current?.releaseSessionFile();
  }
});

test("file auto-approval is operation and workspace scoped, denies win, shell still prompts", async t => {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "file-approval-")));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const ask = new ToolAccess("ask", dir);
  const rule = { workspace: dir, path: "src/", operation: "edit" as const, decision: "allow" as const };
  ask.setApprovalRules([rule, { ...rule, path: "src/secret", decision: "deny" },
    { ...rule, workspace: dir + "-other", path: "elsewhere" }]);
  const check = async (toolName: string, path: string) =>
    (await ask.beforeTool({ toolName, input: { path } } as any))?.decision;
  assert.equal(await check("edit", "src/demo"), "allow");
  assert.equal(await check("write", "src/demo"), "deny");
  assert.equal(await check("edit", "src/secret"), "deny");
  assert.equal(await check("edit", "elsewhere"), "deny");
  await assert.rejects(ask.confirmShell("echo test"), /denied/);
  await assert.rejects(check("edit", "src/.git/config"), /Protected/);
  const read = new ToolAccess("read-only", dir);
  read.setApprovalRules([rule]);
  assert.equal((await read.beforeTool({toolName:"edit",input:{path:"src/demo"}} as any))?.decision, "deny");
});
