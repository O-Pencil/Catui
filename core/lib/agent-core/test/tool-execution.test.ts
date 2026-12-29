/**
 * [WHO]: Compatibility checks for tool execution, policy ordering and streamed denial handling
 * [FROM]: Agent-core orchestration, checkpoint, streaming executor and AI stream fixtures
 * [TO]: Agent-core offline Vitest suite
 * [HERE]: core/lib/agent-core/test/tool-execution.test.ts
 */
import { EventStream } from "@catui/ai/events";
import { Type } from "@catui/ai/schema";
import type { ToolCall } from "@catui/ai/types";
import { expect, it } from "vitest";
import { InMemoryCheckpointStore } from "../src/run-checkpoint.js";
import { StructuredAdaptiveStreamingToolExecutor } from "../src/structured-adaptive-streaming-tool-executor.js";
import { runStructuredAdaptiveTools } from "../src/structured-adaptive-tool-orchestration.js";
import type { AgentEvent, AgentMessage, AgentTool } from "../src/types.js";

const parameters = Type.Object({ value: Type.String() });
const call = (id: string): ToolCall => ({ type: "toolCall", id, name: "alias", arguments: { value: id } });
const stream = () => new EventStream<AgentEvent, AgentMessage[]>(() => false, () => []);

const tool: AgentTool<typeof parameters> = {
	name: "example", aliases: ["alias"], label: "example", description: "test", parameters,
	maxResultSizeChars: 2,
	async execute(id, input, _signal, update) {
		const result = { content: [{ type: "text" as const, text: input.value }], details: { id } };
		update?.(result);
		return result;
	},
};

it.each([true, false])("keeps raw inputs, transformed execution, truncation and events ordered (mayPause %s)", async mayPause => {
	const events = stream();
	const run = await runStructuredAdaptiveTools([call("raw")], [tool], undefined, events, undefined, 1,
		({ input, rawInput }) => {
			expect(rawInput).toEqual({ value: "raw" });
			expect(input).toEqual({ value: "changed" });
			return { decision: "allow" };
		},
		[{ id: "transform", mayPause, beforeTool: () => ({ decision: "allow", input: { value: "changed" } }) }],
	);
	events.end([]);
	const emitted: AgentEvent[] = [];
	for await (const event of events) emitted.push(event);
	expect(emitted.map(event => event.type)).toEqual(["tool_execution_start", "tool_execution_update", "tool_execution_end"]);
	expect(emitted[1]).toMatchObject({ args: { value: "raw" }, partialResult: { content: [{ text: "changed" }] } });
	expect(run.toolResults[0]).toMatchObject({
		toolName: "alias", isError: false, content: [{ text: "ch\n\n[Tool result truncated to 2 characters.]" }],
	});
});

it("keeps the compatibility checkpoint boundary and leaves paused siblings pending", async () => {
	const store = new InMemoryCheckpointStore();
	const run = await runStructuredAdaptiveTools(
		[call("pause"), call("later")], [tool], undefined, stream(), undefined, 2, undefined,
		[{ id: "review", beforeTool: () => ({ decision: "pause", reason: "check" }) }], store, undefined, "session", 7,
	);
	expect(run.toolResults).toEqual([]);
	expect(run.approvalRequired).toMatchObject({ toolCallId: "pause", policyId: "review" });
	const checkpoint = await store.consume(run.approvalRequired!.checkpointId);
	expect(checkpoint?.conversationBoundary).toStrictEqual({ messageCount: 7 });
});

it("pairs streamed denials with deferred discards in request order", async () => {
	const executor = new StructuredAdaptiveStreamingToolExecutor([tool], undefined, stream(), 1,
		() => ({ decision: "deny", reason: " blocked " }),
	);
	executor.addTool(call("denied"));
	executor.addTool(call("queued"));
	const run = await executor.discardAndDrain("cancelled");
	expect(run.permissionDenials).toEqual([{ toolName: "alias", toolCallId: "denied", reason: "blocked" }]);
	expect(run.toolResults).toMatchObject([
		{ toolCallId: "denied", details: { errorType: "permission_denied" } },
		{ toolCallId: "queued", details: { errorType: "streaming_tool_discarded", reason: "cancelled" } },
	]);
});
