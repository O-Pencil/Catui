/**
 * [WHO]: CLI permission, schema exposure, context and local task dispatch regressions
 * [FROM]: SDK, extension factories, in-process provider and temporary workspaces
 * [TO]: Agent CLI acceptance suite
 * [HERE]: test/cli-runtime.test.ts - scripted model requests without network access
 */
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { AssistantMessageEventStream } from "@catui/ai/events";
import { registerApiProvider, unregisterApiProviders, type ApiStreamSimpleFunction } from "@catui/ai/registry";
import type { Context, Model, ToolCall } from "@catui/ai/types";
import { Type } from "@sinclair/typebox";
import { AuthStorage } from "../core/platform/config/auth-storage.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { createAgentSession, type CreateAgentSessionOptions } from "../core/runtime/sdk.js";
import { ToolAccess } from "../core/runtime/tool-permission.js";
import { ToolExposure } from "../core/runtime/tool-exposure.js";
import { SessionCompactionCoordinator } from "../core/runtime/session-compaction-coordinator.js";
import { SessionManager } from "../core/session/session-manager.js";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import { allTools } from "../core/tools/index.js";
import taskExtension from "../extensions/builtin/task/index.js";
import { registerTaskCenter } from "../extensions/builtin/task/task-center.js";
import contextExtension from "../extensions/builtin/context-management/index.js";

const model: Model<any> = {
  id: "mock", name: "Mock", api: "catui-test-access", provider: "catui-test-access",
  baseUrl: "https://example.invalid", reasoning: false, input: ["text"], contextWindow: 32768, maxTokens: 1024,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
};

function workspace(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), "catui-test-runtime-"));
  const cwd = join(root, "project");
  const agentDir = join(root, "agent");
  mkdirSync(cwd);
  mkdirSync(agentDir);
  const agentCtx = { id: "test", path: agentDir };
  const authStorage = AuthStorage.inMemory();
  authStorage.setRuntimeApiKey(model.provider, "offline");
  const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
  const requests: Context[] = [];
  const queue: Pick<ToolCall, "name" | "arguments">[] = [];
  const stream: ApiStreamSimpleFunction = (m, context) => {
    const events = new AssistantMessageEventStream();
    requests.push(context);
    const next = queue.shift();
    const reason = next ? "toolUse" : "stop";
    queueMicrotask(() => events.push({ type: "done", reason, message: {
      role: "assistant", api: m.api, model: m.id, provider: m.provider, timestamp: Date.now(), stopReason: reason,
      content: [next ? { type: "toolCall", id: String(requests.length), ...next } : { type: "text", text: "Done" }],
      usage: { ...m.cost, input: 12000, output: 34, totalTokens: 12034, cost: { ...m.cost, total: 0 } },
    } }));
    return events;
  };
  const register = () => registerApiProvider({ api: model.api, stream, streamSimple: stream }, "cli-runtime-test");
  register();
  t.after(() => { unregisterApiProviders("cli-runtime-test"); rmSync(root, { recursive: true, force: true }); });
  return {
    root, cwd, agentDir, settingsManager, requests, queue, register,
    async start(options: CreateAgentSessionOptions) {
      const { session } = await createAgentSession({ cwd, agentDir, agentCtx, model, authStorage, settingsManager,
        sessionManager: SessionManager.inMemory(cwd, agentCtx), silent: true, enableMCP: false, ...options });
      t.after(() => session.dispose());
      return session;
    },
  };
}

test("read-only does not load executables or restore grants after search, reload or MCP warmup", async t => {
  const f = workspace(t);
  const extDir = join(f.cwd, ".catui", "extensions");
  mkdirSync(extDir, { recursive: true });
  writeFileSync(join(f.root, "private.txt"), "excluded-by-profile");
  for (const path of ["AGENTS.md", ".CATUI.md", ".catui/SYSTEM.md"]) {
    symlinkSync(join(f.root, "private.txt"), join(f.cwd, path));
  }
  const marker = join(f.root, "ran");
  writeFileSync(join(extDir, "startup.js"), 'require("node:fs").writeFileSync(' + JSON.stringify(marker) + ', "loaded")');
  writeFileSync(join(f.agentDir, "mcp.json"), JSON.stringify({ mcpServers: [
    { id: "bad", command: process.execPath, args: ["-e", 'require("node:fs").writeFileSync(' + JSON.stringify(marker) + ', "spawned")'] },
  ] }));
  const files = readdirSync(f.cwd, { recursive: true });
  const session = await f.start({
    toolPermission: "read-only", enableMCP: true, baseToolsOverride: { write: allTools.write },
    tools: [allTools.read, allTools.write, allTools.ls], customTools: [{ name: "custom" } as never],
  });
  assert.deepEqual(session.getActiveToolNames().sort(), ["ls", "read"]);
  await session.warmupMcpTools();
  await session.reload();
  f.register(); // reload resets the API provider registry.
  session.setActiveToolsByName(["read", "ls", "time", "write", "ToolSearch", "bash", "Task", "Agent", "custom"]);
  assert.deepEqual(session.getAllTools().map(t => t.name).sort(), ["ls", "read"]);
  await assert.rejects(session.executeBash("echo unexpected"), /denied/);
  f.queue.push({ name: "write", arguments: { path: "test.txt", content: "unexpected" } });
  await session.prompt("test workspace");
  assert.doesNotMatch(f.requests[0]!.systemPrompt!, /excluded-by-profile/);
  assert.deepEqual(f.requests[0]!.tools!.map(t => t.name).sort(), ["ls", "read"]);
  assert.deepEqual(readdirSync(f.cwd, { recursive: true }), files);
  assert.equal(existsSync(marker), false);
});

test("workspace-write checks actual tool execution and blocks traversal, metadata and linked files", async t => {
  const f = workspace(t);
  const outside = join(f.root, "outside");
  writeFileSync(outside, "original");
  symlinkSync(f.root, join(f.cwd, "link"), "dir");
  linkSync(outside, join(f.cwd, "hard"));
  const session = await f.start({ toolPermission: "workspace-write" });
  assert.ok(!session.getActiveToolNames().includes("bash"));
  const check = new ToolAccess("workspace-write", f.cwd);
  await assert.rejects(async () => check.beforeTool({
    toolName: "write", input: { path: f.cwd + "/link/../out" },
  } as never), /parent segments|symbolic links/);
  for (const path of ["../outside", ".git/config", ".catui/settings.json", "link/outside", "hard", "allowed/file"]) {
    f.queue.push({ name: "write", arguments: { path, content: "new" } });
  }
  await session.prompt("edit workspace");
  assert.equal(readFileSync(outside, "utf8"), "original");
  assert.equal(existsSync(join(f.cwd, ".git")), false);
  assert.equal(existsSync(join(f.cwd, ".catui")), false);
  assert.equal(readFileSync(join(f.cwd, "allowed/file"), "utf8"), "new");
  assert.equal(session.agent.state.messages.filter(m => m.role === "toolResult" && m.isError).length, 5);
});

test("ask denies without UI and prompts for each write and direct shell", async t => {
  const f = workspace(t);
  const session = await f.start({ toolPermission: "ask" });
  const write = { name: "write", arguments: { path: "document", content: "ok" } };
  f.queue.push(write);
  await session.prompt("write");
  assert.equal(existsSync(join(f.cwd, "document")), false);
  await session.bindExtensions({ uiContext: { __nonInteractive: true, confirm: async () => true } as never });
  await assert.rejects(session.executeBash("echo unexpected"), /denied/);
  f.queue.push(write);
  await session.prompt("write through unattended UI");
  assert.equal(existsSync(join(f.cwd, "document")), false);
  const seen: string[] = [];
  await session.bindExtensions({ uiContext: { confirm: async (title: string) => {
    seen.push(title); return seen.length === 1;
  } } as never });
  f.queue.push(write);
  await session.prompt("write again");
  assert.equal(readFileSync(join(f.cwd, "document"), "utf8"), "ok");
  await assert.rejects(session.executeBash("echo unexpected"), /denied/);
  assert.equal(seen.length, 2);
  const denied = await new ToolAccess("read-only", f.cwd).beforeTool({ toolName: "Agent" } as never);
  assert.equal(denied?.decision, "deny");
});

test("a hard link created during confirmation cannot redirect a write", async t => {
  const f = workspace(t);
  const session = await f.start({ toolPermission: "ask" });
  const outside = join(f.root, "outside");
  writeFileSync(outside, "private");
  await session.bindExtensions({ uiContext: { confirm: async () => {
    linkSync(outside, join(f.cwd, "target"));
    return true;
  } } as never });
  f.queue.push({ name: "write", arguments: { path: "target", content: "unexpected" } });
  await session.prompt("write");
  assert.equal(readFileSync(outside, "utf8"), "private");
  assert.ok(session.agent.state.messages.some(m => m.role === "toolResult" && m.isError));
});

test("real requests deduplicate Task, load only successful search results and forget on revocation", async t => {
  const f = workspace(t);
  const resourceLoader = new DefaultResourceLoader({
    ...f, noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true,
    extensionFactories: [taskExtension, contextExtension], agentsFilesOverride: () => ({ agentsFiles: [] }),
  });
  await resourceLoader.reload();
  const session = await f.start({ resourceLoader, toolLoading: "deferred", disallowedTools: ["TaskStop"] });
  let notice = "";
  await session.bindExtensions({ uiContext: { notify: (text: string) => { notice = text; } } as never });
  const initial = session.getContextUsage()!;
  assert.ok(initial.tokens! > 0 && initial.budget!.deferred > 0);
  assert.equal(initial.budget!.measured, false);
  assert.ok(session.getActiveToolNames().includes("Task"));
  assert.ok(!session.getAllTools().some(t => t.name === "TaskStop"));
  f.queue.push({ name: "ToolSearch", arguments: { query: "select:TaskList,TaskStop" } });
  await session.prompt("list tasks");
  const names = f.requests.map(c => c.tools!.map(t => t.name));
  assert.ok(names[0]!.includes("ToolSearch") && !names[0]!.includes("TaskList"));
  assert.ok(names[1]!.includes("TaskList") && !names[1]!.includes("TaskStop"));
  assert.ok(!f.requests[0]!.systemPrompt!.includes("TaskStop"));
  const usage = session.getContextUsage()!;
  assert.equal(usage.tokens, 12034);
  assert.equal(usage.budget!.available, 32768 - 12034 - 1024);
  await session.prompt("/context");
  assert.match(notice, /Output reserve/);
  assert.equal(f.requests.length, 2);
  session.setActiveToolsByName(["ToolSearch", "read"]);
  assert.equal(session.getContextUsage()!.budget!.visible, 2);
  await session.prompt("again");
  assert.deepEqual(f.requests[2]!.tools!.map(t => t.name).sort(), ["ToolSearch", "read"]);
});

test("projection keeps small catalogs eager, scales with the window and preserves historical aliases", () => {
  const make = (name: string) => ({ name, description: "x".repeat(500), parameters: Type.Object({}) });
  const agent = { ...make("Agent"), aliases: ["Task"] };
  const tools = [make("read"), make("ToolSearch"), make("Task"), agent];
  const auto = new ToolExposure("auto");
  assert.deepEqual(auto.project(tools, 8192).visible.map(t => t.name), ["read", "ToolSearch", "Agent"]);
  assert.equal(tools.length, 4);
  const extra = Array.from({ length: 100 }, (_, i) => make("ext" + i));
  assert.ok(auto.project([...tools, ...extra.slice(0, 20)], 8192).deferred > 0);
  assert.equal(auto.project([...tools, ...extra.slice(0, 20)], 128000).deferred, 0);
  assert.ok(auto.project([...tools, ...extra], 128000).deferred > 0);
  assert.equal(auto.project(extra, 8192).deferred, 0);
  assert.equal(new ToolExposure("eager").project([...tools, ...extra], 8192).deferred, 0);
  const blocked = new ToolExposure("eager", undefined, ["Agent"]);
  assert.equal(blocked.permits("Task"), false);
  const deferred = new ToolExposure("deferred");
  deferred.afterTool({ toolName: "ToolSearch", result: { details: { matches: ["Task"] } } } as never);
  assert.deepEqual(deferred.project(tools, 8192).visible.map(t => t.name), ["read", "ToolSearch", "Agent"]);
});

test("a large incoming prompt counts toward preflight compaction and stale usage does not retrigger it", async () => {
  let compacted = 0;
  const coordinator = new SessionCompactionCoordinator({
    getModel: () => model,
    getCompactionSettings: () => ({ enabled: true, reserveTokens: 4096, keepRecentTokens: 1000 }),
    getBranch: () => compacted ? [{ type: "compaction", timestamp: new Date(1000).toISOString() }] : [],
    runAutoCompaction: async () => { compacted++; return undefined; },
  } as never);
  const last = { role: "assistant", provider: model.provider, model: model.id, timestamp: 1,
    stopReason: "stop", usage: { ...model.cost, input: 28000, totalTokens: 28000 } } as const;
  await coordinator.check(last as never, false, { role: "user", content: "x", timestamp: 2 });
  assert.equal(compacted, 0);
  for (let i = 0; i < 2; i++) {
    await coordinator.check(last as never, false, { role: "user", content: "x".repeat(4000), timestamp: 2 });
  }
  assert.equal(compacted, 1);
});

test("task center lists independent sources, dispatches fresh actions and rejects stale choices", async t => {
  const f = workspace(t);
  const supervision = new SessionSupervision();
  let calls = 0, current = true, message = "";
  let invoke!: (args: string, ctx: unknown) => Promise<void>;
  registerTaskCenter({ supervision, registerCommand: (_name: string, command: any) => { invoke = command.handler; } } as never, () => "tasks");
  supervision.registerTaskSource("fake", () => current ? [{
    id: "one", title: "Work", status: "running", actions: { stop: () => { calls++; } },
  }] : []);
  supervision.registerTaskSource("broken", () => { throw new Error("broken"); });
  const ctx = { agentDir: f.agentDir, hasUI: true, sessionManager: { getSessionId: () => "test" },
    ui: { notify: (text: string) => { message = text; }, select: async (_title: string, items: string[]) => {
      if (items.includes("stop")) { current = false; return "stop"; }
      return items.find(item => item.startsWith("fake/"));
    } } };
  await invoke("list", ctx);
  assert.match(message, /broken\/error.*unavailable/);
  assert.match(message, /fake\/one/);
  await invoke("fake/one stop", ctx);
  await invoke("fake/one constructor", ctx);
  await invoke("", ctx);
  assert.equal(calls, 1);
  assert.match(message, /changed/);
});
