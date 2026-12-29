/**
 * [WHO]: TaskStop marks a CRUD task completed or stops an owned shell or agent
 * [FROM]: TypeBox, agent and TUI types, theme, task store and task-lookup for session supervision
 * [TO]: Consumed by task extension via registerTool()
 * [HERE]: extensions/builtin/task/task-tools/task-stop-tool.ts
 */

import { Type } from "@sinclair/typebox";
import type { Static } from "@sinclair/typebox";
import type { AgentToolResult } from "@catui/agent-core";
import type { ExtensionAPI, ExtensionContext } from "../../../../core/extensions-host/types.js";
import { Container, Text, type Component } from "@catui/tui";
import type { Theme } from "../../../../core/theme-contract.js";
import { getTask, updateTask } from "../task-store.js";
import { lookupRuntimeTask } from "./task-lookup.js";

const taskStopSchema = Type.Object({
	task_id: Type.String({ description: "The ID of the task to stop/complete" }),
});

export type TaskStopInput = Static<typeof taskStopSchema>;

export function createTaskStopTool(resolveTaskListId: (ctx: ExtensionContext) => string, supervision?: ExtensionAPI["supervision"]) {
	return {
		name: "TaskStop",
		label: "Stop Task",
		description:
			"Complete a task or stop a running shell or child agent in this session.",
		aliases: ["KillShell"],
		parameters: taskStopSchema,

		renderCall: (args: unknown, theme: Theme): Component => {
			const a = args as TaskStopInput;
			const container = new Container();
			container.addChild(new Text(theme.fg("toolTitle", theme.bold("TaskStop")), 0, 0));
			container.addChild(new Text(theme.fg("muted", "  Stopping task #") + theme.fg("text", a.task_id ?? "?"), 0, 0));
			return container;
		},

		renderResult: (result: AgentToolResult<unknown>, _opts: { expanded: boolean; isPartial: boolean }, theme: Theme): Component => {
			const container = new Container();
			const details = result.details as { success?: boolean; task_id?: string; message?: string; error?: string } | undefined;
			if (details?.error) {
				container.addChild(new Text(theme.fg("error", "  " + details.error), 0, 0));
			} else if (details?.success) {
				container.addChild(
					new Text(theme.fg("success", "  Task #") + theme.fg("text", details.task_id ?? "?") + theme.fg("success", " stopped"), 0, 0),
				);
			} else {
				const textOut = result.content?.filter((c) => c.type === "text").map((c) => c.type === "text" ? c.text : "").join("\n");
				if (textOut) container.addChild(new Text(theme.fg("toolOutput", textOut), 0, 0));
			}
			return container;
		},

		guidance: `- Stops a running background task by its ID
- Takes a task_id parameter identifying the task to stop
- Returns a success or failure status
- Use this tool when you need to terminate a long-running task`,

		async execute(
			_toolCallId: string,
			params: TaskStopInput,
			_signal: AbortSignal | undefined,
			_onUpdate: undefined,
			ctx: ExtensionContext,
		): Promise<AgentToolResult<unknown>> {
			try {
				const taskListId = resolveTaskListId(ctx);
				const task = await getTask(ctx.agentDir, taskListId, params.task_id);
				if (!task) {
					const bgTask = lookupRuntimeTask(supervision, ctx, params.task_id);
					if (bgTask) {
						if (!bgTask.actions?.stop) {
							return {
								content: [{ type: "text", text: `Background task ${params.task_id} is already ${bgTask.status}` }],
								details: { success: false, task_id: params.task_id, message: `Already ${bgTask.status}` },
							};
						}
						await bgTask.actions.stop();
						return {
							content: [{ type: "text", text: `Requested stop for task: ${params.task_id}` }],
							details: { success: true, task_id: params.task_id, task_type: bgTask.output ? "background_shell" : "agent" },
						};
					}
					return {
						content: [{ type: "text", text: `No task found with ID: ${params.task_id}` }],
						details: { success: false, task_id: params.task_id, error: "Task not found" },
					};
				}

				if (task.status === "completed") {
					return {
						content: [{ type: "text", text: `Task #${params.task_id} is already completed` }],
						details: { success: true, task_id: params.task_id, message: "Already completed" },
					};
				}

				await updateTask(ctx.agentDir, taskListId, params.task_id, {
					status: "completed",
				});

				return {
					content: [
						{
							type: "text",
							text: `Successfully stopped task: ${params.task_id} (${task.subject})`,
						},
					],
					details: {
						message: `Successfully stopped task: ${params.task_id} (${task.subject})`,
						task_id: params.task_id,
						task_type: "task",
						command: task.subject,
					},
				};
			} catch (error) {
				const message = error instanceof Error ? error.message : String(error);
				return {
					content: [{ type: "text", text: `Error: ${message}` }],
					details: { success: false, task_id: params.task_id, error: message },
				};
			}
		},
	};
}
