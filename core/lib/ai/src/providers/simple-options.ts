/**
 * [WHO]: buildBaseOptions, clampReasoning, adjustMaxTokensForThinking, resolveCacheRetention
 * [FROM]: AI option types and cache preference environment variables
 * [TO]: SDK request builders
 * [HERE]: core/lib/ai/src/providers/simple-options.ts - cross-provider request options
 */

import type { Api, CacheRetention, Model, SimpleStreamOptions, StreamOptions, ThinkingBudgets, ThinkingLevel } from "../types.js";

/**
 * Ceiling applied when no explicit maxTokens is passed. High enough for 1M-context /
 * 64k-output models; low enough to clamp mistuned gateway limits (maxTokens == contextWindow).
 * Mirrored in core/model/custom-providers.ts (DEFAULT_PROVIDER_MAX_OUTPUT_TOKENS).
 */
export const DEFAULT_MAX_OUTPUT_TOKENS = 131_072;

export function buildBaseOptions(model: Model<Api>, options?: SimpleStreamOptions, apiKey?: string): StreamOptions {
	return {
		temperature: options?.temperature,
		maxTokens: options?.maxTokens || Math.min(model.maxTokens, DEFAULT_MAX_OUTPUT_TOKENS),
		signal: options?.signal,
		apiKey: apiKey || options?.apiKey,
		cacheRetention: options?.cacheRetention,
		sessionId: options?.sessionId,
		headers: options?.headers,
		onPayload: options?.onPayload,
		maxRetryDelayMs: options?.maxRetryDelayMs,
		metadata: options?.metadata,
	};
}

export function clampReasoning(effort: ThinkingLevel | undefined): Exclude<ThinkingLevel, "xhigh"> | undefined {
	return effort === "xhigh" ? "high" : effort;
}

export function adjustMaxTokensForThinking(
	baseMaxTokens: number,
	modelMaxTokens: number,
	reasoningLevel: ThinkingLevel,
	customBudgets?: ThinkingBudgets,
): { maxTokens: number; thinkingBudget: number } {
	const defaultBudgets: ThinkingBudgets = {
		minimal: 1024,
		low: 2048,
		medium: 8192,
		high: 16384,
	};
	const budgets = { ...defaultBudgets, ...customBudgets };

	const minOutputTokens = 1024;
	const level = clampReasoning(reasoningLevel)!;
	let thinkingBudget = budgets[level]!;
	const maxTokens = Math.min(baseMaxTokens + thinkingBudget, modelMaxTokens);

	if (maxTokens <= thinkingBudget) {
		thinkingBudget = Math.max(0, maxTokens - minOutputTokens);
	}

	return { maxTokens, thinkingBudget };
}

/**
 * Resolve cache retention preference.
 * Defaults to "short" and uses CATUI_CACHE_RETENTION (or legacy NANOPENCIL_CACHE_RETENTION) for backward compatibility.
 */
export function resolveCacheRetention(cacheRetention?: CacheRetention): CacheRetention {
	if (cacheRetention) {
		return cacheRetention;
	}
	if (
		typeof process !== "undefined" &&
		(process.env.CATUI_CACHE_RETENTION ?? process.env.NANOPENCIL_CACHE_RETENTION) === "long"
	) {
		return "long";
	}
	return "short";
}
