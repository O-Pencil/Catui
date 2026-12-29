/**
 * [WHO]: GoogleOptions, streamGoogle, streamSimpleGoogle
 * [FROM]: @google/genai, API key lookup and the shared Google SDK stream
 * [TO]: Lazy google-generative-ai registration and direct provider users
 * [HERE]: core/lib/ai/src/providers/google.ts - Gemini API client and credentials
 */

import { GoogleGenAI, type ThinkingLevel } from "@google/genai";
import { getEnvApiKey } from "../env-api-keys.js";
import type { Model, SimpleStreamOptions, StreamFunction, StreamOptions } from "../types.js";
import type { GoogleThinkingLevel } from "./google-gemini-cli.js";
import { buildGoogleOptions, streamGoogleSdk } from "./google-sdk.js";

export interface GoogleOptions extends StreamOptions {
	toolChoice?: "auto" | "none" | "any";
	thinking?: {
		enabled: boolean;
		budgetTokens?: number; // -1 for dynamic, 0 to disable
		level?: GoogleThinkingLevel;
	};
}

// Counter for generating unique tool call IDs
let toolCallCounter = 0;

export const streamGoogle: StreamFunction<"google-generative-ai", GoogleOptions> = (model, context, options) =>
	streamGoogleSdk(model, context, options, {
		api: "google-generative-ai",
		createClient: () => createClient(model, options?.apiKey || getEnvApiKey(model.provider) || "", options?.headers),
		nextToolCallNumber: () => ++toolCallCounter,
		thinkingLevel: (level) => level as ThinkingLevel,
	});

export const streamSimpleGoogle: StreamFunction<"google-generative-ai", SimpleStreamOptions> = (model, context, options) => {
	const apiKey = options?.apiKey || getEnvApiKey(model.provider);
	if (!apiKey) {
		throw new Error(`No API key for provider: ${model.provider}`);
	}

	return streamGoogle(model, context, buildGoogleOptions(model, options, apiKey));
};

function createClient(
	model: Model<"google-generative-ai">,
	apiKey?: string,
	optionsHeaders?: Record<string, string>,
): GoogleGenAI {
	const httpOptions: { baseUrl?: string; apiVersion?: string; headers?: Record<string, string> } = {};
	if (model.baseUrl) {
		httpOptions.baseUrl = model.baseUrl;
		httpOptions.apiVersion = ""; // baseUrl already includes version path, don't append
	}
	if (model.headers || optionsHeaders) {
		httpOptions.headers = { ...model.headers, ...optionsHeaders };
	}

	return new GoogleGenAI({
		apiKey,
		httpOptions: Object.keys(httpOptions).length > 0 ? httpOptions : undefined,
	});
}
