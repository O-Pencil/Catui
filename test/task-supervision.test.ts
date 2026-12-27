/**
 * [WHO]: Agent message, queue receipt, live hierarchy and background shell regressions
 * [FROM]: Runtime bindings, in-process backend, task extension, disposable local shells
 * [TO]: Agent continuity acceptance suite
 * [HERE]: test/task-supervision.test.ts - no provider network or credentials
 */
import test, { type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import { AgentSession } from "../core/runtime/agent-session.js";
import { bindTaskSupervision } from "../core/runtime/task-supervision.js";
import { InProcessSubAgentBackend } from "../core/sub-agent/sub-agent-backend.js";
import { createSendMessageTool } from "../core/sub-agent/send-message-tool.js";
import { createAgentTool, createTaskToolAlias } from "../core/sub-agent/agent-tool.js";
import { BackgroundShells } from "../core/tools/background-shells.js";
import { createBashTool } from "../core/tools/bash.js";
import { registerTaskCenter } from "../extensions/builtin/task/task-center.js";
import { createTaskOutputTool } from "../extensions/builtin/task/task-tools/task-output-tool.js";
import { createTaskStopTool } from "../extensions/builtin/task/task-tools/task-stop-tool.js";
import taskExtension from "../extensions/builtin/task/index.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { AuthStorage } from "../core/platform/config/auth-storage.js";
import { SessionManager } from "../core/session/session-manager.js";
import { createAgentSession } from "../core/runtime/sdk.js";

function owned(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "catui-task-tests-"));
  let scope = "first";
  const host = new SessionSupervision();
  const shells = new BackgroundShells(() => scope);
  let notice = "";
  let handler!: (args: string, ctx: unknown) => Promise<void>;
  const ctx = {
    cwd: root, agentDir: root, hasUI: true,
    sessionManager: { getSessionId: () => scope },
    ui: { notify: (text: string) => { notice = text; } },
  };
  registerTaskCenter({ supervision: host, registerCommand: (_: string, cmd: any) => { handler = cmd.handler; } } as never, () => "list");
  t.after(() => {
    for (const shell of shells.list()) rmSync(shell.outputPath, { force: true });
    shells.dispose();
    rmSync(root, { recursive: true, force: true });
  });
  return { ctx: ctx as never, host, shells, root, switchTo: (name: string) => { scope = name; }, scope: () => scope,
    command: async (args: string) => { notice = ""; await handler(args, ctx); return notice; } };
}

function child(scope: () => string) {
  let complete!: () => void;
  let emit!: (event: any) => void;
  const queue: Array<{ mode: string; event: any }> = [];
  const session = {
    messages: [{ role: "assistant", content: [{ type: "text", text: "Result" }] }],
    isStreaming: true, model: { id: "demo" },
    getSessionStats: () => ({ tokens: { total: 42 }, cost: 0.5 }),
    subscribe: (fn: typeof emit) => { emit = fn; return () => {}; },
    prompt: () => new Promise<void>(resolve => { complete = resolve; }),
    sendCustomMessage: AgentSession.prototype.sendCustomMessage,
    agent: {
      steer: (event: any) => queue.push({ mode: "steer", event }),
      followUp: (event: any) => queue.push({ mode: "followUp", event }),
    },
  };
  const backend = new InProcessSubAgentBackend(async options => {
    options.signal!.addEventListener("abort", () => complete?.(), { once: true });
    return { session: session as never };
  }, scope);
  return { backend, session, queue, complete: () => complete(),
    consume: (index: number) => emit({ type: "message_end", message: queue[index].event }),
    start: (agentId: string) => backend.spawn({ prompt: "inspect", cwd: ".", tools: [],
      signal: new AbortController().signal, agentId, agentName: "reviewer" }) };
}

test("busy named agent accepts literal content and correlates identical messages by ID", async t => {
  const f = owned(t);
  const c = child(f.scope);
  const handle = await c.start("one");
  const tool = createSendMessageTool({ backend: c.backend });
  await assert.rejects(c.start("other"), /already running/);
  const input = { to: "reviewer", message: "/command literal" };
  const first = await tool.execute("1", input);
  const second = await tool.execute("2", { ...input, mode: "followUp" });
  const firstId = (first.details as any).id;
  const secondId = (second.details as any).id;
  assert.notEqual(firstId, secondId);
  assert.equal((first.details as any).status, "queued");
  assert.equal((first.details as any).delivered, false);
  assert.deepEqual(c.queue.map(item => item.mode), ["steer", "followUp"]);
  assert.equal(c.queue[0].event.content, input.message);
  c.consume(1);
  f.switchTo("other");
  assert.equal((await tool.execute("3", input)).isError, true);
  assert.equal(c.backend.getSession("one"), undefined);
  assert.deepEqual(c.backend.live.tasks(), []);
  f.switchTo("first");
  c.complete();
  assert.equal((await handle.result()).success, true);
  const [done] = c.backend.live.tasks();
  assert.equal(done.status, "done");
  assert.match(done.detail, new RegExp(firstId + " · failed"));
  assert.match(done.detail, new RegExp(secondId + " · consumed"));
  assert.match(done.detail, /Result/);
  assert.equal(done.stop, undefined);
  assert.equal((await tool.execute("4", input)).isError, true);
});

test("Agent and Task resolve only default role models while preserving explicit overrides", async t => {
  const f = owned(t);
  const seen: string[] = [];
  const roles: string[] = [];
  const setup = {
    parentSession: { cwd: f.root, agent: { state: { tools: [], messages: [] } } } as never,
    parentPermissionMode: "default" as const,
    parentModel: { id: "main" } as never,
    modelRegistry: { getAvailable: () => [{ id: "custom", name: "Custom" }, { id: "haiku", name: "Haiku" }] } as never,
    modelForRole: (role: string) => { roles.push(role); return { id: role } as never; },
    createSession: async (options: any) => {
      seen.push(options.model!.id);
      return { session: { messages: [], subscribe: () => () => {}, prompt: async () => {} } as never };
    },
  };
  const tool = createAgentTool(setup);
  const alias = createTaskToolAlias(setup);
  const input = { description: "Test routing", prompt: "fixture", subagent_type: "Plan" };
  await tool.execute("1", input);
  await alias.execute("2", { ...input, subagent_type: "general-purpose" });
  await tool.execute("3", { ...input, subagent_type: "Explore" });
  await alias.execute("4", { ...input, model: "custom" });
  await tool.execute("5", { ...input, subagent_type: undefined });
  assert.deepEqual(roles, ["planning", "coding"]);
  assert.deepEqual(seen, ["planning", "coding", "haiku", "custom", "main"]);
});

test("task center groups live descendants, prioritizes attention, and messages a specific run", async t => {
  const f = owned(t);
  const parent = child(f.scope), worker = child(f.scope);
  const p = await parent.start("one");
  worker.backend.live.attach(parent.session);
  const w = await worker.start("two");
  bindTaskSupervision(f.host, f.ctx, f.shells, parent.backend.live);
  f.host.registerTaskSource("attention", () => [{ id: "question", title: "Request", status: "awaiting approval" }]);
  const list = await f.command("list");
  assert.match(list, /^attention\/question/);
  assert.match(list, /agent\/one.*demo.*42 tokens.*\$0.5000\n└─ agent\/two/);
  assert.match(await f.command("agent/two notify Found a second case"), /notify .*queued/);
  assert.match(worker.queue[0].event.content, /Information only.*\nFound a second case/);
  worker.consume(0);
  assert.match(await f.command("agent/two inspect"), /consumed/);
  assert.equal(parent.queue.length, 0);
  await f.command("agent/two stop");
  assert.equal((await w.result()).success, false);
  parent.complete();
  await p.result();
  assert.match(await f.command("agent/two inspect"), /aborted/);
});

test("a completed parent retains live descendants until each settles, and stale controls fail closed", async t => {
  const f = owned(t);
  const parent = child(f.scope), worker = child(() => "nested");
  const p = await parent.start("one");
  const w = await worker.start("two");
  worker.backend.live.attach(parent.session);
  const [_, row] = parent.backend.live.tasks();
  parent.complete();
  await p.result();
  f.switchTo("other");
  assert.throws(row.stop!, /owner changed/);
  await assert.rejects(row.send!("steer", "outside"), /owner changed/);
  f.switchTo("first");
  await row.send!("followUp", "accepted");
  assert.equal(worker.queue.length, 1);
  worker.complete();
  await w.result();
  assert.deepEqual(parent.backend.live.tasks().map(row => row.status), ["done", "done"]);
  assert.throws(row.stop!, /no longer running/);
});

test("shell tails are bounded and live, retain completed results, and reject stale host access", async t => {
  const f = owned(t);
  bindTaskSupervision(f.host, f.ctx, f.shells);
  let finish!: () => void;
  const bash = createBashTool(f.root, { background: f.shells, operations: {
    exec: async (_, __, { onData }) => {
      onData(Buffer.from("early secret"));
      onData(Buffer.alloc(2 ** 16, "s"));
      onData(Buffer.from("the end"));
      return new Promise(resolve => { finish = () => resolve({ exitCode: 0 }); });
    },
  } });
  await bash.execute("start", { command: "fixture", run_in_background: true, description: "Build" });
  const [{ id, outputPath }] = f.shells.list();
  if (process.platform !== "win32") assert.equal(statSync(outputPath).mode & 0o077, 0);
  const tail = await f.command("shell/" + id + " tail");
  assert.match(tail, /the end$/);
  assert.doesNotMatch(tail, /secret/);
  assert.ok(tail.length < 33000);
  assert.match(JSON.stringify(await bash.execute("poll", { task_id: id })), /the end/);
  const query = createTaskOutputTool(() => "list", f.host);
  const poll = () => query.execute("out", { task_id: id, block: false }, undefined, undefined, f.ctx);
  assert.match(JSON.stringify(await poll()), /the end/);
  const stop = f.host.runtimeTask(f.ctx, "shell/" + id)!.actions!.stop!;
  f.switchTo("next");
  assert.doesNotMatch(await f.command("list"), /Build/);
  assert.match(JSON.stringify(await poll()), /No task found/);
  assert.throws(stop, /no longer running/);
  await assert.rejects(bash.execute("poll", { task_id: id }), /not found/);
  f.switchTo("first");
  finish();
  const output = await query.execute("out", { task_id: id, timeout: 5000 }, undefined, undefined, f.ctx);
  assert.match(JSON.stringify(output), /completed/);
  assert.throws(stop, /no longer running/);
  assert.match(await f.command("shell/" + id + " tail"), /the end$/);
});

test("real shell supports cancellation of a blocking query and termination of the owner", async t => {
  const f = owned(t);
  bindTaskSupervision(f.host, f.ctx, f.shells);
  const bash = createBashTool(f.root, { background: f.shells });
  await bash.execute("shell", { command: "echo started && sleep 20", run_in_background: true });
  const [task] = f.shells.list();
  const params = { task_id: task.id };
  const query = createTaskOutputTool(() => "list", f.host);
  const waiting = new AbortController();
  const result = query.execute("wait", params, waiting.signal, undefined, f.ctx);
  waiting.abort();
  await assert.rejects(result, /aborted/i);
  for (let i = 0; i < 100 && !f.shells.output(task.id); i++) await sleep(25);
  assert.match(f.shells.output(task.id)!, /started/);
  const stop = createTaskStopTool(() => "list", f.host);
  await stop.execute("stop", params, undefined, undefined, f.ctx);
  const done = await query.execute("done", { ...params, timeout: 5000 }, undefined, undefined, f.ctx);
  assert.equal((done.details as any).task.status, "stopped");
  assert.equal(f.shells.stop(task.id), false);
});

test("SDK tool registration, shell owner and /tasks share the same local session", async t => {
  const root = mkdtempSync(join(tmpdir(), "catui-task-sdk-"));
  const cwd = join(root, "cwd"), agentDir = join(root, "agent");
  mkdirSync(cwd);
  mkdirSync(agentDir);
  const agentCtx = { id: "offline", path: agentDir };
  const settingsManager = SettingsManager.inMemory();
  const resourceLoader = new DefaultResourceLoader({
    cwd, agentDir, settingsManager, noExtensions: true, noSkills: true, noPromptTemplates: true,
    noThemes: true, extensionFactories: [taskExtension], agentsFilesOverride: () => ({ agentsFiles: [] }),
  });
  await resourceLoader.reload();
  const { session } = await createAgentSession({
    cwd, agentDir, agentCtx, authStorage: AuthStorage.inMemory(), settingsManager, resourceLoader,
    sessionManager: SessionManager.inMemory(cwd, agentCtx), silent: true, enableMCP: false,
    model: { id: "offline", provider: "offline", name: "fixture", api: "offline", input: ["text"],
      reasoning: false, baseUrl: "https://example.invalid", maxTokens: 256, contextWindow: 32768,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } },
  });
  t.after(() => { session.dispose(); rmSync(root, { recursive: true, force: true }); });
  let notice = "";
  await session.bindExtensions({ uiContext: { notify: (s: string) => { notice = s; } } as never });
  const tool = (name: string) => session.agent.state.tools.find(t => t.name === name)!;
  const started = await tool("bash").execute("test", { command: "echo task-demo", run_in_background: true });
  const text = (started.content[0] as any).text as string;
  const id = text.match(/Background task started: (\w+)/)?.[1];
  assert.ok(id, text);
  const log = text.match(/written to: (.+)/)![1];
  t.after(() => rmSync(log, { force: true }));
  const result = await tool("TaskOutput").execute("poll", { task_id: id, timeout: 5000 });
  assert.match(JSON.stringify(result), /task-demo/);
  await session.prompt("/tasks list");
  assert.ok(notice.includes("shell/" + id), notice);
  await session.prompt("/tasks shell/" + id + " tail");
  assert.equal(notice.trim(), "task-demo");
});
