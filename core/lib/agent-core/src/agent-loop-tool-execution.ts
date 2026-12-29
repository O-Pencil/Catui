/**
 * [WHO]: Executes one tool call, enforces its result limit, and emits synthetic failures and permission denials
 * [FROM]: AI tool validation, local errors, policy pipeline and tool contracts
 * [TO]: Standard loop, compatibility orchestrator and streaming executor
 * [HERE]: core/lib/agent-core/src/agent-loop-tool-execution.ts - private call lifecycle, independent of scheduling
 */
import type { EventStream } from "@catui/ai/events";
import { validateToolArguments } from "@catui/ai/schema";
import type { TextContent, ToolCall, ToolResultMessage } from "@catui/ai/types";
import { ToolNotFoundError, ToolPermissionDeniedError } from "./errors.js";
import {
	ToolPolicyPipeline,
	type AgentToolPolicyDecision,
	type AgentToolPolicyResultDecision,
	type ToolPolicyPipelineOptions,
} from "./tool-policy.js";
import type {
	AgentEvent,
	AgentLoopConfig,
	AgentMessage,
	AgentTool,
	AgentToolPermissionDecision,
	AgentToolPermissionDenial,
	AgentToolResult,
} from "./types.js";

interface ToolExecutionOptions extends Pick<AgentLoopConfig, "canUseTool" | "toolPolicies">,
	Pick<ToolPolicyPipelineOptions, "checkpointStore" | "checkpointTtlMs" | "sessionId" | "conversationBoundary"> {
	signal?: AbortSignal;
	stream: EventStream<AgentEvent, AgentMessage[]>;
	log?: (message: string) => void;
}

/** Keep awaits in the caller so serial steering runs on the same tick as the end event. */
export function beginToolUse(
	toolCall: ToolCall,
	candidate: AgentTool<any> | undefined,
	options: ToolExecutionOptions,
	index?: number,
) {
	const { signal, stream, canUseTool, toolPolicies, log } = options;
	const startedAt = Date.now();
	const label = index === undefined ? "" : `[${index}] `;
	log?.(`tool_exec_start ${label}name=${toolCall.name}`);
	stream.push({
		type: "tool_execution_start",
		toolCallId: toolCall.id,
		toolName: toolCall.name,
		args: toolCall.arguments,
	});

	let tool: AgentTool<any>;
	let input: unknown = toolCall.arguments;
	let didExecute = false;
	let result: AgentToolResult<unknown>;
	let isError = false;

	function event() {
		return {
			toolCallId: toolCall.id,
			toolName: tool.name,
			requestedToolName: toolCall.name,
			input,
			rawInput: toolCall.arguments,
		};
	}

	return {
		validate() {
			if (!candidate) throw new ToolNotFoundError(toolCall.name);
			tool = candidate;
			input = validateToolArguments(tool, toolCall);
			return tool.validateInput?.(input);
		},
		before(message: string | void) {
			if (typeof message === "string" && message.trim()) throw new Error(message);
			if (!toolPolicies?.length) return;
			const { checkpointStore, checkpointTtlMs, sessionId, conversationBoundary } = options;
			return new ToolPolicyPipeline(toolPolicies, {
				checkpointStore, checkpointTtlMs, sessionId,
				conversationBoundary: conversationBoundary && { ...conversationBoundary },
			}).evaluateBefore(event());
		},
		authorize(decision?: AgentToolPolicyDecision) {
			if (decision?.decision === "allow" && decision.input !== undefined) input = decision.input;
			return canUseTool?.({ ...event(), tool });
		},
		allowed(permission: AgentToolPermissionDecision | AgentToolPolicyDecision | undefined) {
			if (permission?.decision !== "deny" && permission?.decision !== "pause") return true;
			const reason = permission.reason?.trim();
			const policyId = "policyId" in permission ? permission.policyId : undefined;
			const checkpointId = "checkpointId" in permission ? permission.checkpointId : undefined;
			result = {
				content: [
					{ type: "text", text: reason ? `Permission denied: ${reason}` : `Permission denied for ${tool.name}` },
				],
				details: {
					errorType: permission.decision === "pause" ? "approval_required" : "permission_denied",
					reason,
					policyId,
					checkpointId,
					toolName: tool.name,
					toolCallId: toolCall.id,
				},
			};
			isError = true;
			return false;
		},
		execute() {
			didExecute = true;
			return tool.execute(toolCall.id, input, signal, partialResult => {
				stream.push({
					type: "tool_execution_update",
					toolCallId: toolCall.id,
					toolName: toolCall.name,
					args: toolCall.arguments,
					partialResult,
				});
			});
		},
		succeed(value: AgentToolResult<unknown>) {
			result = enforceMaxResultSize(value, tool.maxResultSizeChars);
		},
		fail(error: unknown) {
			const message = error instanceof Error ? error.message : String(error);
			const denied = error instanceof ToolPermissionDeniedError;
			result = {
				content: [{ type: "text", text: message }],
				details: denied || isPermissionDeniedMessage(message)
					? {
							errorType: "permission_denied",
							reason: message,
							policyId: denied ? error.policyId : undefined,
							toolName: candidate?.name ?? toolCall.name,
							toolCallId: toolCall.id,
						}
					: {},
			};
			isError = true;
		},
		after() {
			if (didExecute && toolPolicies?.length) {
				return new ToolPolicyPipeline(toolPolicies).evaluateAfter({ ...event(), result, isError });
			}
		},
		finish(evaluated?: Required<AgentToolPolicyResultDecision>) {
			if (evaluated) ({ result, isError } = evaluated);
			const durationMs = Date.now() - startedAt;
			stream.push({
				type: "tool_execution_end",
				toolCallId: toolCall.id,
				toolName: toolCall.name,
				result,
				isError,
				durationMs,
			});
			log?.(`tool_exec_end ${label}name=${toolCall.name} duration=${durationMs}ms`);

			const toolResult: ToolResultMessage = {
				role: "toolResult",
				toolCallId: toolCall.id,
				toolName: toolCall.name,
				content: result.content,
				details: result.details,
				isError,
				timestamp: Date.now(),
			};

			return {
				toolResult,
				contextMessages: result.contextMessages ?? [],
			};
		},
	};
}

export async function executeToolUse(toolCall: ToolCall, tool: AgentTool<any> | undefined, options: ToolExecutionOptions) {
	const use = beginToolUse(toolCall, tool, options);
	try {
		const before = use.before(await use.validate());
		const policy = before && await before;
		const permission = policy && policy.decision !== "allow" ? policy : await use.authorize(policy);
		if (use.allowed(permission)) use.succeed(await use.execute());
	} catch (error) {
		use.fail(error);
	}
	const after = use.after();
	return use.finish(after && await after);
}

function isPermissionDeniedMessage(message: string): boolean {
	return /^Permission (denied|request was cancelled)/i.test(message.trim());
}

export function extractPermissionDenials(toolResults: ToolResultMessage[]): AgentToolPermissionDenial[] {
	const denials: AgentToolPermissionDenial[] = [];
	for (const result of toolResults) {
		const details = result.details;
		if (!details || typeof details !== "object") continue;
		if ((details as { errorType?: unknown }).errorType !== "permission_denied") continue;
		const reason = (details as { reason?: unknown }).reason;
		denials.push({
			toolCallId: result.toolCallId,
			toolName: result.toolName,
			reason: typeof reason === "string" && reason.length > 0 ? reason : undefined,
		});
	}
	return denials;
}

function enforceMaxResultSize<T>(
	result: AgentToolResult<T>,
	maxResultSizeChars: number | undefined,
): AgentToolResult<T> {
	if (!maxResultSizeChars || maxResultSizeChars <= 0) return result;

	let remaining = Math.floor(maxResultSizeChars);
	let truncated = false;
	const content = result.content.map((part) => {
		if (part.type !== "text") return part;
		if (remaining <= 0) {
			truncated = true;
			return { ...part, text: "" } satisfies TextContent;
		}
		if (part.text.length <= remaining) {
			remaining -= part.text.length;
			return part;
		}
		truncated = true;
		const text = part.text.slice(0, remaining);
		remaining = 0;
		return { ...part, text } satisfies TextContent;
	});

	if (!truncated) return result;

	const note = `\n\n[Tool result truncated to ${Math.floor(maxResultSizeChars)} characters.]`;
	let lastTextIndex = -1;
	for (let i = content.length - 1; i >= 0; i -= 1) {
		if (content[i]?.type === "text") {
			lastTextIndex = i;
			break;
		}
	}
	if (lastTextIndex >= 0) {
		const part = content[lastTextIndex] as TextContent;
		content[lastTextIndex] = { ...part, text: `${part.text}${note}` };
	} else {
		content.push({ type: "text", text: note.trimStart() });
	}

	return { ...result, content };
}

export function skipToolCall(
	toolCall: ToolCall,
	stream: EventStream<AgentEvent, AgentMessage[]>,
	reason = "Skipped due to queued user message.",
	details: Record<string, unknown> = {},
	startedAt?: number,
): ToolResultMessage {
	const result: AgentToolResult<any> = {
		content: [{ type: "text", text: reason }],
		details,
	};

	stream.push({
		type: "tool_execution_start",
		toolCallId: toolCall.id,
		toolName: toolCall.name,
		args: toolCall.arguments,
	});
	stream.push({
		type: "tool_execution_end",
		toolCallId: toolCall.id,
		toolName: toolCall.name,
		result,
		isError: true,
		...(startedAt === undefined ? {} : { durationMs: Date.now() - startedAt }),
	});

	return {
		role: "toolResult",
		toolCallId: toolCall.id,
		toolName: toolCall.name,
		content: result.content,
		details: result.details,
		isError: true,
		timestamp: Date.now(),
	};
}
