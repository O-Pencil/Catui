/**
 * Structured-adaptive tool orchestration for the selectable structured loop.
 * Batches concurrency-safe tools, keeps stateful tools serial, and returns
 * ordered tool_result messages matching assistant tool_use order.
 * [WHO]: StructuredAdaptiveToolCall, StructuredAdaptiveToolRunResult, runStructuredAdaptiveTools, runToolBatch, resolveMaxToolConcurrency, buildToolMap, partitionStructuredAdaptiveToolCalls, isStructuredAdaptiveToolCallConcurrencySafe, resolveStructuredAdaptiveToolInterruptBehavior, runStructuredAdaptiveToolUse, extractApprovalRequired
 * [FROM]: AI schema validation, local tool contracts and the shared tool execution lifecycle
 * [TO]: Consumed by core/lib/agent-core/src/agent-loop.ts, core/lib/agent-core/src/index.ts, core/lib/agent-core/src/structured-adaptive-streaming-tool-executor.ts
 * [HERE]: core/lib/agent-core/src/structured-adaptive-tool-orchestration.ts - owned by core/lib/agent-core/AGENT.md
 */


import {
	type AssistantMessage,
	type ToolResultMessage,
} from "@catui/ai/types";
import { EventStream } from "@catui/ai/events";
import { validateToolArguments } from "@catui/ai/schema";
import { executeToolUse, extractPermissionDenials, skipToolCall } from "./agent-loop-tool-execution.js";
import type {
	AgentEvent,
	AgentLoopConfig,
	AgentMessage,
	AgentTool,
	AgentToolPermissionDenial,
} from "./types.js";

const DEFAULT_SAFE_TOOL_NAMES = new Set([
	"read",
	"find",
	"grep",
	"ls",
	"source",
	"time",
	"web_search",
	"web_fetch",
	"CronList",
]);
const DEFAULT_MAX_TOOL_CONCURRENCY = 10;
const MAX_TOOL_CONCURRENCY_ENV = "CATUI_MAX_TOOL_USE_CONCURRENCY";
const LEGACY_MAX_TOOL_CONCURRENCY_ENV = "NANOPENCIL_MAX_TOOL_USE_CONCURRENCY";

export type StructuredAdaptiveToolCall = Extract<AssistantMessage["content"][number], { type: "toolCall" }>;

export interface StructuredAdaptiveToolRunResult {
	toolResults: ToolResultMessage[];
	contextMessages: AgentMessage[];
	steeringMessages?: AgentMessage[];
	permissionDenials: AgentToolPermissionDenial[];
	approvalRequired?: { checkpointId: string; policyId?: string; toolCallId: string };
}

interface StructuredAdaptiveToolUseResult {
	toolResult: ToolResultMessage;
	contextMessages: AgentMessage[];
}

export async function runStructuredAdaptiveTools(
	toolCalls: StructuredAdaptiveToolCall[],
	tools: AgentTool<any>[] | undefined,
	signal: AbortSignal | undefined,
	stream: EventStream<AgentEvent, AgentMessage[]>,
	getSteeringMessages?: AgentLoopConfig["getSteeringMessages"],
	maxConcurrency?: number,
	canUseTool?: AgentLoopConfig["canUseTool"],
	toolPolicies?: AgentLoopConfig["toolPolicies"],
	checkpointStore?: AgentLoopConfig["checkpointStore"],
	checkpointTtlMs?: number,
	sessionId?: string,
	messageCount = 0,
): Promise<StructuredAdaptiveToolRunResult> {
	const results: ToolResultMessage[] = [];
	const contextMessages: AgentMessage[] = [];
	const permissionDenials: AgentToolPermissionDenial[] = [];
	const toolByName = buildToolMap(tools);
	const run = (call: StructuredAdaptiveToolCall) =>
		runStructuredAdaptiveToolUse(
			call, toolByName.get(call.name), signal, stream, canUseTool, toolPolicies,
			checkpointStore, checkpointTtlMs, sessionId, messageCount,
		);
	if (toolPolicies?.some((policy) => policy.mayPause !== false)) {
		for (const toolCall of toolCalls) {
			const use = await run(toolCall);
			const approval = extractApprovalRequired(use.toolResult);
			if (approval) return { toolResults: results, contextMessages, permissionDenials, approvalRequired: approval };
			results.push(use.toolResult);
			contextMessages.push(...use.contextMessages);
			permissionDenials.push(...extractPermissionDenials([use.toolResult]));
		}
		return { toolResults: results, contextMessages, permissionDenials };
	}
	const batches = partitionStructuredAdaptiveToolCalls(toolCalls, toolByName);

	let consumed = 0;
	for (const batch of batches) {
		const batchUses = await runToolBatch(batch, run, maxConcurrency);
		const batchResults = batchUses.map((use) => use.toolResult);
		results.push(...batchResults);
		contextMessages.push(...batchUses.flatMap((use) => use.contextMessages));
		permissionDenials.push(...extractPermissionDenials(batchResults));
		consumed += batch.length;

		if (getSteeringMessages) {
			const steering = await getSteeringMessages();
			if (steering.length > 0) {
				for (const skipped of toolCalls.slice(consumed)) {
					results.push(skipToolCall(skipped, stream, undefined, {}, Date.now()));
				}
				return { toolResults: results, contextMessages, steeringMessages: steering, permissionDenials };
			}
		}
	}

	return { toolResults: results, contextMessages, permissionDenials };
}

export async function runToolBatch<T, TResult>(
	items: T[],
	run: (item: T) => Promise<TResult>,
	maxConcurrency: number | undefined,
): Promise<TResult[]> {
	const limit = resolveMaxToolConcurrency(maxConcurrency);
	const results: TResult[] = new Array(items.length);
	let nextIndex = 0;

	async function worker(): Promise<void> {
		while (nextIndex < items.length) {
			const index = nextIndex;
			nextIndex += 1;
			results[index] = await run(items[index]!);
		}
	}

	const workerCount = Math.min(limit, items.length);
	await Promise.all(Array.from({ length: workerCount }, () => worker()));
	return results;
}

export function resolveMaxToolConcurrency(maxConcurrency: number | undefined): number {
	if (maxConcurrency !== undefined) {
		return Math.max(1, Math.floor(maxConcurrency || DEFAULT_MAX_TOOL_CONCURRENCY));
	}
	const raw =
		typeof process !== "undefined"
			? process.env[MAX_TOOL_CONCURRENCY_ENV] ?? process.env[LEGACY_MAX_TOOL_CONCURRENCY_ENV]
			: undefined;
	const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
	if (Number.isFinite(parsed) && parsed > 0) {
		return Math.floor(parsed);
	}
	return DEFAULT_MAX_TOOL_CONCURRENCY;
}

export function buildToolMap(tools: AgentTool<any>[] | undefined): Map<string, AgentTool<any>> {
	const toolByName = new Map<string, AgentTool<any>>();
	for (const tool of tools ?? []) {
		toolByName.set(tool.name, tool);
		for (const alias of tool.aliases ?? []) {
			if (!toolByName.has(alias)) {
				toolByName.set(alias, tool);
			}
		}
	}
	return toolByName;
}

export function partitionStructuredAdaptiveToolCalls(
	toolCalls: StructuredAdaptiveToolCall[],
	toolByName: Map<string, AgentTool<any>>,
): StructuredAdaptiveToolCall[][] {
	const batches: StructuredAdaptiveToolCall[][] = [];
	let safeBatch: StructuredAdaptiveToolCall[] = [];

	for (const toolCall of toolCalls) {
		const tool = toolByName.get(toolCall.name);
		if (isStructuredAdaptiveToolCallConcurrencySafe(toolCall, tool)) {
			safeBatch.push(toolCall);
			continue;
		}

		if (safeBatch.length > 0) {
			batches.push(safeBatch);
			safeBatch = [];
		}
		batches.push([toolCall]);
	}

	if (safeBatch.length > 0) {
		batches.push(safeBatch);
	}

	return batches;
}

export function isStructuredAdaptiveToolCallConcurrencySafe(
	toolCall: StructuredAdaptiveToolCall,
	tool: AgentTool<any> | undefined,
): boolean {
	if (!tool) return DEFAULT_SAFE_TOOL_NAMES.has(toolCall.name);
	const safety = tool.isConcurrencySafe;
	if (typeof safety === "function") {
		try {
			return safety(validateToolArguments(tool, toolCall));
		} catch {
			return false;
		}
	}
	return safety ?? DEFAULT_SAFE_TOOL_NAMES.has(toolCall.name);
}

export function resolveStructuredAdaptiveToolInterruptBehavior(
	toolCall: StructuredAdaptiveToolCall,
	tool: AgentTool<any> | undefined,
): "cancel" | "block" {
	if (!tool) return "block";
	const behavior = tool?.interruptBehavior;
	if (typeof behavior === "function") {
		try {
			return behavior(validateToolArguments(tool, toolCall));
		} catch {
			return "block";
		}
	}
	return behavior ?? "block";
}

export function runStructuredAdaptiveToolUse(
	toolCall: StructuredAdaptiveToolCall,
	tool: AgentTool<any> | undefined,
	signal: AbortSignal | undefined,
	stream: EventStream<AgentEvent, AgentMessage[]>,
	canUseTool?: AgentLoopConfig["canUseTool"],
	toolPolicies?: AgentLoopConfig["toolPolicies"],
	checkpointStore?: AgentLoopConfig["checkpointStore"],
	checkpointTtlMs?: number,
	sessionId?: string,
	messageCount = 0,
): Promise<StructuredAdaptiveToolUseResult> {
	return executeToolUse(toolCall, tool, {
		signal, stream, canUseTool, toolPolicies, checkpointStore, checkpointTtlMs, sessionId,
		conversationBoundary: { messageCount },
	});
}

export function extractApprovalRequired(result: ToolResultMessage): { checkpointId: string; policyId?: string; toolCallId: string } | undefined {
	if (!result.details || typeof result.details !== "object") return undefined;
	const details = result.details as { errorType?: unknown; checkpointId?: unknown; policyId?: unknown };
	if (details.errorType !== "approval_required" || typeof details.checkpointId !== "string") return undefined;
	return {
		checkpointId: details.checkpointId,
		policyId: typeof details.policyId === "string" ? details.policyId : undefined,
		toolCallId: result.toolCallId,
	};
}
