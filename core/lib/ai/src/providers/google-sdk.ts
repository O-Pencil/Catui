/**
 * [WHO]: streamGoogleSdk and buildGoogleOptions for Gemini and Vertex
 * [FROM]: Google SDK types, message conversion, event streams, simple options and model costs
 * [TO]: google.ts and google-vertex.ts keep separate clients, level mappings and tool ID counters
 * [HERE]: core/lib/ai/src/providers/google-sdk.ts - shared Google SDK requests and response events
 */

import type {
	GenerateContentConfig,
	GenerateContentParameters,
	GoogleGenAI,
	ThinkingConfig,
	ThinkingLevel,
} from "@google/genai";
import { calculateCost } from "../models.js";
import type {
	AssistantMessage,
	Context,
	Model,
	SimpleStreamOptions,
	TextContent,
	ThinkingContent,
	ToolCall,
} from "../types.js";
import { AssistantMessageEventStream } from "../utils/event-stream.js";
import { sanitizeSurrogates } from "../utils/sanitize-unicode.js";
import type { GoogleOptions } from "./google.js";
import type { GoogleThinkingLevel } from "./google-gemini-cli.js";
import {
	convertMessages,
	convertTools,
	isThinkingPart,
	mapStopReason,
	mapToolChoice,
	retainThoughtSignature,
} from "./google-shared.js";
import { buildBaseOptions, clampReasoning } from "./simple-options.js";

type SdkApi = "google-generative-ai" | "google-vertex";

interface GoogleEndpoint {
	api: SdkApi;
	createClient(): GoogleGenAI;
	nextToolCallNumber(): number;
	thinkingLevel(level: GoogleThinkingLevel): ThinkingLevel;
}

export function streamGoogleSdk(
	model: Model<SdkApi>,
	context: Context,
	options: GoogleOptions | undefined,
	endpoint: GoogleEndpoint,
): AssistantMessageEventStream {
	const stream = new AssistantMessageEventStream();

	(async () => {
		const output: AssistantMessage = {
			role: "assistant",
			content: [],
			api: endpoint.api,
			provider: model.provider,
			model: model.id,
			usage: {
				input: 0,
				output: 0,
				cacheRead: 0,
				cacheWrite: 0,
				totalTokens: 0,
				cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
			},
			stopReason: "stop",
			timestamp: Date.now(),
		};

		try {
			const client = endpoint.createClient();
			const params = buildParams(model, context, endpoint.thinkingLevel, options);
			options?.onPayload?.(params);
			const googleStream = await client.models.generateContentStream(params);

			stream.push({ type: "start", partial: output });
			let currentBlock: TextContent | ThinkingContent | null = null;
			const blocks = output.content;
			const blockIndex = () => blocks.length - 1;
			const closeBlock = () => {
				if (!currentBlock) return;
				const contentIndex = blockIndex();
				if (currentBlock.type === "text") {
					stream.push({ type: "text_end", contentIndex, content: currentBlock.text, partial: output });
				} else {
					stream.push({ type: "thinking_end", contentIndex, content: currentBlock.thinking, partial: output });
				}
				currentBlock = null;
			};

			for await (const chunk of googleStream) {
				const candidate = chunk.candidates?.[0];
				for (const part of candidate?.content?.parts ?? []) {
					if (part.text !== undefined) {
						const isThinking = isThinkingPart(part);
						if (!currentBlock || currentBlock.type !== (isThinking ? "thinking" : "text")) {
							closeBlock();
							if (isThinking) {
								currentBlock = { type: "thinking", thinking: "", thinkingSignature: undefined };
								output.content.push(currentBlock);
								stream.push({ type: "thinking_start", contentIndex: blockIndex(), partial: output });
							} else {
								currentBlock = { type: "text", text: "" };
								output.content.push(currentBlock);
								stream.push({ type: "text_start", contentIndex: blockIndex(), partial: output });
							}
						}
						if (currentBlock.type === "thinking") {
							currentBlock.thinking += part.text;
							currentBlock.thinkingSignature = retainThoughtSignature(
								currentBlock.thinkingSignature,
								part.thoughtSignature,
							);
							stream.push({
								type: "thinking_delta",
								contentIndex: blockIndex(),
								delta: part.text,
								partial: output,
							});
						} else {
							currentBlock.text += part.text;
							currentBlock.textSignature = retainThoughtSignature(
								currentBlock.textSignature,
								part.thoughtSignature,
							);
							stream.push({
								type: "text_delta",
								contentIndex: blockIndex(),
								delta: part.text,
								partial: output,
							});
						}
					}

					if (part.functionCall) {
						closeBlock();
						// Generate unique ID if not provided or if it's a duplicate
						const providedId = part.functionCall.id;
						const needsNewId =
							!providedId || output.content.some((b) => b.type === "toolCall" && b.id === providedId);
						const toolCallId = needsNewId
							? `${part.functionCall.name}_${Date.now()}_${endpoint.nextToolCallNumber()}`
							: providedId;

						const toolCall: ToolCall = {
							type: "toolCall",
							id: toolCallId,
							name: part.functionCall.name || "",
							arguments: part.functionCall.args ?? {},
							...(part.thoughtSignature && { thoughtSignature: part.thoughtSignature }),
						};

						output.content.push(toolCall);
						stream.push({ type: "toolcall_start", contentIndex: blockIndex(), partial: output });
						stream.push({
							type: "toolcall_delta",
							contentIndex: blockIndex(),
							delta: JSON.stringify(toolCall.arguments),
							partial: output,
						});
						stream.push({ type: "toolcall_end", contentIndex: blockIndex(), toolCall, partial: output });
					}
				}

				if (candidate?.finishReason) {
					output.stopReason = mapStopReason(candidate.finishReason);
					if (output.content.some((b) => b.type === "toolCall")) {
						output.stopReason = "toolUse";
					}
				}

				if (chunk.usageMetadata) {
					output.usage = {
						input: chunk.usageMetadata.promptTokenCount || 0,
						output:
							(chunk.usageMetadata.candidatesTokenCount || 0) + (chunk.usageMetadata.thoughtsTokenCount || 0),
						cacheRead: chunk.usageMetadata.cachedContentTokenCount || 0,
						cacheWrite: 0,
						totalTokens: chunk.usageMetadata.totalTokenCount || 0,
						cost: {
							input: 0,
							output: 0,
							cacheRead: 0,
							cacheWrite: 0,
							total: 0,
						},
					};
					calculateCost(model, output.usage);
				}
			}

			closeBlock();

			if (options?.signal?.aborted) {
				throw new Error("Request was aborted");
			}

			if (output.stopReason === "aborted" || output.stopReason === "error") {
				throw new Error("An unknown error occurred");
			}

			stream.push({ type: "done", reason: output.stopReason, message: output });
			stream.end();
		} catch (error) {
			// Remove internal index property used during streaming
			for (const block of output.content) {
				if ("index" in block) {
					delete (block as { index?: number }).index;
				}
			}
			output.stopReason = options?.signal?.aborted ? "aborted" : "error";
			output.errorMessage = error instanceof Error ? error.message : JSON.stringify(error);
			stream.push({ type: "error", reason: output.stopReason, error: output });
			stream.end();
		}
	})();

	return stream;
}

function buildParams(
	model: Model<SdkApi>,
	context: Context,
	thinkingLevel: GoogleEndpoint["thinkingLevel"],
	options: GoogleOptions = {},
): GenerateContentParameters {
	const contents = convertMessages(model, context);
	const config: GenerateContentConfig = {
		...(options.temperature !== undefined && { temperature: options.temperature }),
		...(options.maxTokens !== undefined && { maxOutputTokens: options.maxTokens }),
		...(context.systemPrompt && { systemInstruction: sanitizeSurrogates(context.systemPrompt) }),
		...(context.tools?.length && { tools: convertTools(context.tools) }),
	};

	config.toolConfig = context.tools?.length && options.toolChoice
		? { functionCallingConfig: { mode: mapToolChoice(options.toolChoice) } }
		: undefined;

	if (options.thinking?.enabled && model.reasoning) {
		const thinkingConfig: ThinkingConfig = { includeThoughts: true };
		if (options.thinking.level !== undefined) {
			thinkingConfig.thinkingLevel = thinkingLevel(options.thinking.level);
		} else if (options.thinking.budgetTokens !== undefined) {
			thinkingConfig.thinkingBudget = options.thinking.budgetTokens;
		}
		config.thinkingConfig = thinkingConfig;
	}

	if (options.signal) {
		if (options.signal.aborted) {
			throw new Error("Request aborted");
		}
		config.abortSignal = options.signal;
	}

	return { model: model.id, contents, config };
}

export function buildGoogleOptions(
	model: Model<SdkApi>,
	options?: SimpleStreamOptions,
	apiKey?: string,
): GoogleOptions {
	const base = buildBaseOptions(model, options, apiKey);
	const toolChoice = options?.toolChoice as GoogleOptions["toolChoice"];
	const effort = clampReasoning(options?.reasoning);
	if (!effort) return { ...base, toolChoice, thinking: { enabled: false } };

	if (model.id.includes("3-pro") || model.id.includes("3-flash")) {
		const levels = model.id.includes("3-pro")
			? { minimal: "LOW", low: "LOW", medium: "HIGH", high: "HIGH" } as const
			: { minimal: "MINIMAL", low: "LOW", medium: "MEDIUM", high: "HIGH" } as const;
		return { ...base, toolChoice, thinking: { enabled: true, level: levels[effort] } };
	}

	let budgetTokens = options?.thinkingBudgets?.[effort];
	if (budgetTokens === undefined) {
		if (model.id.includes("2.5-pro") || model.id.includes("2.5-flash")) {
			const high = model.id.includes("2.5-pro") ? 32768 : 24576;
			budgetTokens = { minimal: 128, low: 2048, medium: 8192, high }[effort];
		} else {
			budgetTokens = -1;
		}
	}
	return { ...base, toolChoice, thinking: { enabled: true, budgetTokens } };
}
