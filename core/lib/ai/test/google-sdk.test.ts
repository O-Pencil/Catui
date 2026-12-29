/**
 * [WHO]: Offline request and event fixtures for the Google SDK providers
 * [FROM]: Google and Vertex entry points with a simulated GoogleGenAI client
 * [TO]: Vitest regression suite
 * [HERE]: core/lib/ai/test/google-sdk.test.ts
 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { getModel } from "../src/models.js";
import { streamGoogle, streamSimpleGoogle } from "../src/providers/google.js";
import { streamGoogleVertex, streamSimpleGoogleVertex } from "../src/providers/google-vertex.js";
import type { AssistantMessageEvent } from "../src/types.js";

const { generate, init } = vi.hoisted(() => ({ generate: vi.fn(), init: vi.fn() }));
vi.mock("@google/genai", async (original) => ({
	...(await original<typeof import("@google/genai")>()),
	GoogleGenAI: class {
		constructor(options: unknown) {
			init(options);
		}
		models = { generateContentStream: generate };
	},
}));

afterEach(() => {
	vi.restoreAllMocks();
	vi.unstubAllEnvs();
	vi.clearAllMocks();
});

describe.each(["google", "google-vertex"])("%s SDK", (provider) => {
	const google = provider === "google";
	const base = {
		...getModel("google", "gemini-2.5-flash"),
		provider,
		baseUrl: "https://example.invalid/v1",
		cost: { input: 1e6, output: 2e6, cacheRead: 3e6, cacheWrite: 0 },
	};
	const context = { messages: [], systemPrompt: "system" };
	const run = (signal?: AbortSignal) => google
		? streamGoogle(base, context, { apiKey: "key", signal })
		: streamGoogleVertex({ ...base, api: "google-vertex" }, context, { project: "p", location: "l", signal });

	it("preserves block order, signatures, usage and independent tool ID sequences", async () => {
		vi.spyOn(Date, "now").mockReturnValue(42);
		generate.mockResolvedValueOnce([
			{ candidates: [{ content: { parts: [{ text: "a", thought: true, thoughtSignature: "sig" }] } }] },
			{ candidates: [{ content: { parts: [
				{ text: "b", thought: true }, { text: "answer", thoughtSignature: "text" },
				{ functionCall: { name: "go", id: "id", args: { x: 1 } }, thoughtSignature: "tool" },
				{ functionCall: { name: "go", id: "id" } }, { functionCall: { name: "go" } },
			] }, finishReason: "STOP" }] },
			{ usageMetadata: { promptTokenCount: 9, cachedContentTokenCount: 3,
				candidatesTokenCount: 4, thoughtsTokenCount: 2, totalTokenCount: 15 } },
		]);
		const stream = run();
		const events: AssistantMessageEvent[] = [];
		for await (const event of stream) events.push(event);
		expect(init).toHaveBeenCalledWith(google
			? { apiKey: "key", httpOptions: { baseUrl: base.baseUrl, apiVersion: "" } }
			: { vertexai: true, project: "p", location: "l", apiVersion: "v1", httpOptions: undefined });
		expect(events.map(e => "contentIndex" in e ? `${e.type}:${e.contentIndex}` : e.type)).toEqual([
			"start", "thinking_start:0", "thinking_delta:0", "thinking_delta:0", "thinking_end:0",
			"text_start:1", "text_delta:1", "text_end:1",
			...[2, 3, 4].flatMap(i => [`toolcall_start:${i}`, `toolcall_delta:${i}`, `toolcall_end:${i}`]), "done",
		]);
		expect(events.flatMap(e => "delta" in e ? [e.delta] : [])).toEqual(["a", "b", "answer", '{"x":1}', "{}", "{}"]);
		const result = await stream.result();
		expect(result).toMatchObject({
			provider, api: google ? "google-generative-ai" : "google-vertex", stopReason: "toolUse",
			content: [
				{ type: "thinking", thinking: "ab", thinkingSignature: "sig" },
				{ type: "text", text: "answer", textSignature: "text" },
				{ type: "toolCall", id: "id", arguments: { x: 1 }, thoughtSignature: "tool" },
				{ id: "go_42_1", arguments: {} }, { id: "go_42_2", arguments: {} },
			],
			usage: { input: 9, cacheRead: 3, output: 6, totalTokens: 15, cost: { total: 30 } },
		});
	});

	it("keeps partial output on transport failure and rejects pre-aborted requests before sending", async () => {
		generate.mockResolvedValueOnce((async function* () {
			yield { candidates: [{ content: { parts: [{ text: "partial" }] } }] };
			throw new Error("disconnected");
		})());
		await expect(run().result()).resolves.toMatchObject({
			stopReason: "error", errorMessage: "disconnected", content: [{ text: "partial" }],
		});
		await expect(run(AbortSignal.abort()).result()).resolves.toMatchObject({
			stopReason: "aborted", errorMessage: "Request aborted", content: [],
		});
		expect(generate).toHaveBeenCalledTimes(1);
	});

	it.each([
		["gemini-3-pro", "medium", undefined, { thinkingLevel: "HIGH" }],
		["gemini-3-flash", "medium", undefined, { thinkingLevel: "MEDIUM" }],
		["gemini-2.5-pro", "xhigh", undefined, { thinkingBudget: 32768 }],
		["gemini-2.5-flash", "high", undefined, { thinkingBudget: 24576 }],
		["gemini-2.5-flash", "low", { low: 0 }, { thinkingBudget: 0 }],
	] as const)("sends %s %s thinking options exactly once", async (id, reasoning, thinkingBudgets, expected) => {
		vi.stubEnv("GOOGLE_CLOUD_PROJECT", "project");
		vi.stubEnv("GOOGLE_CLOUD_LOCATION", "location");
		generate.mockResolvedValueOnce([]);
		const options = { apiKey: "key", reasoning, thinkingBudgets, onPayload: vi.fn(), maxTokens: 700 };
		const stream = google
			? streamSimpleGoogle({ ...base, id }, context, options)
			: streamSimpleGoogleVertex({ ...base, id, api: "google-vertex" }, context, options);
		await expect(stream.result()).resolves.toMatchObject({ stopReason: "stop", content: [] });
		expect(options.onPayload).toHaveBeenCalledTimes(1);
		expect(generate).toHaveBeenCalledExactlyOnceWith(options.onPayload.mock.calls[0][0]);
		expect(generate.mock.calls[0][0]).toMatchObject({
			model: id, config: { maxOutputTokens: 700, systemInstruction: "system",
				thinkingConfig: { includeThoughts: true, ...expected } },
		});
	});
});
