/**
 * [WHO]: runFixture() exercises real file tools, runtime schema selection and an isolated task verifier
 * [FROM]: SDK, AI registry, TypeBox, ToolSearch and Node filesystem primitives
 * [TO]: scripts/model-eval.ts and offline regression tests
 * [HERE]: scripts/benchmarks/model-fixture.ts - provider-independent task measurements
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Type } from "@sinclair/typebox";
import { AssistantMessageEventStream } from "@catui/ai/events";
import { ensureApiProvider, registerApiProvider, unregisterApiProviders, type ApiStreamSimpleFunction } from "@catui/ai/registry";
import type { Api, Context, Model, ToolCall } from "@catui/ai/types";
import type { ToolDefinition } from "../../core/extensions-host/types.js";
import type { ModelRegistry } from "../../core/model-registry.js";
import { NO_AUTH_API_KEY } from "../../core/model/custom-providers.js";
import { AuthStorage } from "../../core/platform/config/auth-storage.js";
import { DefaultResourceLoader } from "../../core/platform/config/resource-loader.js";
import { SettingsManager } from "../../core/platform/config/settings-manager.js";
import { createAgentSession } from "../../core/runtime/sdk.js";
import type { ToolLoading } from "../../core/runtime/tool-exposure.js";
import { SessionManager } from "../../core/session/session-manager.js";
import { allTools } from "../../core/tools/index.js";
import { createToolSearchTool } from "../../extensions/builtin/task/task-tools/tool-search-tool.js";

export const scriptedApi = "catui-scripted-eval";
const tracker = "mcp__tracker__issue_0";
const boundary = {
	file: "limit.ts", original: "export const isFull = (n: number, limit: number) => n > limit;\n",
	oldText: "n > limit", newText: "n >= limit",
	instruction: "isFull must return true at capacity. Change only the comparison operator.",
};
const release = {
	file: "package.json", original: '{"name":"fixture","version":"1.4.2","dependencies":{"other":"1.4.2"}}\n',
	oldText: '"version":"1.4.2"', newText: '"version":"1.4.3"',
	instruction: "Bump only the package's own version by one patch. Keep dependency versions unchanged.",
};

function tools(count: number): ToolDefinition[] {
	const entries = Array.from({ length: count }, (_, i): ToolDefinition => ({
		name: `mcp__tracker__issue_${i}`, label: `Tracker ${i}`, readOnly: true,
		description: `Fetch an issue from engineering tracker ${i}, including the acceptance criteria and affected source files.`,
		parameters: Type.Object({ id: Type.Integer({ description: "Issue number in this tracker" }) }),
		async execute(_call, input) {
			if (i !== 0 || (input as { id: number }).id !== 27) throw new Error("Issue not found");
			return { content: [{ type: "text", text: release.instruction }], details: {} };
		},
	}));
	return [...entries, createToolSearchTool(() => entries, () => "fixture")];
}

// Only the provider is scripted. Search, schema projection, tool execution and file verification stay real.
function scriptedTask(issue: boolean): ApiStreamSimpleFunction {
	const { file, oldText, newText } = issue ? release : boundary;
	let sequence = 0;
	return (model, context) => {
		const stream = new AssistantMessageEventStream();
		const done = (name: string) => context.messages.some((m) => m.role === "toolResult" && m.toolName === name && !m.isError);
		const call = (name: string, args: ToolCall["arguments"]): ToolCall =>
			({ type: "toolCall", name, id: `call_${++sequence}`, arguments: args });
		function next() {
			if (issue && !done(tracker)) {
				if (!context.tools?.some((tool) => tool.name === tracker)) return call("ToolSearch", { query: `select:${tracker}` });
				return call(tracker, { id: 27 });
			}
			if (!done("read")) return call("read", { path: file });
			if (!done("edit")) return call("edit", { path: file, oldText, newText });
		}
		const action = next();
		const reason = action ? "toolUse" : "stop";
		const counters = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
		queueMicrotask(() => stream.push({ type: "done", reason, message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id,
			content: [action ?? { type: "text", text: "Fixed." }], stopReason: reason, timestamp: Date.now(),
			usage: { ...counters, totalTokens: 0, cost: { ...counters, total: 0 } },
		} }));
		return stream;
	};
}

export interface Target {
	model: Model<Api>;
	registry?: ModelRegistry;
}

export async function runFixture({ model, registry }: Target, toolLoading: ToolLoading, extras: number, issue: boolean) {
	const { file, original, oldText, newText, instruction } = issue ? release : boundary;
	const expected = original.replace(oldText, newText);
	const offline = model.api === scriptedApi;
	const provider = offline ? undefined : await ensureApiProvider(model.api);
	if (!offline && !provider) throw new Error(`Provider unavailable for ${model.api}`);
	const stream = provider?.streamSimple ?? scriptedTask(issue);
	const requests: { tools: number; schemaBytes: number; promptBytes: number }[] = [];
	const measure: ApiStreamSimpleFunction = (m, context: Context, options) => {
		const schemas = context.tools?.map(({ name, description, parameters }) => ({ name, description, parameters })) ?? [];
		requests.push({
			tools: schemas.length, schemaBytes: Buffer.byteLength(JSON.stringify(schemas)),
			promptBytes: Buffer.byteLength(JSON.stringify([context.systemPrompt, context.messages])),
		});
		return stream(m, context, options);
	};
	const dir = mkdtempSync(join(tmpdir(), "catui-eval-"));
	try {
		const cwd = join(dir, "project");
		const agentDir = join(dir, "agent");
		mkdirSync(cwd);
		mkdirSync(agentDir);
		writeFileSync(join(cwd, file), original);
		const agentCtx = { id: "eval", path: agentDir };
		const settingsManager = SettingsManager.inMemory({ compaction: { enabled: false }, retry: { enabled: false } });
		const resourceLoader = new DefaultResourceLoader({
			cwd, agentDir, settingsManager, restricted: true, agentsFilesOverride: () => ({ agentsFiles: [] }),
			systemPrompt: "Solve the requested code edit with the available tools. Keep the final reply brief.",
		});
		await resourceLoader.reload();
		const authStorage = registry?.authStorage ?? AuthStorage.inMemory();
		if (!registry) authStorage.setRuntimeApiKey(model.provider, NO_AUTH_API_KEY);
		const customTools = tools(extras);
		const { session } = await createAgentSession({
			cwd, agentDir, agentCtx, model, authStorage, modelRegistry: registry, settingsManager, resourceLoader,
			sessionManager: SessionManager.inMemory(cwd, agentCtx), silent: true, enableMCP: false, toolLoading,
			tools: [allTools.read, allTools.edit], customTools, allowedTools: ["read", "edit", ...customTools.map((t) => t.name)],
			maxTurnsPerPrompt: 7, maxToolCallsPerPrompt: 8, maxModelErrorRecoveryAttempts: 0,
			toolPolicies: [{ id: "eval", mayPause: false, beforeTool({ toolName, input }) {
				if (["read", "edit"].includes(toolName) && (input as { path?: string }).path !== file) {
					return { decision: "deny", reason: `Only ${file} is available` };
				}
				return { decision: "allow" };
			} }],
		});
		registerApiProvider({ api: model.api, stream: provider?.stream ?? measure, streamSimple: measure }, "catui-eval");
		const start = performance.now();
		let firstToolMs: number | null = null;
		session.subscribe((event) => {
			if (event.type === "tool_execution_start") firstToolMs ??= Math.round(performance.now() - start);
		});
		const timeout = setTimeout(() => { void session.abort(); }, 120_000);
		try {
			const task = issue ? `First retrieve issue 27 with ${tracker}, then implement it.` : instruction;
			await session.prompt(`${task} Read ${file} before editing it. Preserve all other text.`);
			const messages = session.agent.state.messages;
			const results = messages.filter((m) => m.role === "toolResult");
			const replies = messages.filter((m) => m.role === "assistant");
			const actions = results.map((m) => m.toolName);
			const first = actions.find((name) => name !== "ToolSearch");
			const success = results.filter((r) => !r.isError).map((r) => r.toolName);
			const verified = readFileSync(join(cwd, file), "utf8") === expected &&
				success.includes("read") && success.indexOf("edit") > success.indexOf("read") &&
				(!issue || (success.includes(tracker) && success.indexOf(tracker) < success.indexOf("read")));
			const completed = replies.at(-1)?.stopReason === "stop" && requests.length > 0;
			return {
				passed: verified && completed, verified, completed, firstToolCorrect: first === (issue ? tracker : "read"),
				actions, toolErrors: results.length - success.length, requests, firstToolMs,
				extraRounds: Math.max(0, requests.length - (issue ? 4 : 3)), elapsedMs: Math.round(performance.now() - start),
				usage: offline ? null : {
					input: replies.reduce((n, m) => n + m.usage.input, 0), output: replies.reduce((n, m) => n + m.usage.output, 0),
					cacheRead: replies.reduce((n, m) => n + m.usage.cacheRead, 0), cacheWrite: replies.reduce((n, m) => n + m.usage.cacheWrite, 0),
				},
				stopReason: replies.at(-1)?.stopReason,
			};
		} finally {
			clearTimeout(timeout);
			session.dispose();
		}
	} finally {
		unregisterApiProviders("catui-eval");
		if (provider) registerApiProvider(provider);
		rmSync(dir, { recursive: true, force: true });
	}
}
