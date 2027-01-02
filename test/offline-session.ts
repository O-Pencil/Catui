/**
 * [WHO]: Scripted extension-free or inline session fixture and offline replies
 * [FROM]: Runtime SDK, temporary journal, settings, auth and event stream
 * [TO]: Request-tail and in-flight tests
 * [HERE]: test/offline-session.ts
 */
import type { TestContext } from "node:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { EventStream } from "@catui/ai/events";
import type { AssistantMessage, AssistantMessageEvent, Context, Model } from "@catui/ai/types";
import { Type } from "@sinclair/typebox";
import { createAgentSession, type TurnTailSource } from "../core/runtime/sdk.js";
import type { AudienceAccess } from "catui-protocol";
import { SessionManager } from "../session.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { AuthStorage } from "../core/platform/config/auth-storage.js";

const model: Model<"openai-completions"> = { id: "test", name: "Test", api: "openai-completions", provider: "test",
  baseUrl: "https://example.invalid", reasoning: false, input: ["text", "image"], contextWindow: 16384, maxTokens: 1024,
  cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 } };

export function reply(tool: boolean, error = false) {
  const message: AssistantMessage = {
    role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: 1,
    content: tool ? [{ type: "toolCall", id: "a", name: "probe", arguments: {} }] : [{ type: "text", text: "ok" }],
    stopReason: error ? "error" : tool ? "toolUse" : "stop", errorMessage: error ? "503 service unavailable" : undefined,
    usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0, cost: { ...model.cost, total: 0 } },
  };
  const stream = new EventStream<AssistantMessageEvent, AssistantMessage>(
    e => e.type === "done" || e.type === "error", e => e.type === "done" ? e.message : message);
  queueMicrotask(() => stream.push(error ? { type: "error", reason: "error", error: message }
    : { type: "done", reason: tool ? "toolUse" : "stop", message }));
  return stream;
}

export async function fixture(t: TestContext, turnTail?: TurnTailSource[], inline = false,
  framework: "standard" | "weak-model-compatible" = "standard", bot = "one", retry = false, access?: AudienceAccess) {
  const dir = mkdtempSync(join(tmpdir(), "catui-tail-"));
  const manager = SessionManager.create(dir, dir, undefined, access);
  const settings = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: retry, baseDelayMs: 1, maxRetries: 1 } });
  const loader = new DefaultResourceLoader({ cwd: dir, agentDir: dir, settingsManager: settings,
    noExtensions: true, noSkills: true, noPromptTemplates: true, noThemes: true,
    systemPromptOverride: () => "Persona " + bot,
    agentsFilesOverride: () => ({ agentsFiles: [{ path: "AGENTS.md", content: "project instructions" }] }),
    extensionFactories: inline ? [api => {
      api.on("context", event => ({ messages: [...event.messages, { role: "user", content: "inline", timestamp: 1 }] }));
      api.registerTool({ name: "probe", label: "Probe", description: "Offline", parameters: Type.Object({}),
        execute: async () => ({ content: [{ type: "text", text: "tool output" }], details: {} }) });
    }] : [] });
  await loader.reload();
  const auth = AuthStorage.create(join(dir, "auth.json"));
  auth.setRuntimeApiKey("test", "offline");
  const { session } = await createAgentSession({ cwd: dir, agentDir: dir, sessionManager: manager,
    settingsManager: settings, authStorage: auth, resourceLoader: loader, model, tools: [], enableMCP: false,
    enableSoul: false, agentLoopFramework: framework, turnTail });
  t.after(() => { session.dispose(); rmSync(dir, { recursive: true, force: true }); });
  const calls: Context[] = [];
  session.agent.streamFn = (_, context) => {
    calls.push(JSON.parse(JSON.stringify(context)));
    return reply(inline && calls.length === 1, retry && calls.length === 1);
  };
  return { session, manager, calls, dir };
}
