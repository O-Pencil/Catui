/**
 * [WHO]: OpenAIResponsesOptions, streamOpenAIResponses, streamSimpleOpenAIResponses
 * [FROM]: SDK client and options, cache preferences and shared Responses execution
 * [TO]: Lazy provider registry and direct OpenAI Responses callers
 * [HERE]: core/lib/ai/src/providers/openai-responses.ts - OpenAI cache policy and service tier pricing
 */

import type { ResponseCreateParamsStreaming } from "openai/resources/responses/responses.js";
import type { CacheRetention, SimpleStreamOptions, StreamFunction, Usage } from "../types.js";
import { createOpenAIClient, simpleOpenAIOptions } from "./openai-client.js";
import { type ResponsesOptions, streamResponsesSdk } from "./openai-responses-shared.js";
import { resolveCacheRetention } from "./simple-options.js";

const OPENAI_TOOL_CALL_PROVIDERS = new Set(["openai", "openai-codex", "opencode"]);

/**
 * Get prompt cache retention based on cacheRetention and base URL.
 * Only applies to direct OpenAI API calls (api.openai.com).
 */
function getPromptCacheRetention(baseUrl: string, cacheRetention: CacheRetention): "24h" | undefined {
	if (cacheRetention !== "long") {
		return undefined;
	}
	if (baseUrl.includes("api.openai.com")) {
		return "24h";
	}
	return undefined;
}

export interface OpenAIResponsesOptions extends ResponsesOptions {
	serviceTier?: ResponseCreateParamsStreaming["service_tier"];
}

export const streamOpenAIResponses: StreamFunction<"openai-responses", OpenAIResponsesOptions> = (
	model, context, options,
) => streamResponsesSdk(model, context, options, {
	kind: "openai",
	allowedProviders: OPENAI_TOOL_CALL_PROVIDERS,
	createClient: apiKey => createOpenAIClient(model, context, apiKey, options?.headers),
	cache: () => {
		const retention = resolveCacheRetention(options?.cacheRetention);
		return {
			prompt_cache_key: retention === "none" ? undefined : options?.sessionId,
			prompt_cache_retention: getPromptCacheRetention(model.baseUrl, retention),
		};
	},
	applyServiceTierPricing,
});

export const streamSimpleOpenAIResponses: StreamFunction<"openai-responses", SimpleStreamOptions> = (
	model, context, options,
) => streamOpenAIResponses(model, context, simpleOpenAIOptions(model, options));

function getServiceTierCostMultiplier(serviceTier: ResponseCreateParamsStreaming["service_tier"] | undefined): number {
	switch (serviceTier) {
		case "flex":
			return 0.5;
		case "priority":
			return 2;
		default:
			return 1;
	}
}

function applyServiceTierPricing(usage: Usage, serviceTier: ResponseCreateParamsStreaming["service_tier"] | undefined) {
	const multiplier = getServiceTierCostMultiplier(serviceTier);
	if (multiplier === 1) return;

	usage.cost.input *= multiplier;
	usage.cost.output *= multiplier;
	usage.cost.cacheRead *= multiplier;
	usage.cost.cacheWrite *= multiplier;
	usage.cost.total = usage.cost.input + usage.cost.output + usage.cost.cacheRead + usage.cost.cacheWrite;
}
