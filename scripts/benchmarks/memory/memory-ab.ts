/**
 * [WHO]: Offline recall probes and explicit live single-file regression trials for two NanoMem revisions
 * [FROM]: Local git archive, isolated SDK sessions, configured provider and memory-cases.ts
 * [TO]: Developers running node --import tsx scripts/benchmarks/memory/memory-ab.ts
 * [HERE]: scripts/benchmarks/memory/memory-ab.ts - read-only memory benchmark with bounded edits
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { parseArgs } from "node:util";
import { AssistantMessageEventStream } from "@catui/ai/events";
import { ensureApiProvider, registerApiProvider, unregisterApiProviders, type ApiStreamSimpleFunction } from "@catui/ai/registry";
import type { Model, Api } from "@catui/ai/types";
import { getModelsPath } from "../../../config.js";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";
import { ModelRegistry } from "../../../core/model-registry.js";
import { AuthStorage } from "../../../core/platform/config/auth-storage.js";
import { DefaultResourceLoader } from "../../../core/platform/config/resource-loader.js";
import { SettingsManager } from "../../../core/platform/config/settings-manager.js";
import { createAgentSession } from "../../../core/runtime/sdk.js";
import { SessionManager } from "../../../core/session/session-manager.js";
import { allTools } from "../../../core/tools/index.js";
import { loadMemory } from "./load-memory.js";
import { cases, history, source, verify, type Task } from "./memory-cases.js";

const { values } = parseArgs({ options: {
	variant: {type: "string", default: "A"}, live: {type: "boolean"}, model: {type: "string"}, task: {type: "string"},
	"tool-only": {type: "boolean"},
} });
assert.ok(values.variant === "A" || values.variant === "B");
assert.ok(!values.task || cases.some(t => t.revision === values.task));
assert.equal(!!values.live, !!values.model, "To send live requests supply --live --model provider/id");
assert.ok(!values["tool-only"] || !values.live, "Hidden-path probes are offline only");

// The offline probe performs one read, never edits, and cannot count as a successful repair.
function probe(file: string): ApiStreamSimpleFunction {
	let first = true;
	return model => {
		const read = first;
		first = false;
		const stream = new AssistantMessageEventStream();
		const reason = read ? "toolUse" : "stop";
		const usage = {input: 0, output: 0, cacheRead: 0, cacheWrite: 0};
		queueMicrotask(() => stream.push({type: "done", reason, message: {
			role: "assistant", api: model.api, provider: model.provider, model: model.id, timestamp: Date.now(),
			content: read ? [{type: "toolCall", id: "sample", name: "read", arguments: {path: file}}]
				: [{type: "text", text: "Offline read complete"}],
			stopReason: reason, usage: {...usage, totalTokens: 0, cost: {...usage, total: 0}},
		}}));
		return stream;
	};
}

async function trial(task: Task, dir: string, factory: ExtensionFactory, registry: ModelRegistry, model: Model<Api>) {
	const cwd = join(dir, task.revision, "example", "Catui");
	const agentDir = join(dir, task.revision, "agent");
	const memoryDir = join(agentDir, "memory");
	const path = join(cwd, task.file);
	mkdirSync(dirname(path), {recursive: true});
	mkdirSync(join(memoryDir, "v2"), {recursive: true});
	writeFileSync(path, source(task));
	const expected = verify(task, source(task, true), cwd);
	assert.ok(expected.length && expected.every(Boolean), "Historical fix failed verifier");
	const before = verify(task, source(task), cwd);
	assert.ok(before.length === expected.length && !before.every(Boolean), "Verifier missed original regression");
	Object.assign(process.env, {
		CATUI_MEMORY_MODE: "read-only", CATUI_MEMORY_SCOPE: "agent",
		NANOMEM_TRANSFER: "0", NANOMEM_EXPERIMENT: "0",
		NANOMEM_MEMORY_DIR: memoryDir, NANOMEM_LOCALE: "en", NANOMEM_TOKEN_BUDGET: "2000",
	});
	delete process.env.NANOSOUL_MEMORY_STYLE;
	writeFileSync(join(memoryDir, "v2", "semantic.json"), JSON.stringify(history));
	const agentCtx = {id: "eval", path: agentDir};
	const settingsManager = SettingsManager.inMemory({compaction: {enabled: false}, retry: {enabled: false}});
	const loader = new DefaultResourceLoader({
		cwd, agentDir, settingsManager, noExtensions: true, extensionFactories: [factory],
		noSkills: true, noPromptTemplates: true, noThemes: true, agentsFilesOverride: () => ({agentsFiles: []}),
		systemPrompt: "Make a minimal code fix using read and edit. Keep your response brief.",
	});
	await loader.reload();
	assert.equal(loader.getExtensions().extensions.length, 1);
	const { session } = await createAgentSession({
		cwd, agentDir, agentCtx, model, authStorage: registry.authStorage, modelRegistry: registry,
		settingsManager, resourceLoader: loader, sessionManager: SessionManager.inMemory(cwd, agentCtx),
		silent: true, enableMCP: false, toolLoading: "eager", thinkingLevel: "off",
		tools: [allTools.read, allTools.edit], allowedTools: ["read", "edit"],
		maxTurnsPerPrompt: 5, maxToolCallsPerPrompt: 6, maxModelErrorRecoveryAttempts: 0,
		toolPolicies: [{id: "single-file", mayPause: false, beforeTool({toolName, input}) {
			if (["read", "edit"].includes(toolName) && (input as {path?: string}).path === task.file) return {decision: "allow"};
			return {decision: "deny", reason: "Only the named source file is available"};
		}}],
	});
	await session.bindExtensions({});
	const provider = values.live ? await ensureApiProvider(model.api) : undefined;
	if (values.live && !provider) throw new Error("Unavailable provider");
	const stream = provider?.streamSimple ?? probe(task.file);
	const basePrompt = session.systemPrompt;
	const requests: { target: boolean; lessons: string[]; promptBytes: number; appendedBytes: number }[] = [];
	const measure: ApiStreamSimpleFunction = (m, context, options) => {
		const tools = context.tools?.map(t => t.name).sort();
		assert.deepEqual(tools, ["edit", "read"]);
		const prompt = JSON.stringify([context.systemPrompt, context.messages]);
		const lessons = history.filter(item => prompt.includes(item.summary)).map(item => item.id);
		const appendedBytes = Buffer.byteLength(context.systemPrompt ?? "") - Buffer.byteLength(basePrompt);
		requests.push({target: prompt.includes(task.summary), lessons, promptBytes: Buffer.byteLength(prompt), appendedBytes});
		return stream(m, context, {...options, maxTokens: 1536, temperature: 0});
	};
	registerApiProvider({api: model.api, streamSimple: measure, stream: measure}, "memory-ab");
	const timeout = setTimeout(() => { void session.abort(); }, 120_000);
	try {
		await session.prompt(values["tool-only"] ? "Investigate the reported issue." :
			`${task.task} Read ${task.file} before editing it. Do not change unrelated behavior.`);
		const messages = session.agent.state.messages;
		const tools = messages.filter(m => m.role === "toolResult");
		const actions = tools.filter(m => !m.isError).map(m => m.toolName);
		const replies = messages.filter(m => m.role === "assistant");
		const last = replies.at(-1);
		const status = last?.stopReason;
		const subtype = session.agent.state.lastResult?.errorSubtype;
		const errorCode = last?.errorMessage?.match(/\b[45]\d\d\b|ECONNRESET|ETIMEDOUT|ENOTFOUND/i)?.[0];
		const checks = verify(task, readFileSync(path, "utf8"), cwd);
		const pass = values.live ? status === "stop" && actions[0] === "read" && actions.includes("edit") &&
			checks.length === expected.length && checks.every(Boolean) : null;
		const usage = replies.reduce((s,m) => s + m.usage.totalTokens, 0);
		console.log(JSON.stringify({variant: values.variant, model: values.model ?? "offline", task: task.revision,
			status, subtype, errorCode, requests, actions, usage, checks, pass}));
		assert.ok(requests.length > 0);
		if ((status === "error" || status === "aborted") && (errorCode || !tools.length)) throw new Error("Provider unavailable");
		if (!values.live) assert.deepEqual(actions, ["read"]);
		if (values["tool-only"]) {
			assert.deepEqual(requests.map(request => request.target), [false, values.variant === "B" || !!process.env.CATUI_MEMORY_BASELINE_PATCH]);
			assert.ok(!JSON.stringify(messages).includes(task.summary), "Tool hint leaked into session history");
		}
		return pass;
	} finally {
		clearTimeout(timeout);
		session.dispose();
		unregisterApiProviders("memory-ab");
		if (provider) registerApiProvider(provider);
	}
}

async function run() {
	const auth = values.live ? AuthStorage.create() : AuthStorage.inMemory();
	const providers = values.live ? JSON.parse(readFileSync(getModelsPath(), "utf8")).providers : {};
	const registry = new ModelRegistry(auth, values.live ? getModelsPath() : "", {
		allowOptionalApiKeyForProvider: Object.keys(providers),
	});
	assert.ok(!registry.getError());
	const name = values.model ?? "offline/probe";
	const model = values.live ? registry.find(name.split("/")[0], name.slice(name.indexOf("/") + 1)) : {
		id: "probe", name: "probe", provider: "offline", api: "memory-offline", baseUrl: "https://benchmark.invalid",
		input: ["text" as const], reasoning: false, contextWindow: 262144, maxTokens: 1536,
		cost: {input: 0, output: 0, cacheRead: 0, cacheWrite: 0},
	};
	assert.ok(model);
	if (values.live) assert.ok(await registry.getApiKey(model));
	else auth.setRuntimeApiKey("offline", "probe");
	const dir = mkdtempSync(join(tmpdir(), "catui-memory-ab-"));
	try {
		const factory = await loadMemory(dir, values.variant === "A" ? "A" : "B");
		for (const task of cases.filter(t => !values.task || t.revision === values.task)) {
			if (await trial(task, dir, factory, registry, model) === false) process.exitCode = 1;
		}
	} finally {
		rmSync(dir, {recursive: true, force: true});
	}
}

run().catch(error => {
	// Never log provider responses, credentials, prompts or user paths.
	console.error("Memory trial interrupted", error instanceof Error ? error.name : "Error",
		error instanceof Error ? error.stack?.match(/memory-ab\.ts:\d+:\d+/)?.[0] : "");
	process.exitCode = 2;
});
