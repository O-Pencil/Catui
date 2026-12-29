/**
 * [WHO]: Creates independent assistant messages and finalizes provider streams
 * [FROM]: AI message and stream contracts
 * [TO]: Registry, retry wrapper and SDK adapters
 * [HERE]: core/lib/ai/src/stream-message.ts - private stream lifecycle helpers
 */
import type { Api, AssistantMessage, Model, StreamOptions, Usage } from "./types.js";
import type { AssistantMessageEventStream } from "./utils/event-stream.js";

type StreamModel = Pick<Model<Api>, "api" | "provider" | "id">;

function emptyUsage(): Usage {
	return {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 0,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
	};
}

export function createOutput(model: StreamModel, api: Api = model.api): AssistantMessage {
	return {
		role: "assistant",
		content: [],
		api,
		provider: model.provider,
		model: model.id,
		usage: emptyUsage(),
		stopReason: "stop",
		timestamp: Date.now(),
	};
}

function getErrorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	if (typeof error === "string") return error;
	return JSON.stringify(error) ?? String(error);
}

export const MISSING_RESULT = "Provider stream ended without a final assistant message";

export function streamError(model: StreamModel, error: unknown, metadata?: Pick<AssistantMessage, "errorHeaders">): AssistantMessage {
	return {
		role: "assistant",
		content: [],
		api: model.api,
		provider: model.provider,
		model: model.id,
		stopReason: "error",
		errorMessage: getErrorMessage(error),
		...metadata,
		usage: emptyUsage(),
		timestamp: Date.now(),
	};
}

export function finishStream(stream: AssistantMessageEventStream, output: AssistantMessage, signal?: AbortSignal): void {
	if (signal?.aborted) throw new Error("Request was aborted");
	if (output.stopReason === "aborted" || output.stopReason === "error") throw new Error("An unknown error occurred");
	stream.push({ type: "done", reason: output.stopReason, message: output });
	stream.end();
}

export function copyErrorHeaders(output: AssistantMessage, error: unknown): void {
	if (!error || typeof error !== "object" || !("headers" in error)) return;
	const { headers } = error;
	if (headers && typeof headers === "object") {
		output.errorHeaders = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), String(value)]));
	}
}

export function failStream(
	stream: AssistantMessageEventStream,
	output: AssistantMessage,
	options: StreamOptions | undefined,
	error: unknown,
	addDetails?: (message: AssistantMessage, error: unknown) => void,
): void {
	for (const block of output.content) delete (block as { index?: number }).index;
	output.stopReason = options?.signal?.aborted ? "aborted" : "error";
	output.errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
	addDetails?.(output, error);
	stream.push({ type: "error", reason: output.stopReason, error: output });
	stream.end();
}
