/**
 * [WHO]: registerTaskCenter() registers the local /tasks hierarchy, messages and owner actions
 * [FROM]: ExtensionAPI supervision task sources and the existing session task store
 * [TO]: Task extension entry
 * [HERE]: extensions/builtin/task/task-center.ts - display and dispatch, no workflow state
 */
import type { ExtensionAPI, ExtensionContext } from "../../../core/extensions-host/types.js";
import { listTasks } from "./task-store.js";

type Row = Awaited<ReturnType<NonNullable<ExtensionAPI["supervision"]>["localTasks"]>>[number];
const printable = (text: string) => text.replace(/[\u0000-\u0009\u000b-\u001f\u007f-\u009f]/g, " ");
const oneLine = (text: string) => printable(text).replaceAll("\n", " ").slice(0, 120);
const messageModes = ["steer", "followUp", "notify"] as const;

function metrics(row: Row): string {
  return [row.model && oneLine(row.model), row.elapsedMs != null && `${Math.ceil(row.elapsedMs / 1000)}s`,
    row.tokens != null && `${row.tokens} tokens`, row.cost != null && `$${row.cost.toFixed(4)}`].filter(Boolean).join(" · ");
}

function hierarchy(rows: Row[]) {
  const group = new Map<string | undefined, Row[]>();
  const seen = new Set<string>();
  const ordered: Row[] = [];
  const labels: string[] = [];
  const rank = (row: Row) => /wait|block|approval|paused|needs|unavailable|error|failed|input_required/i.test(row.status) ? 0
    : /done|complete|stopped|idle/.test(row.status) ? 2 : 1;
  for (const row of rows.slice().sort((a, b) => rank(a) - rank(b))) {
    const list = group.get(row.parentId) ?? [];
    list.push(row);
    group.set(row.parentId, list);
  }
  const visit = (row: Row, depth: number) => {
    if (seen.has(row.id)) return;
    seen.add(row.id);
    ordered.push(row);
    const prefix = depth ? "  ".repeat(Math.min(10, depth - 1)) + "└─ " : "";
    labels.push(`${prefix}${oneLine(row.id)}  [${oneLine(row.status)}]  ${oneLine(row.title)}  ${metrics(row)}`.trimEnd());
    if (depth < 32) for (const child of group.get(row.id) ?? []) visit(child, depth + 1);
  };
  for (const row of group.get(undefined) ?? []) visit(row, 0);
  for (const row of rows) visit(row, 0);
  return { ordered, labels };
}

export function registerTaskCenter(api: ExtensionAPI, listId: (ctx: ExtensionContext) => string): void {
  const registry = api.supervision;
  if (!registry?.registerTaskSource) return;
  registry.registerTaskSource("task", async ctx =>
    (await listTasks(ctx.agentDir, listId(ctx))).map(task => ({
      id: task.id, title: task.subject, status: task.status, detail: task.description,
    })));
  api.on?.("session_ready", async (_, ctx) => {
    if (!ctx.hasUI) return;
    const session = ctx.sessionManager.getSessionId();
    const rows = await registry.localTasks(undefined, ["subagent", "mcp"]);
    const pending = rows.filter(row => row.actions?.resume &&
      (row.status === "awaiting recovery" || row.status === "working" || row.status === "input_required"));
    if (pending.length && session === ctx.sessionManager.getSessionId()) {
      ctx.ui.notify(`Saved work available to inspect in /tasks (${pending.length}). Nothing was replayed.`, "info");
    }
  });
  api.registerCommand("tasks", {
    description: "Inspect, message or control a task: /tasks [list | owner/id [action [message]]]",
    async handler(args, ctx) {
      const [, key, action, body] = args.trim().match(/^(\S+)(?:\s+(\S+)(?:\s+([\s\S]*))?)?$/) ?? [];
      const session = ctx.sessionManager.getSessionId();
      const { ordered: tasks, labels } = hierarchy(await registry.localTasks(ctx));
      if (!tasks.length) return ctx.ui.notify("No tasks in this workspace.", "info");
      if (key === "list" || (!key && !ctx.hasUI)) return ctx.ui.notify(labels.join("\n"), "info");
      let index = tasks.findIndex(row => row.id === key);
      if (!key) {
        const choice = await ctx.ui.select("Tasks · select a task to inspect or control", labels);
        if (!choice) return;
        index = labels.indexOf(choice);
      }
      const initial = tasks[index];
      if (!initial) return ctx.ui.notify("Usage: /tasks [list | owner/id [action [message]]]", "warning");
      const actions = [...new Set(["inspect", ...(initial.output ? ["tail"] : []),
        ...(initial.send ? messageModes : []), ...Object.keys(initial.actions ?? {})])];
      const selected = action ?? (!key && actions.length > 1
        ? await ctx.ui.select(labels[index]!, actions) : "inspect");
      if (!selected) return;
      const mode = messageModes.find(name => name === selected);
      if (body && !mode) return ctx.ui.notify("Only message actions accept text.", "warning");
      let message: string | undefined = body;
      if (initial.send && mode && !message) {
        if (!ctx.hasUI) return ctx.ui.notify("Provide message text after the action.", "warning");
        message = await ctx.ui.input(`${mode} · ${oneLine(initial.title)}`);
        if (!message) return;
      }
      // A task can finish or change owners while a picker is open.
      const current = (await registry.localTasks(ctx)).find(row => row.id === initial.id);
      if (!current || session !== ctx.sessionManager.getSessionId() || current.title !== initial.title) {
        return ctx.ui.notify("Task changed. Open /tasks again.", "warning");
      }
      if (mode && message && initial.send && current.send) {
        const receipt = await current.send(mode, message);
        return ctx.ui.notify(`${mode} ${receipt.id} · ${receipt.status}`, "info");
      }
      if (selected === "tail" && initial.output && current.output) {
        return ctx.ui.notify(printable(current.output()) || "(No output yet)", "info");
      }
      if (current.actions && Object.hasOwn(current.actions, selected) && actions.includes(selected)) {
        const run = current.actions[selected as keyof typeof current.actions];
        if (run) { await run(); return; }
      }
      if (selected !== "inspect") return ctx.ui.notify("Action unavailable for this task.", "warning");
      ctx.ui.notify(printable([`${current.id} · ${current.status}`, current.title, metrics(current), current.detail,
        `Actions: ${actions.join(", ")}`].filter(Boolean).join("\n")), "info");
    },
  });
}
