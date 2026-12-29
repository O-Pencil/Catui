/**
 * [WHO]: registerBuiltInApiProviders, resetApiProviders
 * [FROM]: Depends on ../api-registry.js and dynamic imports for built-in provider runtime modules
 * [TO]: Consumed by core/lib/ai/src/stream.ts and core/lib/ai/src/index.ts for built-in provider availability
 * [HERE]: core/lib/ai/src/providers/register-builtins.ts - lazy registration boundary for built-in AI providers
 */

import { type ApiProvider, clearApiProviders, registerApiProviderLoader } from "../api-registry.js";

import type { KnownApi, StreamOptions } from "../types.js";

function register<Api extends KnownApi, Module, Options extends StreamOptions>(
	api: Api,
	load: () => Promise<Module>,
	select: (module: Module) => [ApiProvider<Api, Options>["stream"], ApiProvider<Api>["streamSimple"]],
): void {
	registerApiProviderLoader(api, async () => {
		const [stream, streamSimple] = select(await load());
		return { api, stream, streamSimple };
	});
}

export function registerBuiltInApiProviders(): void {
	register("anthropic-messages", () => import("./anthropic.js"),
		m => [m.streamAnthropic, m.streamSimpleAnthropic]);
	register("openai-completions", () => import("./openai-completions.js"),
		m => [m.streamOpenAICompletions, m.streamSimpleOpenAICompletions]);
	register("openai-responses", () => import("./openai-responses.js"),
		m => [m.streamOpenAIResponses, m.streamSimpleOpenAIResponses]);
	register("azure-openai-responses", () => import("./azure-openai-responses.js"),
		m => [m.streamAzureOpenAIResponses, m.streamSimpleAzureOpenAIResponses]);
	register("openai-codex-responses", () => import("./openai-codex-responses.js"),
		m => [m.streamOpenAICodexResponses, m.streamSimpleOpenAICodexResponses]);
	register("google-generative-ai", () => import("./google.js"),
		m => [m.streamGoogle, m.streamSimpleGoogle]);
	register("google-gemini-cli", () => import("./google-gemini-cli.js"),
		m => [m.streamGoogleGeminiCli, m.streamSimpleGoogleGeminiCli]);
	register("google-vertex", () => import("./google-vertex.js"),
		m => [m.streamGoogleVertex, m.streamSimpleGoogleVertex]);
	register("bedrock-converse-stream", () => import("./amazon-bedrock.js"),
		m => [m.streamBedrock, m.streamSimpleBedrock]);
}

export function resetApiProviders(): void {
	clearApiProviders();
	registerBuiltInApiProviders();
}

registerBuiltInApiProviders();
