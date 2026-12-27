/**
 * [WHO]: MCP transport progress, cancellation, task and replay regression tests
 * [FROM]: File-configured MCP client and real adapter with local stdio or stubbed fetch
 * [TO]: Agent CLI acceptance suite
 * [HERE]: test/mcp-operations.test.ts - offline fixtures
 */
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { MCPClient } from "../core/mcp/mcp-client.js";
import { loadMCPTools } from "../core/mcp/mcp-adapter.js";

function clientFor(t: TestContext) {
  const dir = mkdtempSync(join(tmpdir(), "catui-mcp-op-"));
  const client = new MCPClient(undefined, dir);
  t.after(() => { client.stopAllServers(); rmSync(dir, { recursive: true, force: true }); });
  return client;
}

const content = [{ type: "text", text: "finished" }];
async function server(t: TestContext, tasks: boolean, handle: (msg: any, signal?: AbortSignal | null) => Response | Promise<Response>) {
  const client = clientFor(t);
  const calls: string[] = [];
  client.addServer({ id: "demo", name: "Demo", transport: "http", url: "https://example.invalid" });
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    if (options.method === "DELETE") return new Response(null, { status: 204 });
    const msg = JSON.parse(String(options.body));
    const { method, id } = msg;
    calls.push(method);
    if (method === "initialize") return Response.json({ id, result: {
      protocolVersion: "2025-11-25", capabilities: tasks ? { tasks: { requests: { tools: { call: {} } }, cancel: {} } } : {},
    } }, { headers: { "Mcp-Session-Id": "session" } });
    if (method === "notifications/initialized") return new Response(null, { status: 202 });
    if (method === "tools/list") return Response.json({ id, result: { tools: [
      { name: "run", inputSchema: { type: "object" }, execution: { taskSupport: "optional" } },
    ] } });
    return handle(msg, options.signal);
  });
  assert.equal(await client.startServer("demo"), true);
  return { client, calls, tools: await loadMCPTools(client) };
}

test("HTTP streams only correlated updates and returns without waiting for EOF", async t => {
  let finish!: () => void;
  const { tools } = await server(t, false, ({ id, params }) => {
    assert.equal(params.task, undefined);
    const body = new ReadableStream({
      start(controller) {
        const send = (data: unknown) => {
          const bytes = new TextEncoder().encode("data: " + JSON.stringify(data) + "\r\n\r\n");
          controller.enqueue(bytes.slice(0, 9));
          controller.enqueue(bytes.slice(9));
        };
        send({ id: id + 1, result: { content: [] } });
        for (const progressToken of ["wrong", params._meta.progressToken]) {
          send({ method: "notifications/progress", params: { progressToken, progress: 1, total: 5, message: "indexing" } });
        }
        finish = () => send({ id, result: { content } });
      },
    });
    return new Response(body, { headers: { "Content-Type": "text/event-stream" } });
  });
  assert.equal(tools.length, 1);
  const updates: any[] = [];
  const result = await tools[0]!.execute("id", {}, undefined, p => { updates.push(p); finish(); }, {} as never);
  assert.deepEqual(result.content, content);
  assert.equal(updates.length, 1);
  assert.equal(updates[0].content[0].text, "1/5 indexing");
  assert.equal(updates[0].details.mcpProgress.progress, 1);
});

test("HTTP expired session never reissues a tool call and propagates abort", async t => {
  const { client, calls } = await server(t, false, () => new Response("expired", { status: 404 }));
  assert.match((await client.callTool("demo/run", {})).error!, /Verify before retrying/);
  assert.equal(calls.filter(m => m === "tools/call").length, 1);
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(client.callTool("demo/run", {}, undefined, { signal: controller.signal }), /abort/i);
  assert.equal(calls.filter(m => m === "tools/call").length, 1);
});

test("HTTP cancellation aborts an in-flight fetch", async t => {
  const controller = new AbortController();
  let cancelledId: number | undefined;
  const { client } = await server(t, false, (msg, signal) => {
    if (msg.method === "notifications/cancelled") {
      cancelledId = msg.params.requestId;
      return new Response(null, { status: 202 });
    }
    return new Promise<Response>((_, reject) => {
      signal!.addEventListener("abort", () => reject(signal!.reason), { once: true });
      controller.abort();
    });
  });
  await assert.rejects(client.callTool("demo/run", {}, undefined, { signal: controller.signal }), /abort/i);
  assert.equal(typeof cancelledId, "number");
});

test("advertised tasks report progress and resume by ID without repeating tools/call", async t => {
  const { client, calls, tools } = await server(t, true, ({ method, params, id }) => {
    if (method === "tools/call") {
      assert.deepEqual(params.task, {});
      return Response.json({ id, result: { task: { taskId: "job", status: "working", pollInterval: 10 } } });
    }
    assert.equal(params.taskId, "job");
    return Response.json({ id, result: method === "tasks/get" ? { taskId: "job", status: "completed" } : { content } });
  });
  const states: string[] = [];
  const result = await client.callTool("demo/run", {}, undefined, { onProgress: p => states.push(p.status!) });
  assert.deepEqual(states, ["working", "completed"]);
  assert.equal(result.content[0]!.text, "finished");
  const resume = tools.find(t => t.name === "mcp_demo_resume_task")!;
  const resumed = await resume.execute("id", { taskId: "job" }, undefined, undefined, {} as never);
  assert.deepEqual(resumed.content, content);
  assert.deepEqual(calls.slice(3), ["tools/call", "tasks/get", "tasks/result", "tasks/get", "tasks/result"]);
});

test("aborting an existing task lookup leaves the original remote task running", async t => {
  const controller = new AbortController();
  const { client, calls } = await server(t, true, ({ id }) =>
    Response.json({ id, result: { taskId: "pending", status: "working" } }));
  await assert.rejects(client.resumeTask("demo", "pending", {
    signal: controller.signal, onProgress: () => controller.abort(),
  }), /abort/i);
  assert.deepEqual(calls.slice(3), ["tasks/get"]);
});

test("task cancellation asks the server to cancel only the job in progress", async t => {
  const controller = new AbortController();
  const { client, calls } = await server(t, true, ({ method, id, params }) => {
    if (method === "tasks/cancel") assert.deepEqual(params, { taskId: "pending" });
    return Response.json({ id, result: { task: { taskId: "pending", status: "working" } } });
  });
  await assert.rejects(client.callTool("demo/run", {}, undefined, {
    signal: controller.signal, onProgress: () => controller.abort(),
  }), /abort/i);
  assert.deepEqual(calls.slice(3), ["tools/call", "tasks/cancel"]);
});

test("stdio reports progress, cancels pending requests, and supports the next call after timeout", async t => {
  const client = clientFor(t);
  client.addServer({ id: "pipe", name: "Pipe", command: process.execPath, args: ["-e", `
    let cancelled = [];
    require("node:readline").createInterface({input: process.stdin}).on("line", raw => {
      const { method, id, params } = JSON.parse(raw);
      const reply = result => console.log(JSON.stringify({ id, result }));
      if (method === "initialize") reply({ capabilities: {} });
      if (method === "tools/list") reply({ tools: [{ name: "run" }] });
      if (method === "notifications/cancelled") cancelled.push(params.requestId);
      if (method === "tools/call" && params.arguments.done) reply({ content: [{ type: "text", text: String(cancelled.length) }] });
      else if (method === "tools/call" && params._meta) console.log(JSON.stringify({
        method: "notifications/progress", params: { progressToken: params._meta.progressToken, progress: 2 }
      }));
    });`] });
  assert.equal(await client.startServer("pipe"), true);
  const controller = new AbortController();
  await assert.rejects(client.callTool("pipe/run", {}, 2000, {
    signal: controller.signal, onProgress: p => { assert.equal(p.progress, 2); controller.abort(); },
  }), /abort/i);
  assert.match((await client.callTool("pipe/run", {}, 60)).error!, /timed out/);
  const result = await client.callTool("pipe/run", { done: true });
  assert.equal(result.content[0]!.text, "2");
});
