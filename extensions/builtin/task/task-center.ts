/**
 * [WHO]: registerTaskCenter() registers the local /tasks picker and explicit actions
 * [FROM]: ExtensionAPI supervision task sources and the existing session task store
 * [TO]: Task extension entry
 * [HERE]: extensions/builtin/task/task-center.ts - display and dispatch, no workflow state
 */
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions-host/types.js";
import { listTasks } from "./task-store.js";

const oneLine = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 120);

export function registerTaskCenter(api: ExtensionAPI, listId: (ctx: ExtensionContext) => string): void {
  const registry = api.supervision;
  if (!registry?.registerTaskSource) return;
  registry.registerTaskSource("task", async ctx =>
    (await listTasks(ctx.agentDir, listId(ctx))).map(task => ({
      id: task.id, title: task.subject, status: task.status, detail: task.description,
    })));
  api.registerCommand("tasks", {
    description: "Inspect tasks or run an owner action: /tasks [list | owner/id [action]]",
    async handler(args, ctx) {
      const [key, action, ...extra] = args.trim().split(/\s+/);
      const session = ctx.sessionManager.getSessionId();
      const tasks = await registry.localTasks(ctx);
      const labels = tasks.map(row => `${row.id}  [${row.status}]  ${oneLine(row.title)}`);
      if (!tasks.length) return ctx.ui.notify("No tasks in this workspace.", "info");
      if (key === "list" || (!key && !ctx.hasUI)) return ctx.ui.notify(labels.join("\n"), "info");
      let index = tasks.findIndex(row => row.id === key);
      if (!key) {
        const choice = await ctx.ui.select("Tasks · select a task to inspect or control", labels);
        if (!choice) return;
        index = labels.indexOf(choice);
      }
      const initial = tasks[index];
      if (!initial || extra.length) return ctx.ui.notify("Usage: /tasks [list | owner/id [action]]", "warning");
      const actions = [...new Set(["inspect", ...Object.keys(initial.actions ?? {})])];
      const selected = action ?? (!key && actions.length > 1
        ? await ctx.ui.select(labels[index]!, actions) : "inspect");
      if (!selected) return;
      // A task can finish or change owners while a picker is open.
      const current = (await registry.localTasks(ctx)).find(row => row.id === initial.id);
      if (!current || session !== ctx.sessionManager.getSessionId() || current.title !== initial.title) {
        return ctx.ui.notify("Task changed. Open /tasks again.", "warning");
      }
      if (current.actions && Object.hasOwn(current.actions, selected) && actions.includes(selected)) {
        const run = current.actions[selected as keyof typeof current.actions];
        if (run) { await run(); return; }
      }
      if (selected !== "inspect") return ctx.ui.notify("Action unavailable for this task.", "warning");
      ctx.ui.notify([`${current.id} · ${current.status}`, current.title, current.detail,
        `Actions: ${actions.join(", ")}`].filter(Boolean).join("\n"), "info");
    },
  });
}
