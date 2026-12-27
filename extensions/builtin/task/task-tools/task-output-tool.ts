/**
 * [WHO]: TaskOutput retrieves CRUD details and scoped live or finished job output
 * [FROM]: Extension supervision capability, task store and abortable timers
 * [TO]: Consumed by task extension via registerTool()
 * [HERE]: extensions/builtin/task/task-tools/task-output-tool.ts
 *
 * Supports both CRUD tasks (state-managed) and background bash tasks.
 * Background shells return a bounded tail while the full log flushes asynchronously.
 * block=true polls until completion (up to timeout ms).
 */

import { Type } from "@sinclair/typebox";
import type { Static } from "@sinclair/typebox";
import type { AgentToolResult } from "@catui/agent-core";
import type { ExtensionAPI, ExtensionContext } from "../../../../core/extensions-host/types.js";
import { getTask, getTaskListId } from "../task-store.js";
import { setTimeout as sleep } from "node:timers/promises";

const taskOutputSchema = Type.Object({
	task_id: Type.String({ description: "The task ID to get output from" }),
	block: Type.Optional(
		Type.Boolean({
			description: "Whether to wait for task completion (default: true)",
			default: true,
		}),
	),
	timeout: Type.Optional(
		Type.Number({
			description: "Max wait time in ms when blocking (default: 30000)",
			default: 30000,
			minimum: 0,
			maximum: 600000,
		}),
	),
});

export type TaskOutputInput = Static<typeof taskOutputSchema>;

export function createTaskOutputTool(resolveTaskListId: (ctx: ExtensionContext) => string = () => getTaskListId(),
	supervision?: ExtensionAPI["supervision"]) {
	return {
		name: "TaskOutput",
		label: "Task Output",
		description:
			"Retrieve the current state and output of a task. Supports both state-managed tasks and background shell processes.",
		parameters: taskOutputSchema,

		guidance: `Retrieves output from a running or completed task (background shell, agent, or state-managed task).

- Takes a task_id parameter identifying the task
- Returns the task output along with status information
- Use block=true (default) to wait for task completion
- Use block=false for non-blocking check of current status
- Background shell task IDs are returned when using run_in_background=true in Bash
- State-managed task IDs are returned by TaskCreate/TaskList`,

		async execute(
			_toolCallId: string,
			params: TaskOutputInput,
			_signal: AbortSignal | undefined,
			_onUpdate: undefined,
			ctx: ExtensionContext,
		): Promise<AgentToolResult<unknown>> {
			const taskListId = resolveTaskListId(ctx);
			const shouldBlock = params.block !== false;
			const timeout = params.timeout ?? 30000;

			// 1. Try CRUD task store first
			const task = await getTask(ctx.agentDir, taskListId, params.task_id);
			if (task) {
				const isComplete = task.status === "completed";
				return {
					content: [
						{
							type: "text",
							text: [
								`Task #${task.id}: ${task.subject}`,
								`Status: ${task.status}`,
								`Description: ${task.description}`,
								task.owner ? `Owner: ${task.owner}` : null,
								task.activeForm ? `Active form: ${task.activeForm}` : null,
							]
								.filter(Boolean)
								.join("\n"),
						},
					],
					details: {
						retrieval_status: isComplete ? "success" : task.status === "in_progress" ? "not_ready" : "success",
						task: {
							task_id: task.id,
							task_type: "task",
							status: task.status,
							description: task.description,
							output: task.description,
						},
					},
				};
			}

			// Refresh each snapshot and fail closed if the session changed during the wait.
			const lookup = () => supervision?.runtimeTask(ctx, "shell/" + params.task_id) ??
				supervision?.runtimeTask(ctx, "agent/" + params.task_id);
			let bgTask = lookup();
			const busy = () => !!bgTask && ["starting", "running", "stopping"].includes(bgTask.status);
			const deadline = Date.now() + timeout;
			while (shouldBlock && busy() && Date.now() < deadline) {
				await sleep(Math.min(250, deadline - Date.now()), undefined, { signal: _signal });
				bgTask = lookup();
			}
			if (!bgTask) {
				return {
					content: [{ type: "text", text: `No task found with ID: ${params.task_id}` }],
					details: { retrieval_status: "not_ready", task: null },
				};
			}

			const output = bgTask.output?.() ?? bgTask.detail;
			const isComplete = !busy();

			return {
				content: [
					{
						type: "text",
						text: [
							`Background task: ${params.task_id}`,
							`Status: ${bgTask.status}`,
							bgTask.exitCode != null ? `Exit code: ${bgTask.exitCode}` : null,
							output ? `\nOutput:\n${output}` : "(no output yet)",
						]
							.filter(Boolean)
							.join("\n"),
					},
				],
				details: {
					retrieval_status: isComplete ? "success" : "not_ready",
					task: {
						task_id: params.task_id,
						task_type: bgTask.output ? "background_shell" : "agent",
						status: bgTask.status,
						output: output ?? "",
						exit_code: bgTask.exitCode,
					},
				},
			};
		},
	};
}
