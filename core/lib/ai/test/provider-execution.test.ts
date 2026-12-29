/**
 * [WHO]: Exercises Responses transports and provider retry behavior without a network
 * [FROM]: Mock SDK clients, provider registry, real streams and virtual timers
 * [TO]: AI library regression tests
 * [HERE]: core/lib/ai/test/provider-execution.test.ts
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { getApiProvider, registerApiProviderLoader } from "../src/api-registry.js";
import { streamAzureOpenAIResponses } from "../src/providers/azure-openai-responses.js";
import { streamOpenAIResponses } from "../src/providers/openai-responses.js";
import { resetApiProviders } from "../src/providers/register-builtins.js";
import { stream, streamSimple } from "../src/stream.js";
import type { AssistantMessage, AssistantMessageEvent, Model } from "../src/types.js";
import { AssistantMessageEventStream } from "../src/utils/event-stream.js";

const { create, init } = vi.hoisted(() => ({ create: vi.fn(), init: vi.fn() }));
vi.mock("openai", () => {
	class SDK {
		constructor(config: unknown) { init(config); }
		responses = { create };
	}
	return { default: SDK, AzureOpenAI: SDK };
});

const model = {
	api: "openai-responses", id: "local", name: "GPT-5 test", provider: "mock", baseUrl: "https://api.openai.com/v1",
	contextWindow: 8192, maxTokens: 1024, reasoning: true, input: ["text"],
	cost: { input: 1e6, output: 2e6, cacheRead: 3e6, cacheWrite: 0 },
} satisfies Model<"openai-responses">;
const context = { messages: [] };

afterEach(() => {
	resetApiProviders();
	vi.useRealTimers();
	vi.clearAllMocks();
});

describe.each([false, true])("Responses SDK (Azure=%s)", azure => {
	const request = (signal?: AbortSignal) => {
		const options = { apiKey: "fixture", cacheRetention: "none" as const, sessionId: "s", temperature: 0, signal };
		return azure
			? streamAzureOpenAIResponses({ ...model, api: "azure-openai-responses" }, context, {
				...options, azureDeploymentName: "deployment", azureBaseUrl: "https://example.invalid/v1/",
			})
			: streamOpenAIResponses(model, context, { ...options, serviceTier: "priority" });
	};

	it("preserves deployment, cache fields, model name matching and tier pricing", async () => {
		create.mockResolvedValueOnce([{ type: "response.completed", response: {
			status: "completed", usage: { input_tokens: 3, output_tokens: 1, total_tokens: 4 },
		} }]);
		const source = request();
		const events: AssistantMessageEvent["type"][] = [];
		for await (const event of source) events.push(event.type);
		expect(events).toEqual(["start", "done"]);
		expect((await source.result()).usage.cost.total).toBe(azure ? 5 : 10);
		expect(init.mock.calls[0][0].baseURL).toBe(azure ? "https://example.invalid/v1" : model.baseUrl);
		expect(create.mock.calls[0][0]).toStrictEqual(azure ? {
			model: "deployment", stream: true, prompt_cache_key: "s", temperature: 0,
			input: [{ role: "developer", content: [{ type: "input_text", text: "# Juice: 0 !important" }] }],
		} : {
			model: "local", stream: true, input: [], prompt_cache_key: undefined, prompt_cache_retention: undefined,
			store: false, temperature: 0, service_tier: "priority",
		});
	});

	it("preserves retry headers only where the transport supplied them", async () => {
		create.mockRejectedValueOnce(Object.assign(new Error("429 busy"), { headers: { "Retry-After": 2 } }));
		const result = await request().result();
		expect(result.errorMessage).toBe("429 busy");
		expect(Object.hasOwn(result, "errorHeaders")).toBe(!azure);
		if (!azure) expect(result.errorHeaders).toEqual({ "retry-after": "2" });
	});

	it("uses the original signal and reports an abort after an empty response", async () => {
		const controller = new AbortController();
		create.mockResolvedValueOnce([]);
		const source = request(controller.signal);
		controller.abort();
		expect(create.mock.calls[0][1].signal).toBe(controller.signal);
		await expect(source.result()).resolves.toMatchObject({ stopReason: "aborted", errorMessage: "Request was aborted" });
	});
});

it("keeps lazy registry errors distinct from public stream errors", async () => {
	const loader = vi.fn(async () => { throw new Error("missing"); });
	registerApiProviderLoader(model.api, loader);
	const provider = getApiProvider(model.api)!;
	expect(loader).not.toHaveBeenCalled();
	const direct = await provider.stream(model, context).result();
	const wrapped = await stream(model, context).result();
	expect([direct.errorMessage, wrapped.errorMessage]).toEqual(["missing", "missing"]);
	expect([direct, wrapped].map(m => Object.hasOwn(m, "errorHeaders"))).toEqual([false, true]);
});

it("honors overload headers, emits heartbeats and suppresses replayed partials", async () => {
	vi.useFakeTimers();
	const start = vi.fn(() => {
		const result = new AssistantMessageEventStream();
		const message: AssistantMessage = { role: "assistant", content: [], api: model.api, provider: "mock", model: "local",
			timestamp: Date.now(), usage: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, totalTokens: 0,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 } }, stopReason: "stop" };
		result.push({ type: "start", partial: message });
		if (start.mock.calls.length === 1) {
			result.push({ type: "error", reason: "error", error: {
				...message, stopReason: "error", errorMessage: "529 busy", errorHeaders: { "retry-after": "1" },
			} });
		} else result.end(message);
		return result;
	});
	registerApiProviderLoader(model.api, async () => ({ api: model.api, stream: start, streamSimple: start }));
	const source = streamSimple(model, context, { retry: { persistentRetry: true, maxRetries: 0, heartbeatMs: 300 } });
	const events: AssistantMessageEvent[] = [];
	const collect = (async () => { for await (const event of source) events.push(event); })();
	await vi.advanceTimersByTimeAsync(999);
	expect(start).toHaveBeenCalledTimes(1);
	await vi.advanceTimersByTimeAsync(1);
	await collect;
	expect(start).toHaveBeenCalledTimes(2);
	expect(events.map(e => e.type)).toEqual(["start", "text_delta", "text_delta", "text_delta", "done"]);
	expect(vi.getTimerCount()).toBe(0);
});
