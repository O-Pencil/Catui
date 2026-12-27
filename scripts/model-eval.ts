/**
 * [WHO]: Offline and opt-in live CLI model evaluations with independent model and tool-loading axes
 * [FROM]: Node CLI/filesystem utilities, model discovery, model registry, benchmarks/model-fixture
 * [TO]: npm run eval:models
 * [HERE]: scripts/model-eval.ts - evaluation entry point
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { parseArgs } from "node:util";
import { ModelRegistry } from "../core/model-registry.js";
import { inspectOpenAIModels, normalizeOpenAIBaseUrl } from "../core/model/discovery.js";
import { AuthStorage } from "../core/platform/config/auth-storage.js";
import { runFixture, scriptedApi, type Target } from "./benchmarks/model-fixture.js";

function csv(value: string) {
	const items = [...new Set(value.split(",").map((s) => s.trim()))];
	if (items.includes("")) throw new Error("Empty list entry");
	return items;
}

function target(id: string, contextWindow: number, local?: string, maxTokens = 1024): Target {
	return { model: {
		id, name: id, api: local ? "openai-completions" : scriptedApi,
		provider: local ? "eval-local" : "scripted", baseUrl: local ?? "https://benchmark.invalid/v1",
		input: ["text"], reasoning: false, contextWindow, maxTokens: Math.min(maxTokens, 1024),
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 },
	} };
}

async function getTargets(models?: string, local?: string): Promise<Target[]> {
	if (local) {
		const url = normalizeOpenAIBaseUrl(local);
		if (!["localhost", "127.0.0.1", "[::1]"].includes(new URL(url).hostname)) {
			throw new Error("--local-url requires a loopback host");
		}
		const discovered = await inspectOpenAIModels(url, undefined, { declaredOnly: true });
		if (!discovered.models.length) throw new Error(discovered.error ?? "Local server reports no models");
		return (models ? csv(models) : discovered.models.map((m) => m.id)).map((id) => {
			const model = discovered.models.find((m) => m.id === id);
			if (!model) throw new Error(`Local model unavailable: ${id}`);
			return target(id, model.contextWindow ?? 8192, url, model.maxTokens);
		});
	}
	if (!models) return [target("scripted-8k", 8192), target("scripted-32k", 32768)];
	const registry = new ModelRegistry(AuthStorage.create());
	const targets: Target[] = [];
	for (const name of csv(models)) {
		const slash = name.indexOf("/");
		const model = slash < 1 ? undefined : registry.find(name.slice(0, slash), name.slice(slash + 1));
		if (!model || !(await registry.getApiKey(model))) throw new Error(`Model unavailable or missing credentials: ${name}`);
		targets.push({ model, registry });
	}
	return targets;
}

export async function evaluate(args: string[]) {
	const { values } = parseArgs({ args, options: {
		models: { type: "string" }, "local-url": { type: "string" }, live: { type: "boolean" }, check: { type: "boolean" },
		tools: { type: "string", default: "0,20,100" }, loading: { type: "string", default: "eager,auto,deferred" },
		output: { type: "string" },
	} });
	const local = values["local-url"];
	if (values.live && values.check) throw new Error("Choose either --check or --live");
	if (values.live && !values.models) throw new Error("--live requires an explicit --models list");
	if (values.check && !local && !values.models) throw new Error("--check requires --models or --local-url");
	if ((values.models || local) && !values.live && !values.check) throw new Error("Specify --check or --live for model access");
	const counts = csv(values.tools).map(Number);
	if (counts.some((n) => !Number.isSafeInteger(n) || n < 0 || n > 1000)) throw new Error("Tool counts must be integers from 0 to 1000");
	const modes = csv(values.loading).map((s) => {
		if (s !== "eager" && s !== "auto" && s !== "deferred") throw new Error(`Unknown tool loading mode: ${s}`);
		return s;
	});
	const targets = await getTargets(values.models, local);
	const models = targets.map(({ model: m }) => ({ provider: m.provider, id: m.id, contextWindow: m.contextWindow }));
	const results: (Record<string, unknown> & { passed: boolean })[] = [];
	if (!values.check) {
		for (const t of targets) for (const extras of counts) for (const loading of modes) {
			for (const issue of extras ? [false, true] : [false]) {
				const row = { model: `${t.model.provider}/${t.model.id}`, extras, loading, task: issue ? "tracker" : "edit" };
				try {
					results.push({ ...row, ...await runFixture(t, loading, extras, issue) });
				} catch (error) {
					// Provider errors may contain credentials or prompt content.
					results.push({ ...row, passed: false, error: error instanceof Error ? error.name : "Error" });
				}
			}
		}
	}
	const report = {
		mode: values.check ? "check" : values.live ? "live" : "scripted",
		models, total: results.length, failed: results.filter((r) => !r.passed).length, results,
	};
	if (values.output) {
		mkdirSync(dirname(values.output), { recursive: true });
		writeFileSync(values.output, JSON.stringify(report, null, 2) + "\n");
	}
	return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
	evaluate(process.argv.slice(2)).then((report) => {
		console.log(JSON.stringify(report, null, 2));
		if (report.failed) process.exitCode = 1;
	}).catch((error: unknown) => {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	});
}
