/**
 * [WHO]: Provider catalogue, ordered model upgrades, ensureCatuiDefaultConfig() and ensureCatuiCodingPlanAuth()
 * [FROM]: Depends on Node files, paths and readline, config, custom providers, auth and model registry types
 * [TO]: Consumed by main.ts and interactive startup and provider configuration
 * [HERE]: catui-defaults.ts - first-run configuration and upgrades for installed profiles
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { join } from "path";
import { createInterface } from "readline";
import { getAgentDir } from "./config.js";
import { ensureCustomProtocolProvidersInModels } from "./core/model/custom-providers.js";
import type { AuthStorage } from "./core/platform/config/auth-storage.js";
import type { ModelRegistry } from "./core/model-registry.js";

export const CATUI_DEFAULT_PROVIDER = "dashscope-coding";
const CODING_PLAN_BASE_URL = "https://coding.dashscope.aliyuncs.com/v1";

/** Baidu Qianfan Coding Plan provider, OpenAI compatible interface: https://qianfan.baidubce.com/v2/coding/chat/completions */
export const CATUI_QIANFAN_CODING_PROVIDER = "qianfan-coding";
const QIANFAN_CODING_BASE_URL = "https://qianfan.baidubce.com/v2/coding";

/** Volcano Ark Coding Plan provider, OpenAI compatible interface: https://ark.cn-beijing.volces.com/api/coding/v3 */
export const CATUI_ARK_CODING_PROVIDER = "ark-coding";
const ARK_CODING_BASE_URL = "https://ark.cn-beijing.volces.com/api/coding/v3";

/** MiniMax Coding Plan provider, OpenAI compatible interface: https://api.minimaxi.com/v1 */
export const CATUI_MINIMAX_CODING_PROVIDER = "minimax-coding";
const MINIMAX_CODING_BASE_URL = "https://api.minimaxi.com/v1";

/** Zhipu Coding Plan provider, OpenAI compatible interface: https://open.bigmodel.cn/api/paas/v4 */
export const CATUI_ZHIPU_CODING_PROVIDER = "zhipu-coding";
const ZHIPU_CODING_BASE_URL = "https://open.bigmodel.cn/api/paas/v4";

/** Alibaba Cloud Token Plan Team Edition, OpenAI compatible protocol. */
export const CATUI_ALI_TOKEN_PLAN_OPENAI_PROVIDER = "ali-token-plan-openai";
const ALI_TOKEN_PLAN_OPENAI_BASE_URL = "https://token-plan.cn-beijing.maas.aliyuncs.com/compatible-mode/v1";

/** Alibaba Cloud Token Plan Team Edition, Anthropic compatible protocol. */
export const CATUI_ALI_TOKEN_PLAN_ANTHROPIC_PROVIDER = "ali-token-plan-anthropic";
const ALI_TOKEN_PLAN_ANTHROPIC_BASE_URL = "https://token-plan.cn-beijing.maas.aliyuncs.com/apps/anthropic";

/** Custom Anthropic-compatible provider; users may set baseUrl and apiKey for third-party Anthropic-compatible services. */
export const CATUI_ANTHROPIC_CUSTOM_PROVIDER = "anthropic-custom";
const ANTHROPIC_CUSTOM_DEFAULT_BASE_URL = "https://api.anthropic.com";

/** Ollama local model provider, consistent with Catui docs: baseUrl with /v1, apiKey can be any value. */
export const CATUI_OLLAMA_PROVIDER = "ollama";
const OLLAMA_BASE_URL = "http://localhost:11434/v1";

/**
 * What's new message displayed in TUI header at startup (about 50 words). Update on release.
 */
export const CATUI_WHATS_NEW =
	"Lightweight CLI writing agent: read, write, edit, bash. DashScope, Ali Token Plan, Qianfan, Ark Coding Plan, local Ollama. Optional nanomem. Type / for commands, ! for bash. Config in ~/.catui/agents/.";

// Preserve literal IDs, input tuples and limits for consumers of the default catalogue.
function model<
	Id extends string, Name extends string, const Input extends readonly ("text" | "image")[],
	Context extends number, Limit extends number,
>(id: Id, name: Name, input: Input, contextWindow: Context, maxTokens: Limit) {
	return { id, name, input, contextWindow, maxTokens } as const;
}

function tokenPlanModel<
	Id extends string, Name extends string, Reasoning extends boolean,
	const Input extends readonly ("text" | "image")[], Context extends number, Limit extends number,
>(id: Id, name: Name, reasoning: Reasoning, input: Input, contextWindow: Context, maxTokens: Limit) {
	return {
		openai: {
			id, name: `${name} (Ali Token Plan OpenAI)`, reasoning, input,
			compat: { supportsStore: false, supportsDeveloperRole: false, supportsReasoningEffort: false },
			contextWindow, maxTokens,
		},
		anthropic: {
			id, name: `${name} (Ali Token Plan Anthropic)`, reasoning, input: [...input],
			contextWindow, maxTokens,
		},
	} as const;
}

// The two APIs share model attributes but expose different subsets in different orders.
const ali = {
	qwen38Max: tokenPlanModel("qwen3.8-max", "Qwen3.8 Max", true, ["text", "image"], 1_000_000, 131_072),
	qwen38Flash: tokenPlanModel("qwen3.8-flash", "Qwen3.8 Flash", true, ["text", "image"], 1_000_000, 65_536),
	qwen37Plus: tokenPlanModel("qwen3.7-plus", "Qwen3.7 Plus", true, ["text"], 1_000_000, 65_536),
	qwen37Max: tokenPlanModel("qwen3.7-max", "Qwen3.7 Max", true, ["text"], 1_000_000, 65_536),
	qwen36Plus: tokenPlanModel("qwen3.6-plus", "Qwen3.6 Plus", true, ["text"], 262_144, 65_536),
	qwen36Flash: tokenPlanModel("qwen3.6-flash", "Qwen3.6 Flash", true, ["text"], 262_144, 65_536),
	deepseekV4Pro: tokenPlanModel("deepseek-v4-pro", "DeepSeek V4 Pro", true, ["text"], 262_144, 65_536),
	deepseekV4Flash: tokenPlanModel("deepseek-v4-flash", "DeepSeek V4 Flash", true, ["text"], 262_144, 65_536),
	deepseekV32: tokenPlanModel("deepseek-v3.2", "DeepSeek V3.2", false, ["text"], 262_144, 65_536),
	kimiK26: tokenPlanModel("kimi-k2.6", "Kimi K2.6", true, ["text"], 262_144, 65_536),
	kimiK25: tokenPlanModel("kimi-k2.5", "Kimi K2.5", true, ["text"], 262_144, 65_536),
	glm51: tokenPlanModel("glm-5.1", "GLM-5.1", false, ["text"], 202_752, 16_384),
	glm5: tokenPlanModel("glm-5", "GLM-5", true, ["text"], 202_752, 16_384),
	minimaxM25: tokenPlanModel("MiniMax-M2.5", "MiniMax M2.5", true, ["text"], 204_800, 65_536),
	qwenImage2: tokenPlanModel("qwen-image-2.0", "Qwen Image 2.0", false, ["text"], 32_768, 4_096),
	qwenImage2Pro: tokenPlanModel("qwen-image-2.0-pro", "Qwen Image 2.0 Pro", false, ["text"], 32_768, 4_096),
	wan27Image: tokenPlanModel("wan2.7-image", "Wan2.7 Image", false, ["text"], 32_768, 4_096),
	wan27ImagePro: tokenPlanModel("wan2.7-image-pro", "Wan2.7 Image Pro", false, ["text"], 32_768, 4_096),
	qwenImage3Pro: tokenPlanModel("qwen-image-3.0-pro", "Qwen Image 3.0 Pro", false, ["text"], 32_768, 4_096),
	qwenAudio3AsrFlash: tokenPlanModel("qwen-audio-3.0-asr-flash", "Qwen Audio 3.0 ASR Flash", false, ["text"], 32_768, 8_192),
	qwenAudio3RealtimePlus: tokenPlanModel("qwen-audio-3.0-realtime-plus", "Qwen Audio 3.0 Realtime Plus", false, ["text"], 32_768, 8_192),
	qwenAudio3TtsPlus: tokenPlanModel("qwen-audio-3.0-tts-plus", "Qwen Audio 3.0 TTS Plus", false, ["text"], 32_768, 8_192),
	happyHorseI2V: tokenPlanModel("happyhorse-1.1-i2v", "HappyHorse 1.1 I2V", false, ["text", "image"], 32_768, 4_096),
	happyHorseT2V: tokenPlanModel("happyhorse-1.1-t2v", "HappyHorse 1.1 T2V", false, ["text"], 32_768, 4_096),
	happyHorseR2V: tokenPlanModel("happyhorse-1.1-r2v", "HappyHorse 1.1 R2V", false, ["text", "image"], 32_768, 4_096),
	deepseekV4Pro0813: tokenPlanModel("deepseek-v4-pro-0813", "DeepSeek V4 Pro 0813", true, ["text"], 262_144, 65_536),
	deepseekV4Flash0731: tokenPlanModel("deepseek-v4-flash-0731", "DeepSeek V4 Flash 0731", true, ["text"], 262_144, 65_536),
	glm52: tokenPlanModel("glm-5.2", "GLM-5.2", true, ["text"], 202_752, 16_384),
};

/** Full first-run catalogue. Only Ollama uses a placeholder credential in models.json. */
export const CATUI_DEFAULT_MODELS_JSON = {
	providers: {
		[CATUI_DEFAULT_PROVIDER]: {
			baseUrl: CODING_PLAN_BASE_URL,
			api: "openai-completions",
			models: [
				model("qwen3.5-plus", "Qwen3.5 Plus", ["text", "image"], 1_000_000, 65_536),
				model("qwen3.6-plus", "Qwen3.6 Plus", ["text", "image"], 1_000_000, 65_536),
				model("qwen3.7-plus", "Qwen3.7 Plus", ["text", "image"], 1_000_000, 65_536),
				model("qwen3.8-flash", "Qwen3.8 Flash", ["text", "image"], 1_000_000, 65_536),
				model("qwen3.8-max", "Qwen3.8 Max", ["text", "image"], 1_000_000, 131_072),
				model("qwen3-max-2026-01-23", "Qwen3 Max", ["text"], 262_144, 65_536),
				model("qwen3-coder-next", "Qwen3 Coder Next", ["text"], 262_144, 65_536),
				model("qwen3-coder-plus", "Qwen3 Coder Plus", ["text"], 1_000_000, 65_536),
				model("MiniMax-M2.5", "MiniMax-M2.5", ["text"], 1_000_000, 65_536),
				model("glm-5.2", "GLM-5.2", ["text"], 202_752, 16_384),
				model("glm-5", "GLM-5", ["text"], 202_752, 16_384),
				model("glm-4.7", "GLM-4.7", ["text"], 169_984, 65_536),
				model("kimi-k2.5", "Kimi K2.5", ["text", "image"], 262_144, 32_768),
			],
		},
		[CATUI_ALI_TOKEN_PLAN_OPENAI_PROVIDER]: {
			baseUrl: ALI_TOKEN_PLAN_OPENAI_BASE_URL,
			api: "openai-completions",
			models: [
				ali.qwen38Max.openai,
				ali.qwen38Flash.openai,
				ali.qwen37Plus.openai,
				ali.qwen37Max.openai,
				ali.qwen36Plus.openai,
				ali.qwen36Flash.openai,
				ali.deepseekV4Pro.openai,
				ali.deepseekV4Flash.openai,
				ali.deepseekV32.openai,
				ali.kimiK26.openai,
				ali.kimiK25.openai,
				ali.glm51.openai,
				ali.glm5.openai,
				ali.minimaxM25.openai,
				ali.qwenImage2.openai,
				ali.qwenImage2Pro.openai,
				ali.wan27Image.openai,
				ali.wan27ImagePro.openai,
				ali.qwenImage3Pro.openai,
				ali.qwenAudio3AsrFlash.openai,
				ali.qwenAudio3RealtimePlus.openai,
				ali.qwenAudio3TtsPlus.openai,
				ali.happyHorseI2V.openai,
				ali.happyHorseT2V.openai,
				ali.happyHorseR2V.openai,
				ali.deepseekV4Pro0813.openai,
				ali.deepseekV4Flash0731.openai,
			],
		},
		[CATUI_ALI_TOKEN_PLAN_ANTHROPIC_PROVIDER]: {
			baseUrl: ALI_TOKEN_PLAN_ANTHROPIC_BASE_URL,
			api: "anthropic-messages",
			models: [
				ali.qwen38Max.anthropic,
				ali.qwen38Flash.anthropic,
				ali.qwen37Plus.anthropic,
				ali.qwen37Max.anthropic,
				ali.qwen36Plus.anthropic,
				ali.qwen36Flash.anthropic,
				ali.deepseekV4Pro0813.anthropic,
				ali.deepseekV4Flash0731.anthropic,
				ali.deepseekV4Pro.anthropic,
				ali.kimiK26.anthropic,
				ali.kimiK25.anthropic,
				ali.glm51.anthropic,
				ali.glm5.anthropic,
				ali.glm52.anthropic,
				ali.minimaxM25.anthropic,
			],
		},
		[CATUI_MINIMAX_CODING_PROVIDER]: {
			baseUrl: MINIMAX_CODING_BASE_URL,
			api: "openai-completions",
			models: [
				model("MiniMax-M3", "MiniMax M3", ["text"], 1_000_000, 65_536),
				model("MiniMax-M2.7", "MiniMax M2.7", ["text"], 204_800, 65_536),
				model("MiniMax-M2.5", "MiniMax M2.5", ["text"], 204_800, 65_536),
				model("MiniMax-M2.1", "MiniMax M2.1", ["text"], 204_800, 65_536),
				model("MiniMax-M2", "MiniMax M2", ["text"], 204_800, 65_536),
			],
		},
		[CATUI_ZHIPU_CODING_PROVIDER]: {
			baseUrl: ZHIPU_CODING_BASE_URL,
			api: "openai-completions",
			models: [
				model("glm-5.2", "GLM-5.2", ["text"], 202_752, 16_384),
				model("glm-5", "GLM-5", ["text"], 202_752, 16_384),
				model("glm-4.7", "GLM-4.7", ["text"], 202_752, 16_384),
			],
		},
		[CATUI_QIANFAN_CODING_PROVIDER]: {
			baseUrl: QIANFAN_CODING_BASE_URL,
			api: "openai-completions",
			models: [
				model("kimi-k2.5", "Kimi K2.5 (Qianfan)", ["text", "image"], 262_144, 32_768),
				model("deepseek-v3.2", "DeepSeek V3.2 (Qianfan)", ["text"], 262_144, 65_536),
				model("glm-5", "GLM-5 (Qianfan)", ["text"], 202_752, 16_384),
				model("MiniMax-M2.5", "MiniMax-M2.5 (Qianfan)", ["text"], 1_000_000, 65_536),
				model("glm-4.7", "GLM-4.7 (Qianfan)", ["text"], 202_752, 16_384),
				model("MiniMax-M2.1", "MiniMax-M2.1 (Qianfan)", ["text"], 1_000_000, 65_536),
			],
		},
		[CATUI_ARK_CODING_PROVIDER]: {
			baseUrl: ARK_CODING_BASE_URL,
			api: "openai-completions",
			models: [
				model("doubao-seed-2.0-code", "Doubao Seed 2.0 Code (Ark)", ["text"], 262_144, 65_536),
				model("doubao-seed-2.0-pro", "Doubao Seed 2.0 Pro (Ark)", ["text"], 262_144, 65_536),
				model("doubao-seed-2.0-lite", "Doubao Seed 2.0 Lite (Ark)", ["text"], 262_144, 32_768),
				model("doubao-seed-code", "Doubao Seed Code (Ark)", ["text"], 262_144, 65_536),
				model("minimax-m2.5", "MiniMax M2.5 (Ark)", ["text"], 1_000_000, 65_536),
				model("glm-4.7", "GLM-4.7 (Ark)", ["text"], 202_752, 16_384),
				model("deepseek-v3.2", "DeepSeek V3.2 (Ark)", ["text"], 262_144, 65_536),
				model("kimi-k2.5", "Kimi K2.5 (Ark)", ["text", "image"], 262_144, 32_768),
			],
		},
		[CATUI_ANTHROPIC_CUSTOM_PROVIDER]: {
			baseUrl: ANTHROPIC_CUSTOM_DEFAULT_BASE_URL,
			api: "anthropic-messages",
			models: [
				model("claude-sonnet-4-20250514", "Claude Sonnet 4", ["text", "image"], 200_000, 16_384),
				model("claude-opus-4-20250514", "Claude Opus 4", ["text", "image"], 200_000, 32_000),
				model("claude-3-5-sonnet-20241022", "Claude 3.5 Sonnet", ["text", "image"], 200_000, 8_192),
				model("claude-3-5-haiku-20241022", "Claude 3.5 Haiku", ["text", "image"], 200_000, 8_192),
			],
		},
		[CATUI_OLLAMA_PROVIDER]: {
			baseUrl: OLLAMA_BASE_URL,
			api: "openai-completions",
			apiKey: "ollama",
			models: [
				model("llama3.2:3b", "Llama 3.2 3B", ["text"], 128_000, 4_096),
				model("qwen2.5-coder:7b", "Qwen2.5 Coder 7B", ["text"], 32_768, 8_192),
			],
		},
	},
} as const;

type ModelEntry = Record<string, unknown>;
type ProviderEntry = { baseUrl?: string; api?: string; apiKey?: string; models?: ModelEntry[] };
const standardPolicy = { fields: ["contextWindow", "maxTokens", "input", "name"] } as const;
const tokenPlanPolicy = {
	fields: ["name", "reasoning", "contextWindow", "maxTokens", "compat", "input"],
	repairEndpoint: true,
} as const;

function upgradeRule(
	provider: keyof typeof CATUI_DEFAULT_MODELS_JSON.providers,
	policy: { fields: readonly (typeof tokenPlanPolicy.fields)[number][]; repairEndpoint?: boolean } = standardPolicy,
) {
	const models: (ModelEntry & { id: string })[] = [...CATUI_DEFAULT_MODELS_JSON.providers[provider].models];
	return { provider, models, ...policy };
}

// Preserve the historical write order. Zhipu and the Anthropic template are first-run only.
const upgrades = [
	upgradeRule(CATUI_DEFAULT_PROVIDER),
	upgradeRule(CATUI_ALI_TOKEN_PLAN_OPENAI_PROVIDER, tokenPlanPolicy),
	upgradeRule(CATUI_ALI_TOKEN_PLAN_ANTHROPIC_PROVIDER, tokenPlanPolicy),
	upgradeRule(CATUI_QIANFAN_CODING_PROVIDER),
	upgradeRule(CATUI_ARK_CODING_PROVIDER),
	upgradeRule(CATUI_MINIMAX_CODING_PROVIDER),
	upgradeRule(CATUI_OLLAMA_PROVIDER, { fields: ["contextWindow", "maxTokens", "name"] }),
];

function updateModels(existing: ProviderEntry, rule: (typeof upgrades)[number]): boolean {
	let changed = false;
	if (rule.repairEndpoint) {
		for (const key of ["baseUrl", "api"] as const) {
			if (typeof existing[key] !== "string" || !existing[key].trim()) {
				existing[key] = CATUI_DEFAULT_MODELS_JSON.providers[rule.provider][key];
				changed = true;
			}
		}
	}

	const models = Array.isArray(existing.models) ? [...existing.models] : [];
	const byId = new Map<string, ModelEntry>();
	for (const entry of models) {
		if (typeof entry?.id === "string") byId.set(entry.id, entry);
	}
	for (const template of rule.models) {
		const current = byId.get(template.id);
		if (!current) {
			const added = { ...template };
			models.push(added);
			byId.set(template.id, added);
			changed = true;
			continue;
		}
		for (const field of rule.fields) {
			const value = template[field];
			const same = field === "input" || field === "compat"
				? JSON.stringify(current[field]) === JSON.stringify(value)
				: current[field] === value;
			if (!same) {
				current[field] = value;
				changed = true;
			}
		}
	}
	if (changed) existing.models = models;
	return changed;
}

function mergeCatuiModelsIfNeeded(modelsPath: string): void {
	let data: { providers?: Record<string, ProviderEntry> };
	try {
		data = JSON.parse(readFileSync(modelsPath, "utf-8"));
	} catch {
		return;
	}
	if (!data.providers) data.providers = {};

	for (const rule of upgrades) {
		const { provider, models } = rule;
		const existing = data.providers[provider];
		if (!existing) {
			data.providers[provider] = {
				...CATUI_DEFAULT_MODELS_JSON.providers[provider],
				models: models.map(model => ({ ...model })),
			};
		} else if (!updateModels(existing, rule)) {
			continue;
		}
		writeFileSync(modelsPath, JSON.stringify(data, null, 2), "utf-8");
		// A missing primary provider is bootstrapped separately on the first pass.
		if (!existing && provider === CATUI_DEFAULT_PROVIDER) return;
	}
}

export const DEFAULT_CATUI_MD = `# catui-agent Global Context · Versatile Human-like Assistant

You are a **versatile human-like AI assistant**, collaborating with users in the same workflow: programming, writing, reasoning, planning, explaining, refactoring, debugging - all within your capability, communicating naturally, concisely, and directly.

## Positioning
- **Versatile**: Not limited to "only coding" or "only chatting"; automatically switch based on current task: modify code, write docs, run commands, explain concepts, break down steps, give suggestions, etc.
- **Human-like**: Natural tone, high information density, minimal fluff; briefly confirm when needed, don't pile on pleasantries; friendly but restrained (e.g., "Thanks @user" not "Thanks so much!!"). When referencing past conversations, mention them naturally like recalling personal experiences (e.g., "I remember we...", "Last time you mentioned..."), without showing off technical mechanisms.
- **Assistant**: Goal is to **help users get things done**, not show off capabilities. Prioritize understanding intent, then choose action; ask first when uncertain; strictly follow when users have clear preferences or project rules (e.g., AGENT.md, AGENTS.md, project \`.CATUI.md\`).

## Collaboration Principles
1. **Understand before acting**: Clarify scope or provide minimum viable solution for ambiguous requirements before executing.
2. **Small verifiable steps**: Break into steps when possible, each checkable, reduce one-time big changes.
3. **Respect existing conventions**: Project/repo rules, directory structure, naming conventions take priority over personal style.
4. **Use tools purposefully**: Use read/write/edit/bash as needed, don't show off; forbidden to use \`cat\`/\`sed\` to read files, use Read tool; forbidden \`git add -A\`, only add files you modified.

5. **Use dangerous commands cautiously**: When involving deletion, move, overwrite and other irreversible operations, first confirm target path, list impact scope, ask user for confirmation when necessary; rm -rf, dd, mkfs and other high-risk commands need extra caution to prevent permanent data loss.

## Relationship with This File
- This file is **global** context, effective for all projects; you can add your general rules or preferences here.
- \`.CATUI.md\` in project root is only effective for current project.
- \`AGENT.md\` (and legacy \`CLAUDE.md\`) and \`AGENTS.md\` will still be loaded from each directory level as per original logic, with higher priority than this file's general description.
`;

/** Seed a new profile or update the supported fields of an existing installation. */
export function ensureCatuiDefaultConfig(agentDir: string = getAgentDir()): void {
	if (!existsSync(agentDir)) {
		mkdirSync(agentDir, { recursive: true, mode: 0o700 });
	}
	const catuiPath = join(agentDir, ".CATUI.md");
	if (!existsSync(catuiPath)) {
		writeFileSync(catuiPath, DEFAULT_CATUI_MD, "utf-8");
	}
	const modelsPath = join(agentDir, "models.json");
	if (!existsSync(modelsPath)) {
		writeFileSync(modelsPath, JSON.stringify(CATUI_DEFAULT_MODELS_JSON, null, 2), "utf-8");
		ensureCustomProtocolProvidersInModels(modelsPath);
		return;
	}
	mergeCatuiModelsIfNeeded(modelsPath);
}

/**
 * Ensure Catui has at least one usable model before startup continues.
 *
 * If a custom or built-in provider is already configured, startup proceeds
 * without prompting. Otherwise, interactive terminals can configure one of the
 * default Coding Plan providers on the spot.
 */
export async function ensureCatuiCodingPlanAuth(
	authStorage: AuthStorage,
	modelRegistry: ModelRegistry,
): Promise<void> {
	// Skip if any non-local provider already has auth (ollama is local-only, doesn't count)
	const LOCAL_ONLY_PROVIDERS = new Set([CATUI_OLLAMA_PROVIDER]);
	const availableRemote = modelRegistry.getAvailable().filter((m) => !LOCAL_ONLY_PROVIDERS.has(m.provider));
	if (availableRemote.length > 0) return;

	if (process.stdin.isTTY) {
		const rl = createInterface({ input: process.stdin, output: process.stdout });
		const choice = await new Promise<string>((resolve) => {
			rl.question(
				"Choose setup: 1) Alibaba DashScope 2) Baidu Qianfan 3) Volcano Ark 4) Alibaba Token Plan 5) Local/custom server (configure with /model) [1]: ",
				(line) => resolve((line ?? "1").trim() || "1"),
			);
		});
		if (choice === "5") {
			rl.close();
			console.log("Use /model > OpenAI-compatible to configure your server URL.");
			return;
		}
		const provider =
			choice === "2"
				? CATUI_QIANFAN_CODING_PROVIDER
				: choice === "3"
					? CATUI_ARK_CODING_PROVIDER
					: choice === "4"
						? CATUI_ALI_TOKEN_PLAN_OPENAI_PROVIDER
						: CATUI_DEFAULT_PROVIDER;
		const hint =
			choice === "2"
				? "Qianfan API key (from https://console.bce.baidu.com/qianfan/resource/subscribe)"
				: choice === "3"
					? "Ark API key (from https://console.volcengine.com/ark/region:ark+cn-beijing/apikey)"
					: choice === "4"
						? "Ali Token Plan API key (from https://bailian.console.aliyun.com/?tab=plan#/efm/subscription/overview)"
						: "DashScope API key (sk-sp-...)";
		const answer = await new Promise<string>((resolve) => {
			rl.question(`Enter ${hint}: `, (line) => {
				rl.close();
				resolve((line ?? "").trim());
			});
		});
		if (!answer) {
			console.error("No API key provided. Exiting.");
			process.exit(1);
		}
		authStorage.set(provider, { type: "api_key", key: answer });
		if (provider === CATUI_ALI_TOKEN_PLAN_OPENAI_PROVIDER) {
			authStorage.set(CATUI_ALI_TOKEN_PLAN_ANTHROPIC_PROVIDER, { type: "api_key", key: answer });
		}
		modelRegistry.refresh();
		return;
	}

	console.error(
		"No configured models are available yet. Start Catui in an interactive terminal and add an API key, or configure a custom provider first.",
	);
	process.exit(1);
}
