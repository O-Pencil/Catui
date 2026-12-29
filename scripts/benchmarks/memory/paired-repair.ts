/**
 * [WHO]: Paired one-function repair trials, offline blind packets and at most four live requests
 * [FROM]: Frozen event-memory patch, current NanoMem, historical verifiers and the Anthropic SDK
 * [TO]: Developers running node --import tsx scripts/benchmarks/memory/paired-repair.ts [--live]
 * [HERE]: scripts/benchmarks/memory/paired-repair.ts - no retries, model tools or saved completions
 */
import assert from "node:assert/strict";
import { createHash, randomInt } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";
import ts from "typescript";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";
import { setTurnContext } from "../../../packages/mem-core/src/turn-context.js";
import { loadMemory } from "./load-memory.js";
import { cases, history, source, verify, type Task } from "./memory-cases.js";

const plans = [
	{ revision: "9645ef6", name: "validateAndBuild", order: ["A", "B"] },
	{ revision: "2394e25", name: "getLastTag", order: ["B", "A"] },
] as const;
const maxTokens = 768;
const totals = { requests: 0, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, http: [] as number[] };
let stage = "arguments";

function functions(task: Task, text: string) {
	return ts.createSourceFile(task.file, text, ts.ScriptTarget.ES2022, true).statements;
}

function fixture(dir: string, plan: typeof plans[number]) {
	const task = cases.find(item => item.revision === plan.revision)!;
	const before = source(task);
	const fixed = source(task, true);
	const oldChecks = verify(task, before, dir);
	const goodChecks = verify(task, fixed, dir);
	assert.ok(goodChecks.length && goodChecks.every(Boolean));
	assert.ok(oldChecks.length === goodChecks.length && !oldChecks.every(Boolean));
	const find = (text: string) => functions(task, text).find(
		node => ts.isFunctionDeclaration(node) && node.name?.text === plan.name,
	)!;
	const old = find(before);
	const context = plan.name === "validateAndBuild"
		? before.slice(before.indexOf("export const BUILTIN_NAMESPACE"), before.indexOf("export function parseToolName"))
		: before.slice(before.indexOf("function getCurrentVersion"), old.getStart());
	// The task arrives before the harness supplies source. Hide the original symbol and path at recall time.
	const prompt = task.task.replace(" in parseToolName", "").replace("getLastTag", "the changelog");
	const user = [prompt, "Read-only context", context.trim(), "Replace this function", old.getText()].join("\n\n");
	function grade(answer: string) {
		const text = answer.trim().replace(/^```(?:typescript|javascript|ts|js)?\s*\n([\s\S]*?)\n```$/i, "$1");
		const declarations = functions(task, text);
		const node = declarations[0];
		if (declarations.length !== 1 || !ts.isFunctionDeclaration(node) || node.name?.text !== plan.name || !node.body) return [];
		const edited = before.slice(0, old.getStart()) + text + before.slice(old.getEnd());
		return verify(task, edited, dir);
	}
	// Exercise the same splice and sandbox used for model output before spending any tokens.
	assert.deepEqual(grade(find(fixed).getText()), goodChecks);
	assert.deepEqual(grade(old.getText()), oldChecks);
	return { task, prompt, user, grade, oldChecks, goodChecks };
}

async function prepare(factory: ExtensionFactory, dir: string, variant: "A" | "B", test: ReturnType<typeof fixture>) {
	const base = join(dir, variant, test.task.revision);
	const cwd = join(base, "example", "Catui");
	const memoryDir = join(base, "memory");
	mkdirSync(cwd, { recursive: true });
	mkdirSync(join(memoryDir, "v2"), { recursive: true });
	writeFileSync(join(memoryDir, "v2", "semantic.json"), JSON.stringify(history));
	process.env.NANOMEM_MEMORY_DIR = memoryDir;
	setTurnContext("memoryRecallSnapshot", undefined);
	const hooks = new Map<string, Function>();
	await factory({
		cwd, on: (name: string, handler: Function) => hooks.set(name, handler),
		registerCommand() {}, registerTool() {},
	} as never);
	const start = performance.now();
	const result = await hooks.get("before_agent_start")!({ type: "before_agent_start", prompt: test.prompt }, { cwd });
	const recallMs = Math.round((performance.now() - start) * 100) / 100;
	const memory: string = result?.appendSystemPrompt ?? "";
	assert.ok(!memory.includes(dir));
	const lessons = [...memory.matchAll(/\[ID: ([^\]]+)\]/g)].map(hit => hit[1]);
	assert.ok(lessons.every(id => history.some(item => item.id === id)));
	const system = ["Return just the complete replacement function in the original language. No markdown, prose or tools.", memory]
		.filter(Boolean).join("\n\n");
	const payload = { system, messages: [{ role: "user" as const, content: test.user }] };
	const promptBytes = Buffer.byteLength(JSON.stringify(payload));
	assert.ok(promptBytes <= 6000);
	return {
		payload, test, metrics: {
			variant, task: test.task.revision, recallMs, promptBytes, memoryBytes: Buffer.byteLength(memory),
			lessons, target: memory.includes(test.task.summary),
			before: test.oldChecks.filter(Boolean).length, expected: test.goodChecks.length,
		},
	};
}

async function credentials() {
	let { CATUI_BENCH_ANTHROPIC_API_KEY: key, CATUI_BENCH_ANTHROPIC_BASE_URL: url,
		CATUI_BENCH_ANTHROPIC_MODEL: model } = process.env;
	if ([key, url, model].every(value => value === undefined)) {
		const { getModelsPath } = await import("../../../config.js");
		const { ModelRegistry } = await import("../../../core/model-registry.js");
		const { AuthStorage } = await import("../../../core/platform/config/auth-storage.js");
		const provider = "custom-anthropic";
		const auth = AuthStorage.create();
		assert.notEqual(auth.get(provider)?.type, "oauth");
		const providers = JSON.parse(readFileSync(getModelsPath(), "utf8")).providers;
		const registry = new ModelRegistry(auth, getModelsPath(), { allowOptionalApiKeyForProvider: Object.keys(providers) });
		const selected = registry.find(provider, "MiniMax-M4");
		assert.ok(!registry.getError() && selected?.api === "anthropic-messages");
		key = await registry.getApiKey(selected);
		url = selected.baseUrl;
		model = selected.id;
	}
	assert.ok(key && url && model && key.trim() && url.trim() && model.trim());
	const endpoint = new URL(url);
	assert.ok(endpoint.protocol === "https:" && !endpoint.username && !endpoint.password && !endpoint.search && !endpoint.hash);
	endpoint.pathname = endpoint.pathname.replace(/\/+$/, "").replace(/\/v1(?:\/messages)?$/, "") + "/v1/messages";
	return { endpoint, key, model };
}

type Trial = Awaited<ReturnType<typeof prepare>>;
type Provider = Awaited<ReturnType<typeof credentials>>;

// Keep the assignment and hidden verifier outside the workers' input directories.
function blind(dir: string, trials: Trial[], grade: boolean) {
	const unique = trials.filter(t => trials.filter(u => JSON.stringify(u.payload) === JSON.stringify(t.payload)).length === 1);
	assert.equal(unique.length, 2);
	const key = join(dir, "order.json");
	if (!grade) {
		mkdirSync(dir, {mode: 0o700});
		writeFileSync(key, JSON.stringify(randomInt(2)), {flag: "wx", mode: 0o600});
	}
	if (JSON.parse(readFileSync(key, "utf8"))) unique.reverse();
	const results = unique.map((trial, i) => {
		const folder = join(dir, String(i + 1));
		const packet = join(folder, "task.txt");
		const text = [trial.payload.system, trial.payload.messages[0].content].join("\n\n");
		if (!grade) {
			mkdirSync(folder, {mode: 0o700});
			writeFileSync(packet, text, {flag: "wx", mode: 0o600});
			return {packet};
		}
		assert.ok(readFileSync(packet, "utf8") === text, "Different task packet");
		const answer = readFileSync(join(folder, "answer.ts"), "utf8");
		const checks = trial.test.grade(answer);
		return { ...trial.metrics, checks, hash: createHash("sha256").update(answer).digest("hex"),
			pass: checks.length === trial.metrics.expected && checks.every(Boolean) };
	});
	console.log(JSON.stringify({grade, results}));
}

async function request(provider: Provider, trial: Trial) {
	assert.ok(totals.requests < 4);
	const start = performance.now();
	const {default: Anthropic} = await import("@anthropic-ai/sdk");
	let sent = false;
	const client = new Anthropic({
		baseURL: provider.endpoint.href.replace(/\/v1\/messages$/, ""), apiKey: provider.key,
		maxRetries: 0, timeout: 90_000,
		fetch: async (url, options) => {
			assert.ok(!sent && String(url) === provider.endpoint.href);
			sent = true;
			totals.requests++;
			const response = await fetch(url, { ...options, redirect: "error" });
			totals.http.push(response.status);
			return response;
		},
	});
	const data = await client.messages.stream({
		model: provider.model, temperature: 0.1, max_tokens: maxTokens,
		system: [{type: "text", text: trial.payload.system}], messages: trial.payload.messages,
	}).finalMessage();
	const providerMs = Math.round(performance.now() - start);
	const usage = { input: data.usage.input_tokens, output: data.usage.output_tokens,
		cacheRead: data.usage.cache_read_input_tokens ?? 0, cacheWrite: data.usage.cache_creation_input_tokens ?? 0 };
	for (const k of Object.keys(usage) as (keyof typeof usage)[]) {
		assert.ok(Number.isSafeInteger(usage[k]) && usage[k] >= 0);
		totals[k] += usage[k];
	}
	const answer = data.content.filter(block => block.type === "text").map(block => block.text).join("\n");
	const complete = data.stop_reason === "end_turn" || data.stop_reason === "stop_sequence";
	const checks = complete ? trial.test.grade(answer) : [];
	const pass = checks.length === trial.metrics.expected && checks.every(Boolean);
	return { usage, providerMs, complete, checks, pass };
}

async function run() {
	const { values } = parseArgs({ options: { live: { type: "boolean", default: false }, "distinct-only": {type: "boolean"},
		"blind-dir": {type: "string"}, "grade-dir": {type: "string"} } });
	assert.ok([values.live, values["blind-dir"], values["grade-dir"]].filter(Boolean).length <= 1);
	stage = "frozen baseline";
	assert.ok(process.env.CATUI_MEMORY_BASELINE_PATCH);
	const dir = mkdtempSync(join(tmpdir(), "catui-paired-repair-"));
	try {
		Object.assign(process.env, {
			CATUI_MEMORY_MODE: "read-only", CATUI_MEMORY_SCOPE: "agent", NANOMEM_LOCALE: "en",
			NANOMEM_TRANSFER: "0", NANOMEM_EXPERIMENT: "0",
			NANOMEM_TOKEN_BUDGET: "2000", NANOMEM_EMBEDDINGS_ENABLED: "false", NANOMEM_AUTO_DREAM_ENABLED: "false",
		});
		delete process.env.NANOSOUL_MEMORY_STYLE;
		const factories = { A: await loadMemory(dir, "A"), B: await loadMemory(dir, "B") };
		const trials: Trial[] = [];
		for (const plan of plans) {
			stage = "preflight " + plan.revision;
			const test = fixture(dir, plan);
			for (const arm of plan.order) trials.push(await prepare(factories[arm], dir, arm, test));
		}
		const packets = values["blind-dir"] ?? values["grade-dir"];
		if (packets) return blind(packets, trials, !!values["grade-dir"]);
		stage = "configuration";
		const provider = values.live ? await credentials() : undefined;
		const results: Record<string, unknown>[] = [];
		const seen = new Map<string, Awaited<ReturnType<typeof request>> | undefined>();
		for (const trial of trials) {
			const key = JSON.stringify(trial.payload);
			if (values["distinct-only"] && trials.filter(t => JSON.stringify(t.payload) === key).length > 1) {
				results.push({ ...trial.metrics, skipped: "identical inputs" });
				continue;
			}
			const reused = seen.has(key);
			stage = "provider " + trial.metrics.task + " " + trial.metrics.variant;
			// Identical prompts are a single observation. Charge usage only to the first request.
			const outcome = seen.get(key) ?? (provider ? await request(provider, trial) : undefined);
			seen.set(key, outcome);
			results.push({ ...trial.metrics, reused, ...(outcome && { ...outcome,
				usage: reused ? null : outcome.usage, providerMs: reused ? null : outcome.providerMs }) });
		}
		console.log(JSON.stringify({ live: values.live, model: provider?.model, distinctRequests: seen.size, maxTokens, totals, results }));
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

run().catch(() => {
	// Exceptions can contain credentials, provider responses, task snippets or local paths.
	console.error(JSON.stringify({ interrupted: stage, totals }));
	process.exitCode = 2;
});
