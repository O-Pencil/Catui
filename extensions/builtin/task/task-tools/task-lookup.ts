/**
 * [WHO]: Local task summary lines and session-scoped shell or agent lookup
 * [FROM]: Existing task and extension supervision contracts
 * [TO]: TaskGet, TaskOutput and TaskStop
 * [HERE]: extensions/builtin/task/task-tools/task-lookup.ts - no caching across polls
 */
import type { ExtensionAPI, ExtensionContext } from "../../../../core/extensions-host/types.js";
import type { Task } from "../task-types.js";

export function taskSummaryLines(task: Task): string[] {
	const lines = [`Task #${task.id}: ${task.subject}`, `Status: ${task.status}`, `Description: ${task.description}`];
	if (task.owner) lines.push(`Owner: ${task.owner}`);
	if (task.activeForm) lines.push(`Active form: ${task.activeForm}`);
	return lines;
}

export function lookupRuntimeTask(supervision: ExtensionAPI["supervision"], ctx: ExtensionContext, id: string) {
	return supervision?.runtimeTask(ctx, "shell/" + id) ?? supervision?.runtimeTask(ctx, "agent/" + id);
}
