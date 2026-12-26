/**
 * [WHO]: Embedded account, configured SSE progress and session acceptance tests
 * [FROM]: Public SDK, loopback MCP/OAuth fixtures and scripted model events
 * [TO]: test:mcp
 * [HERE]: Verify authorization boundaries without a CLI or third-party credentials
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer, type ServerResponse } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { EventStream } from "@catui/ai/events";
import type { AssistantMessage, AssistantMessageEvent } from "@catui/ai/types";
import { getModel } from "@catui/ai/models";
import { createAgentSession, type CreateAgentSessionOptions } from "../index.js";
import { AuthStorage, DefaultResourceLoader, SettingsManager } from "../public-config.js";
import { SessionManager } from "../session.js";
import { McpConnection, type McpCredentialStore } from "../runtime.js";

async function fixture(t: TestContext) {
  const calls: string[] = [];
  const terminated: string[] = [];
  const challenges = new Map<string, string>();
  const tokens = new Map<string, string>();
  let refreshes = 0;
  let stream: ServerResponse | undefined;
  let issuerOverride: string | undefined;
  let requireScope = false;
  const server = createServer(async (req, res) => {
    const json = (value: unknown) => {
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify(value));
    };
    let body = "";
    for await (const chunk of req) body += chunk;
    if (req.url?.startsWith("/.well-known/oauth-protected-resource")) {
      return json({ resource: `${url}/figma`, authorization_servers: [url], scopes_supported: ["mcp:connect"] });
    }
    if (req.url?.startsWith("/.well-known/oauth-authorization-server")) {
      return json({ issuer: issuerOverride ?? url, authorization_endpoint: `${url}/authorize`, token_endpoint: `${url}/token`,
        registration_endpoint: `${url}/register`, response_types_supported: ["code"],
        code_challenge_methods_supported: ["S256"], token_endpoint_auth_methods_supported: ["none"] });
    }
    if (req.url === "/register") {
      res.statusCode = 201;
      return json({ ...JSON.parse(body), client_id: "test" });
    }
    if (req.url === "/token") {
      const form = new URLSearchParams(body);
      const account = form.get("code") ?? form.get("refresh_token")!;
      if (form.has("code")) {
        const challenge = createHash("sha256").update(form.get("code_verifier")!).digest("base64url");
        assert.equal(challenge, challenges.get(account));
      } else refreshes++;
      const access = `${account}-${refreshes}`;
      tokens.set(account, access);
      return json({ access_token: access, token_type: "Bearer", refresh_token: account, expires_in: 3600 });
    }
    if (req.url === "/sse" && req.headers.authorization === "Bearer legacy") {
      stream = res;
      res.writeHead(200, { "content-type": "text/event-stream" });
      res.write("event: endpoint\ndata: /post\n\n");
      return;
    }
    if (req.method === "DELETE" && req.headers.authorization) {
      terminated.push(String(req.headers["mcp-session-id"]));
      return res.writeHead(204).end();
    }
    if (req.method !== "POST") return res.writeHead(405).end();
    const key = req.headers.authorization?.slice(7);
    const account = req.url === "/figma"
      ? [...tokens].find(([, token]) => token === key)?.[0]
      : key;
    if (!account) return res.writeHead(401, { "WWW-Authenticate": 'Bearer scope="mcp:connect"' }).end();
    const { method, params, id } = JSON.parse(body);
    if (req.url === "/stateful") {
      if (method === "initialize") res.setHeader("Mcp-Session-Id", "fixture-session");
      if (method === "tools/call" && req.headers["mcp-session-id"]) return res.writeHead(404).end();
    }
    const reply = (result: unknown) => {
      const payload = { jsonrpc: "2.0", id, result };
      if (req.url !== "/post") return json(payload);
      stream!.write(`event: message\ndata: ${JSON.stringify(payload)}\n\n`);
      res.writeHead(202).end();
    };
    if (method === "initialize") return reply({ protocolVersion: params.protocolVersion,
      capabilities: { tools: {} }, serverInfo: { name: "fixture", version: "1" } });
    if (method === "tools/list") return reply({ tools: [{ name: params.cursor ? "write" : "read",
      inputSchema: { type: "object", properties: {} } }], nextCursor: params.cursor ? undefined : "next" });
    if (method === "tools/call") {
      if (requireScope) return res.writeHead(403, {
        "WWW-Authenticate": 'Bearer error="insufficient_scope", scope="mcp:write"',
      }).end();
      calls.push(`${account}/${params.name}`);
      if (req.url === "/post" && params._meta?.progressToken !== undefined) {
        const update = { jsonrpc: "2.0", method: "notifications/progress",
          params: { progressToken: params._meta.progressToken, progress: 1, total: 3, message: "working" } };
        stream!.write(`event: message\ndata: ${JSON.stringify(update)}\n\n`);
      }
      if (req.url === "/mixed") return reply({ content: [{ type: "text", text: "Created" }], structuredContent: { id: 42 } });
      return reply({ content: [{ type: "text", text: account }] });
    }
    return res.writeHead(202).end();
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  t.after(() => { server.close(); server.closeAllConnections(); });
  const address = server.address();
  assert.ok(address && typeof address !== "string");
  const url = `http://127.0.0.1:${address.port}`;
  const saved = new Map<string, string>();
  const store: McpCredentialStore = {
    async get(k) { return saved.get(k); },
    async set(k, v) { saved.set(k, v); },
    async delete(k) { saved.delete(k); },
  };
  const oauth = (id: string, invalid = false) => {
    const connection = new McpConnection({ id, url: `${url}/figma`, auth: {
      type: "oauth", redirectUrl: `${url}/callback`, store,
      async authorize(target) {
        const params = target.searchParams;
        assert.equal(params.get("scope"), requireScope ? "mcp:write" : "mcp:connect");
        requireScope = false;
        assert.equal(params.get("code_challenge_method"), "S256");
        challenges.set(id, params.get("code_challenge")!);
        return `${url}/callback?code=${id}&state=${invalid ? "wrong" : params.get("state")}`;
      },
    } });
    t.after(() => connection.revoke());
    return connection;
  };
  return { url, calls, terminated, tokens, oauth, saved, store, refreshes: () => refreshes,
    requireWriteScope() { requireScope = true; },
    changeIssuer() { issuerOverride = `${url}/different`; } };
}

async function sessionFor(t: TestContext, options: CreateAgentSessionOptions) {
  const dir = mkdtempSync(join(tmpdir(), "catui-connection-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const settingsManager = SettingsManager.inMemory({ retry: { enabled: false } });
  const resourceLoader = new DefaultResourceLoader({ cwd: dir, agentDir: dir, settingsManager,
    noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true });
  await resourceLoader.reload();
  const authStorage = options.authStorage ?? AuthStorage.inMemory();
  authStorage.setRuntimeApiKey("openai", "offline");
  const { session } = await createAgentSession({ cwd: dir, agentDir: dir, authStorage,
    sessionManager: SessionManager.create(dir, dir), resourceLoader, settingsManager,
    model: getModel("openai", "gpt-4o-mini"), tools: [], silent: true, ...options });
  t.after(() => session.dispose());
  return session;
}

test("two OAuth accounts: scoped discovery, single-flight refresh, restore and revocation", async t => {
  const f = await fixture(t);
  const a = f.oauth("design");
  const b = f.oauth("team");
  await Promise.all([a.connect(), b.connect()]);
  assert.equal(f.saved.size, 2);
  assert.deepEqual(a.snapshot, { id: "design", status: "ready", tools: ["read", "write"] });
  assert.throws(() => a.grant(["unknown"]), /Unknown/);
  const first = await sessionFor(t, { customTools: a.grant(["read"]) });
  const second = await sessionFor(t, { customTools: b.grant(["write"]) });
  assert.deepEqual(first.getActiveToolNames().filter(name => name.startsWith("mcp_")), ["mcp_design_read"]);
  assert.deepEqual(second.getActiveToolNames().filter(name => name.startsWith("mcp_")), ["mcp_team_write"]);
  const read = () => first.agent.state.tools.find(tool => tool.name === "mcp_design_read")!.execute("r", {});
  const write = () => second.agent.state.tools.find(tool => tool.name === "mcp_team_write")!.execute("w", {});
  f.tokens.delete("design");
  await Promise.all([read(), read()]);
  assert.equal(f.refreshes(), 1);
  await a.disconnect();
  await a.connect();
  await assert.rejects(read(), /inactive/);
  const [current] = a.grant(["read"]);
  await a.revoke();
  assert.equal(f.saved.size, 1);
  await assert.rejects(current.execute("r", {}, undefined, undefined, null!), /inactive/);
  await write();
  assert.deepEqual(f.calls, ["design/read", "design/read", "team/write"]);
});

test("scope challenges request fresh consent on reconnect, never replaying a write", async t => {
  const f = await fixture(t);
  const account = f.oauth("design");
  await account.connect();
  f.requireWriteScope();
  const write = () => account.grant(["write"])[0].execute("w", {}, undefined, undefined, null!);
  await assert.rejects(write());
  assert.equal(account.snapshot.status, "authorization_required");
  await account.connect();
  assert.deepEqual(f.calls, []);
  await write();
  assert.deepEqual(f.calls, ["design/write"]);
  assert.equal(f.refreshes(), 0);
});

test("reconnect and disconnect release the old server session once each", async t => {
  const f = await fixture(t);
  const account = new McpConnection({ id: "issues", url: `${f.url}/stateful`,
    auth: { type: "apiKey", getKey: async () => "team" } });
  await account.connect();
  await account.connect();
  assert.deepEqual(f.terminated, ["fixture-session"]);
  await account.disconnect();
  await account.disconnect();
  assert.deepEqual(f.terminated, ["fixture-session", "fixture-session"]);
});

test("a session 404 disables grants without replaying the request", async t => {
  const f = await fixture(t);
  const account = new McpConnection({ id: "issues", url: `${f.url}/stateful`,
    auth: { type: "apiKey", getKey: async () => "team" } });
  t.after(() => account.disconnect());
  await account.connect();
  const [write] = account.grant(["write"]);
  await assert.rejects(write.execute("w", {}, undefined, undefined, null!));
  assert.equal(account.snapshot.status, "failed");
  assert.throws(() => account.grant(["read"]), /not ready/);
  await account.connect();
  await assert.rejects(write.execute("w", {}, undefined, undefined, null!), /inactive/);
  assert.deepEqual(f.calls, []);
});

test("tool results preserve data not contained in the text summary", async t => {
  const f = await fixture(t);
  const account = new McpConnection({ id: "issues", url: `${f.url}/mixed`,
    auth: { type: "apiKey", getKey: async () => "team" } });
  t.after(() => account.disconnect());
  await account.connect();
  const [write] = account.grant(["write"]);
  const result = await write.execute("w", {}, undefined, undefined, null!);
  assert.deepEqual(result.content, [{ type: "text", text: "Created" }, { type: "text", text: '{"id":42}' }]);
});

test("a failed store deletion blocks restoration until revocation is retried", async t => {
  const f = await fixture(t);
  const account = f.oauth("design");
  await account.connect();
  const remove = f.store.delete;
  f.store.delete = async () => { throw new Error("Store offline"); };
  await assert.rejects(account.revoke(), /Store offline/);
  f.store.delete = remove;
  await assert.rejects(account.connect(), /connection failed/);
  await account.revoke();
  assert.equal(f.saved.size, 0);
  await account.connect();
  assert.equal(account.snapshot.status, "ready");
});

test("OAuth rejects mismatched state before exchange and can be retried", async t => {
  const f = await fixture(t);
  const connection = f.oauth("account", true);
  await assert.rejects(connection.connect(), /authorization required/);
  assert.equal(connection.snapshot.status, "authorization_required");
  assert.equal(f.tokens.size, 0);
  assert.throws(() => connection.grant(["read"]), /not ready/);
  await connection.revoke();
  assert.equal(f.saved.size, 0);
  await f.oauth("account").connect();
});

test("OAuth discovery rejects a mismatched issuer before registration", async t => {
  const f = await fixture(t);
  f.changeIssuer();
  await assert.rejects(f.oauth("team").connect(), /authorization required/);
  assert.equal(f.saved.size, 0);
});

test("revocation during login prevents a late callback from restoring credentials", async t => {
  const f = await fixture(t);
  let started!: () => void;
  const ready = new Promise<void>(resolve => { started = resolve; });
  const connection = new McpConnection({ id: "design", url: `${f.url}/figma`, auth: {
    type: "oauth", redirectUrl: `${f.url}/callback`,
    async authorize(target, signal) {
      started();
      await new Promise(resolve => signal.addEventListener("abort", resolve, { once: true }));
      return `${f.url}/callback?state=${target.searchParams.get("state")}&code=late`;
    },
  } });
  const pending = assert.rejects(connection.connect(), /cancelled/);
  await ready;
  await connection.revoke();
  await pending;
  assert.equal(connection.snapshot.status, "disconnected");
  assert.equal(f.tokens.size, 0);
});

test("withdrawal while the key store is pending does not dispatch the write", async t => {
  const f = await fixture(t);
  const lifetime = new AbortController();
  let withdraw = false;
  const account = new McpConnection({ id: "issues", url: `${f.url}/issues`, auth: {
    type: "apiKey", async getKey() {
      if (withdraw) lifetime.abort();
      return "team";
    },
  } });
  t.after(() => account.disconnect());
  await account.connect();
  const [write] = account.grant(["write"], lifetime.signal);
  withdraw = true;
  await assert.rejects(write.execute("w", {}, undefined, undefined, null!));
  assert.deepEqual(f.calls, []);
});

test("API key grants honor SDK approval and independent grant withdrawal", async t => {
  const f = await fixture(t);
  const connection = new McpConnection({ id: "issues", url: `${f.url}/issues`,
    auth: { type: "apiKey", getKey: async () => "team" } });
  t.after(() => connection.disconnect());
  await connection.connect();
  const decisions: string[] = [];
  const lifetime = new AbortController();
  const session = await sessionFor(t, {
    customTools: connection.grant(["write"], lifetime.signal),
    canUseTool: event => {
      decisions.push(event.toolName);
      return { decision: "deny" };
    },
  });
  let turn = 0;
  session.agent.streamFn = () => {
    const stream = new EventStream<AssistantMessageEvent, AssistantMessage>(
      event => event.type === "done", event => {
        if (event.type !== "done") throw new Error("Unexpected event");
        return event.message;
      });
    const call = ++turn === 1;
    const reason = call ? "toolUse" : "stop";
    const message: AssistantMessage = { role: "assistant", stopReason: reason, provider: "openai", api: "openai-completions",
      model: "gpt-4o-mini", timestamp: 1, usage: { input: 1, output: 1, totalTokens: 2, cacheRead: 0,
        cacheWrite: 0, cost: { input: 0, output: 0, total: 0, cacheRead: 0, cacheWrite: 0 } },
      content: call ? [{ type: "toolCall", id: "probe", name: "mcp_issues_write", arguments: {} }]
        : [{ type: "text", text: "done" }] };
    queueMicrotask(() => stream.push({ type: "done", reason, message }));
    return stream;
  };
  await session.prompt("run probe");
  assert.deepEqual(decisions, ["mcp_issues_write"]);
  assert.deepEqual(f.calls, []);
  lifetime.abort();
  await assert.rejects(session.agent.state.tools.find(tool => tool.name === "mcp_issues_write")!.execute("w", {}), /inactive/);
  const other = await sessionFor(t, { customTools: connection.grant(["read"]) });
  session.dispose();
  await other.agent.state.tools.find(tool => tool.name === "mcp_issues_read")!.execute("r", {});
  assert.deepEqual(f.calls, ["team/read"]);
});

test("configured MCP reload observes logout through a separate auth storage", async t => {
  const f = await fixture(t);
  const dir = mkdtempSync(join(tmpdir(), "catui-logout-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const path = join(dir, "auth.json");
  const authStorage = AuthStorage.create(path);
  authStorage.set("fixture", { type: "api_key", key: "legacy" });
  const mcpConfigPath = join(dir, "fixture.json");
  writeFileSync(mcpConfigPath, JSON.stringify({ mcpServers: [
    ...["filesystem", "memory", "sequential-thinking"].map(id => ({ id, enabled: false })),
    { id: "legacy", enabled: true, transport: "http", url: `${f.url}/issues`, authProvider: "fixture" },
  ] }));
  const session = await sessionFor(t, { enableMCP: true, authStorage, mcpConfigPath });
  assert.ok(session.getActiveToolNames().includes("mcp_legacy_read"));
  AuthStorage.create(path).logout("fixture");
  await session.reload();
  assert.equal(authStorage.get("fixture"), undefined);
  assert.ok(!session.getActiveToolNames().includes("mcp_legacy_read"));
});

test("file-configured HTTP, SSE and stdio use the SDK storage and server lifecycle", async t => {
  const f = await fixture(t);
  const dir = mkdtempSync(join(tmpdir(), "catui-config-"));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const mcpConfigPath = join(dir, "fixture.json");
  const authStorage = AuthStorage.inMemory();
  authStorage.setRuntimeApiKey("fixture", "legacy");
  const script = join(dir, "server.cjs");
  writeFileSync(script, `
    require("node:readline").createInterface({input: process.stdin}).on("line", line => {
      const {method, id} = JSON.parse(line);
      if (id == null) return;
      const result = method === "tools/list" ? { tools: [{name:"probe"}] } :
        method === "tools/call" ? {content:[{type:"text",text:"stdio"}]} : {};
      console.log(JSON.stringify({jsonrpc:"2.0", id, result}));
    });
  `);
  writeFileSync(mcpConfigPath, JSON.stringify({ mcpServers: [
    ...["filesystem", "memory", "sequential-thinking"].map(id => ({ id, enabled: false })),
    { id: "legacy", enabled: true, transport: "http", url: `${f.url}/issues`, authProvider: "fixture" },
    { id: "events", transport: "sse", sseUrl: `${f.url}/sse`, authProvider: "fixture" },
    { id: "local", transport: "stdio", command: process.execPath, args: [script] },
  ] }));
  const exits = process.listenerCount("exit");
  const session = await sessionFor(t, { enableMCP: true, authStorage, mcpConfigPath });
  for (const name of ["mcp_legacy_read", "mcp_events_write", "mcp_local_probe"]) {
    const tool = session.agent.state.tools.find(t => t.name === name);
    assert.ok(tool, session.getActiveToolNames().join(","));
    const events: unknown[] = [];
    const result = await tool.execute("r", {}, undefined, update => events.push(update.content));
    if (name === "mcp_events_write") assert.deepEqual(events, [[{ type: "text", text: "1/3 working" }]]);
    assert.deepEqual(result.content, [{ type: "text", text: name === "mcp_local_probe" ? "stdio" : "legacy" }]);
  }
  assert.deepEqual(f.calls, ["legacy/read", "legacy/write"]);
  session.dispose();
  assert.equal(process.listenerCount("exit"), exits);
});
