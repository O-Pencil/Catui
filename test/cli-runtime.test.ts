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
import { ModelRegistry } from "../core/model-registry.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { createAgentSession, type CreateAgentSessionOptions } from "../core/runtime/sdk.js";
import { ToolAccess } from "../core/runtime/tool-permission.js";
import { MCPClient } from "../core/mcp/mcp-client.js";
import { MCPManager } from "../core/mcp/mcp-manager.js";
import { loadMCPConfig } from "../core/mcp/mcp-config.js";
import { McpTaskJournal } from "../core/mcp/task-journal.js";
import { ToolExposure } from "../core/runtime/tool-exposure.js";
import { SessionCompactionCoordinator } from "../core/runtime/session-compaction-coordinator.js";
import { SessionManager } from "../core/session/session-manager.js";
import { SessionSupervision } from "../core/extensions-host/supervision.js";
import { allTools } from "../core/tools/index.js";
import { SlashDispatcherController } from "../modes/interactive/controllers/slash-dispatcher-controller.js";
import { buildRpcSlashCommands } from "../modes/rpc/rpc-command-handler.js";
import memoryExtension from "../packages/mem-core/src/extension.js";
import taskExtension from "../extensions/builtin/task/index.js";
import { registerTaskCenter } from "../extensions/builtin/task/task-center.js";
import contextExtension from "../extensions/builtin/context-management/index.js";

function mcpFixtures(f: {agentDir: string}) {
  const mcpConfigPath = join(f.agentDir, "fixture.json");
  const defaults = loadMCPConfig(f.agentDir, mcpConfigPath).mcpServers.map(s => ({...s, enabled:false}));
  writeFileSync(mcpConfigPath, JSON.stringify({mcpServers: [...defaults, ...["slow","fast"].map(id => ({id,name:id,enabled:true}))]}));
  return mcpConfigPath;
}

test("a fast service publishes before a blocked service and wait cancellation preserves shared work", async t => {
  const f = workspace(t);
  const published: string[] = [];
  const manager = new MCPManager({agentDir:f.agentDir,mcpConfigPath:mcpFixtures(f), publish: tools => published.push(tools[0].name)});
  const client = manager.getClient();
  let release!: () => void;
  const slow = new Promise<void>(resolve => {release=resolve;});
  t.mock.method(client,"startServer",async (id:string) => { if(id==="slow") await slow; return true; });
  t.mock.method(client,"listTools",async (serverId:string) => [{serverId,name:serverId+"/ping",inputSchema:{type:"object"}}]);
  const all = manager.initialize();
  await manager.connect("fast");
  assert.deepEqual(published, ["mcp_fast_ping"]);
  const cancel = new AbortController();
  const other = manager.connect("slow",cancel.signal);
  cancel.abort();
  await assert.rejects(other,/abort/i);
  release();
  await all;
  assert.equal(published.length,2);
  manager.dispose();
  await assert.rejects(manager.connect("fast"),/unavailable/);
});

test("lazy MCP connects only the requested server and exposes its tools inside the same turn", async t => {
  const f = workspace(t);
  const started: string[] = [];
  t.mock.method(MCPClient.prototype,"startServer",async (id:string) => { started.push(id); return true; });
  t.mock.method(MCPClient.prototype,"listTools",async (serverId:string) => [{serverId,name:serverId+"/ping",inputSchema:{type:"object",properties:{}}}]);
  let called = 0;
  t.mock.method(MCPClient.prototype,"callTool",async () => { called++; return {content:[{type:"text",text:"pong"}]}; });
  const resourceLoader = new DefaultResourceLoader({...f,noExtensions:true,noSkills:true,noPromptTemplates:true,noThemes:true,extensionFactories:[taskExtension]});
  await resourceLoader.reload();
  const session = await f.start({resourceLoader,enableMCP:true,mcpConfigPath:mcpFixtures(f),mcpStartup:"lazy",toolLoading:"deferred"});
  await session.prompt("local task");
  assert.deepEqual(started,[]);
  f.queue.push({ name: "mcp_connect", arguments:{server:"fast"} }, { name: "mcp_fast_ping", arguments:{} });
  await session.prompt("use fast ping");
  assert.deepEqual(started,["fast"]);
  assert.ok(f.requests[2].tools?.some(tool => tool.name==="mcp_fast_ping"));
  assert.equal(called,1);
});

test("MCP server reconnect updates only that server, drops failed tools and rejects actions from a previous reload", async t => {
  const f = workspace(t);
  const started: string[] = [];
  let revision = 1;
  t.mock.method(MCPClient.prototype, "startServer", async (id: string) => {
    started.push(id);
    return id !== "fast" || revision !== 3;
  });
  t.mock.method(MCPClient.prototype, "listTools", async (serverId: string) => [{
    serverId, name: serverId + "/ping" + revision, inputSchema: { type: "object", properties: {} },
  }]);
  const resourceLoader = new DefaultResourceLoader({ ...f, noExtensions: true, noSkills: true,
    noPromptTemplates: true, noThemes: true, extensionFactories: [taskExtension] });
  await resourceLoader.reload();
  const session = await f.start({ resourceLoader, enableMCP: true, mcpConfigPath: mcpFixtures(f) });
  const ctx = { ...f, sessionManager: session.sessionManager, hasUI: true, ui: { notify() {} }, isIdle: () => true };
  const fast = async () => (await resourceLoader.getExtensions().runtime.supervision!.localTasks(ctx as never, ["mcp"]))
    .find(row => row.id === "mcp/server-fast")!;
  assert.equal((await fast()).status, "ready");
  revision = 2;
  await (await fast()).actions!.resume!();
  assert.equal(started.filter(id => id === "slow").length, 1);
  const names = () => session.getActiveToolNames().filter(name => name.startsWith("mcp_")).sort();
  assert.deepEqual(names(), ["mcp_fast_ping2", "mcp_slow_ping1"]);
  revision = 3;
  await assert.rejects(async () => (await fast()).actions!.resume!(), /failed to start/);
  assert.equal((await fast()).status, "failed");
  assert.deepEqual(names(), ["mcp_slow_ping1"]);
  const stale = await fast();
  revision = 4;
  await session.reload();
  await assert.rejects(async () => stale.actions!.resume!(), /Refresh/);
  assert.deepEqual(names(), ["mcp_fast_ping4", "mcp_slow_ping4"]);
  await (await fast()).actions!.resume!();
  assert.deepEqual(names(), ["mcp_fast_ping4", "mcp_slow_ping4"]);
});

test("MCP task references follow tool policy and active credentials without retaining secrets", async t => {
  const f = workspace(t);
  const auth = AuthStorage.inMemory();
  auth.setRuntimeApiKey("cloud", "runtime-secret");
  let permitted = true;
  const create = () => new McpTaskJournal(f.agentDir, () => ({ cwd: f.cwd, session: "one", persist: true }),
    id => ({ id, name: id, authProvider: "cloud", headers: { Authorization: "header-secret" } }),
    provider => auth.credentialFingerprint(provider), (_, name) => permitted && name === "mcp_remote_send");
  const notify = () => {};
  create().observer("remote", "mcp_remote_send")({ taskId: "secret-job", status: "working", message: "sensitive" });
  const [file] = readdirSync(join(f.agentDir, "mcp-tasks"));
  assert.doesNotMatch(readFileSync(join(f.agentDir, "mcp-tasks", file), "utf8"), /runtime-secret|header-secret|sensitive/);
  const journal = create();
  const rows = () => journal.rows({ ui: { notify } } as never, async (_server, _task, signal) => {
    return new Promise((_resolve, reject) => signal.addEventListener("abort", () => reject(signal.reason)));
  });
  const check = rows()[0].actions!.resume!();
  assert.equal(rows()[0].status, "checking");
  await rows()[0].actions!.stop!();
  await check;
  assert.equal(rows()[0].status, "working");
  assert.throws(() => journal.recovery("remote", "unrelated"), /unavailable/);
  permitted = false;
  assert.deepEqual(rows(), []);
  assert.throws(() => journal.recovery("remote", "secret-job"), /unavailable/);
  permitted = true;
  auth.setRuntimeApiKey("cloud", "other-credential");
  assert.equal(rows()[0].actions!.resume, undefined);
  assert.throws(() => journal.recovery("remote", "secret-job"), /unavailable/);
});

test("task journal binds recovery to the server account and session, with no replay", async t => {
  const f = workspace(t);
  let account = "profileA", session = "one";
  const create = () => new McpTaskJournal(f.agentDir,()=>({cwd:f.cwd, session, persist:true}),
    id => ({id,name:id,authProvider:"cloud"}),()=>account);
  create().observer("remote")({taskId:"task-1",status:"working"});
  const registry = create();
  let checks = 0;
  const rows = () => registry.rows({ui:{notify(){}}} as any,async (_id,task) => {
    checks++; assert.equal(task,"task-1");return {content:[]};
  });
  await rows()[0].actions!.resume!();
  assert.equal(checks,1);
  account = "profileB";
  assert.equal(rows()[0].actions!.resume,undefined);
  session = "two";
  assert.deepEqual(rows(),[]);
});

test("context sources report actual instructions and shadowed files without contents", async t => {
  const f = workspace(t);
  writeFileSync(join(f.cwd,"AGENTS.md"),"distinct-private-rule");
  writeFileSync(join(f.cwd,"CLAUDE.md"),"ignored-private-rule");
  const resourceLoader = new DefaultResourceLoader({...f,noExtensions:true,noSkills:true,noPromptTemplates:true,noThemes:true,extensionFactories:[contextExtension]});
  await resourceLoader.reload();
  const session = await f.start({resourceLoader});
  let text = "";
  await session.bindExtensions({uiContext: {notify:(s:string)=>{text=s;}} as any});
  await session.prompt("/context sources");
  assert.match(text,/AGENTS.md/);
  assert.match(text,/CLAUDE.md .*shadowed/);
  assert.doesNotMatch(text,/private-rule/);
  assert.equal(f.requests.length,0);
});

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
  const requestedModels: string[] = [];
  const requests: Context[] = [];
  const queue: Pick<ToolCall, "name" | "arguments">[] = [];
  const stream: ApiStreamSimpleFunction = (m, context) => {
    const events = new AssistantMessageEventStream();
    requestedModels.push(m.id);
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
    root, cwd, agentDir, settingsManager, requests, queue, register, requestedModels, authStorage,
    async start(options: CreateAgentSessionOptions) {
      const { session } = await createAgentSession({ cwd, agentDir, agentCtx, model, authStorage, settingsManager,
        sessionManager: SessionManager.inMemory(cwd, agentCtx), silent: true, enableMCP: false, ...options });
      t.after(() => session.dispose());
      return session;
    },
  };
}

test("profile routing selects real requests, never issues a classifier by default, and preserves explicit model choices", async t => {
  const f = workspace(t);
  const modelRegistry = new ModelRegistry(f.authStorage);
  t.mock.method(modelRegistry, "find", (provider: string, id: string) =>
    provider === model.provider ? { ...model, id } : undefined);
  const settingsManager = SettingsManager.inMemory({routing: {
    coding: model.provider + "/code", review: model.provider + "/lab/reviewer",
    memory: model.provider + "/memory", planning: "missing/model", classification: "primary",
  }});
  const resourceLoader = new DefaultResourceLoader({...f, settingsManager, noExtensions:true,
    noSkills:true, noPromptTemplates:true, noThemes:true, extensionFactories:[contextExtension]});
  await resourceLoader.reload();
  const session = await f.start({model:undefined, modelRegistry, settingsManager, resourceLoader});
  await session.bindExtensions({uiContext: {notify: () => {}} as never});
  const context = session.extensionRunner!.createContext();
  assert.equal(session.model!.id, "code");
  assert.equal(context.modelForRole!("classification")!.id, "code");
  assert.throws(() => context.modelForRole!("planning"), /Unknown model.*planning/);
  assert.deepEqual(f.requestedModels, []);
  assert.equal(await context.completeSimple("Review", "input", "review"), "Done");
  assert.equal(await context.completeSimple("Learn", "input", "memory"), "Done");
  assert.equal(await context.completeSimple("Default", "input"), "Done");
  assert.deepEqual(f.requestedModels, ["lab/reviewer", "memory", "code"]);
  const explicit = await f.start({ modelRegistry, settingsManager, toolPermission:"read-only" });
  assert.equal(explicit.model!.id, "mock");
});

test("TUI and RPC expose the active memory owner, with no model call or built-in shadow", async t => {
  const f = workspace(t);
  const previous = process.env.CATUI_MEMORY_MODE;
  process.env.CATUI_MEMORY_MODE = "read-only";
  t.after(() => {
    if (previous === undefined) delete process.env.CATUI_MEMORY_MODE;
    else process.env.CATUI_MEMORY_MODE = previous;
  });
  const resourceLoader = new DefaultResourceLoader({...f,noExtensions:true,noSkills:true,noPromptTemplates:true,
    noThemes:true,extensionFactories:[memoryExtension]});
  await resourceLoader.reload();
  const session = await f.start({resourceLoader});
  const notices: string[] = [];
  await session.bindExtensions({uiContext:{notify:(s:string)=>notices.push(s)} as never});
  const commands = buildRpcSlashCommands(session);
  assert.equal(commands.filter(c => c.name === "memory").length, 1);
  assert.ok(commands.some(c => c.name === "mem-search"));
  const dispatcher = new SlashDispatcherController({commands:{
    isExtensionCommand: () => !!session.extensionRunner?.getCommand("memory"),
    handleMemoryCommand: () => assert.fail("used legacy help"),
  }} as never);
  assert.equal(await dispatcher.execute("/memory explain"), false);
  assert.equal(await session.tryExecuteExtensionCommand("/memory explain"), true);
  assert.match(notices.at(-1)!, /Memory read-only/);
  assert.deepEqual(f.requests, []);
});

test("startup shows recoverable work without dispatching tasks or querying other owners", async () => {
  const supervision = new SessionSupervision();
  const notices: string[] = [];
  const ctx = { hasUI: true, sessionManager:{getSessionId: () => "one"}, ui:{notify: (s: string) => notices.push(s)} };
  supervision.bind({ context: () => ctx } as never);
  let count = 0;
  let ready: any;
  const actions = {resume: () => {count++;}};
  supervision.registerTaskSource("mcp", () => [{id:"old", title:"job", status:"working", actions}]);
  supervision.registerTaskSource("subagent", () => [{id:"w", title:"patch", status:"awaiting recovery", actions}]);
  supervision.registerTaskSource("other", () => {count++;return [];});
  registerTaskCenter({supervision, on: (_:string, cb: unknown) => {ready=cb;}, registerCommand() {}} as never, () => "task");
  await ready({}, ctx);
  assert.match(notices[0], /\/tasks.*2/);
  assert.equal(count, 0);
});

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
