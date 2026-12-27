/**
 * [WHO]: bindTaskSupervision projects owned child and shell tasks into the local host
 * [FROM]: Extension supervision contract, BackgroundShells and LiveAgents
 * [TO]: AgentSession runtime assembly
 * [HERE]: core/runtime/task-supervision.ts - no bridge or command exposure
 */
import type { SessionSupervision, TaskRow } from "../extensions-host/supervision.js";
import type { ExtensionContext } from "../extensions-host/types.js";
import type { BackgroundShells } from "../tools/background-shells.js";
import type { LiveAgents } from "../sub-agent/live-agents.js";

export function bindTaskSupervision(
  host: SessionSupervision | undefined,
  owner: Pick<ExtensionContext, "agentDir" | "cwd" | "sessionManager">,
  shells: BackgroundShells, agents?: LiveAgents,
): void {
  host?.bindRuntimeTasks(ctx => {
    if (ctx.sessionManager !== owner.sessionManager || ctx.agentDir !== owner.agentDir || ctx.cwd !== owner.cwd) return [];
    const rows: TaskRow[] = [];
    for (const { id, parentId, stop, ...child } of agents?.tasks() ?? []) {
      rows.push({ ...child, id: "agent/" + id, parentId: parentId && "agent/" + parentId,
        actions: stop ? { stop } : undefined });
    }
    for (const task of shells.list()) {
      const { id, title, status, exitCode } = task;
      rows.push({
        id: "shell/" + id, title, status, exitCode,
        detail: [task.outputPath, exitCode !== null && `Exit code: ${exitCode}`].filter(Boolean).join("\n"),
        elapsedMs: (task.endTime ?? Date.now()) - task.startTime,
        output: () => {
          const text = shells.output(id);
          if (text === null) throw new Error("Shell task is no longer available");
          return text;
        },
        actions: status === "running" ? { stop: () => {
          if (!shells.stop(id)) throw new Error("Shell task is no longer running");
        } } : undefined,
      });
    }
    return rows;
  });
}
