/**
 * [WHO]: Verifies host instructions and delegation tools across SDK rebuilds
 * [FROM]: Public SDK entry points and a local OpenAI-compatible fixture
 * [TO]: test:sessions
 * [HERE]: test/sdk-embedding.test.ts - provider request and session restore regression
 */
import assert from "node:assert/strict";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test, { type TestContext } from "node:test";
import { createAgentSession, type CreateAgentSessionOptions } from "../index.js";
import { AuthStorage, DefaultResourceLoader, SettingsManager } from "../public-config.js";
import { SessionManager } from "../session.js";

const delegation = ["Agent", "Task", "SendMessage"];

async function resources(t: TestContext) {
  const cwd = mkdtempSync(join(tmpdir(), "catui-embedding-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const settingsManager = SettingsManager.inMemory({ retry: { enabled: false }, compaction: { enabled: false } });
  const agentCtx = { id: "sdk", path: cwd };
  const resourceLoader = new DefaultResourceLoader({
    cwd, agentCtx, settingsManager,
    noExtensions: true, noSkills: true, noThemes: true, noPromptTemplates: true,
    systemPrompt: "Loader base",
    appendSystemPrompt: "Loader appendix",
    agentsFilesOverride: () => ({ agentsFiles: [] }),
  });
  await resourceLoader.reload();
  const authStorage = AuthStorage.inMemory();
  authStorage.setRuntimeApiKey("fixture", "offline");
  return { cwd, agentCtx, settingsManager, resourceLoader, authStorage };
}

interface RequestBody {
  messages: { role: string; content: string | { text: string }[] }[];
  tools?: { function: { name: string } }[];
}

test("host instructions reach each request once and delegation stays disabled across rebuilds", async (t) => {
  const requests: RequestBody[] = [];
  const server = createServer(async (req, res) => {
    let body = "";
    for await (const part of req) body += part;
    requests.push(JSON.parse(body));
    res.writeHead(200, { "Content-Type": "text/event-stream" });
    res.end('data: {"choices":[{"index":0,"delta":{"role":"assistant","content":"ok"},"finish_reason":"stop"}]}\n\ndata: [DONE]\n\n');
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => server.close());
  const address = server.address();
  assert.ok(address && typeof address === "object");
  const shared = await resources(t);
  const options: CreateAgentSessionOptions = {
    ...shared,
    tools: [],
    enableSubAgentTools: false,
    model: {
      id: "test", name: "Test", api: "openai-completions", provider: "fixture",
      baseUrl: `http://127.0.0.1:${address.port}/v1`, reasoning: false, input: ["text"],
      contextWindow: 32768, maxTokens: 1024,
      cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
    },
  };
  const manager = SessionManager.create(shared.cwd, shared.cwd, shared.agentCtx);
  const { session } = await createAgentSession({ ...options, sessionManager: manager, systemPrompt: "Test agent" });
  try {
    assert.ok(session.systemPrompt.endsWith("Test agent"));
    assert.deepEqual(session.getActiveToolNames(), []);
    await session.prompt("first");
    session.setActiveToolsByName(["read", ...delegation]);
    assert.deepEqual(session.getActiveToolNames(), ["read"]);
    await session.prompt("tool change");
    await session.reload();
    assert.deepEqual(session.getActiveToolNames(), ["read"]);
    assert.ok(!session.getAllTools().some(tool => delegation.includes(tool.name)));
    await session.prompt("reload");
  } finally {
    session.dispose();
  }

  const file = manager.getSessionFile();
  assert.ok(file);
  const { session: resumed } = await createAgentSession({
    ...options,
    sessionManager: SessionManager.open(file, shared.cwd, shared.agentCtx),
    systemPrompt: { type: "preset", preset: "default", append: "Test agent" },
  });
  try {
    await resumed.prompt("resume");
  } finally {
    resumed.dispose();
  }
  assert.equal(requests.length, 4);
  const history = requests[3].messages.filter(message => message.role === "user");
  assert.deepEqual(history.map(({ content }) => typeof content === "string" ? content : content[0].text),
    ["first", "tool change", "reload", "resume"]);
  assert.deepEqual(requests.map(request => request.tools?.map(tool => tool.function.name) ?? []),
    [[], ["read"], ["read"], []]);
  for (const { messages } of requests) {
    const system = messages.filter(message => message.role === "system");
    assert.equal(system.length, 1);
    assert.ok(typeof system[0].content === "string");
    for (const text of ["Loader base", "Loader appendix", "Test agent"]) {
      assert.equal(system[0].content.split(text).length - 1, 1, text);
    }
  }
  assert.deepEqual(shared.resourceLoader.getAppendSystemPrompt(), ["Loader appendix"]);
});

test("delegation tools are enabled by default even with an empty built-in selection", async (t) => {
  const options = await resources(t);
  const { session } = await createAgentSession({ ...options, tools: [], sessionManager: SessionManager.inMemory(options.cwd) });
  try {
    assert.deepEqual(session.getActiveToolNames(), delegation);
    await session.reload();
    assert.deepEqual(session.getActiveToolNames(), delegation);
  } finally {
    session.dispose();
  }
});
