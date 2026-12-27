/**
 * [WHO]: ToolExposure projects authorized, active tool schemas for each model request
 * [FROM]: Agent policy result events and the provider-independent tool contract
 * [TO]: SDK stream composition, AgentSession search and context reporting
 * [HERE]: core/runtime/tool-exposure.ts - local discovery never changes execution grants
 */
import type { AgentToolPolicy } from "@catui/agent-core";
import type { Context, Tool } from "@catui/ai/types";

export type ToolLoading = "auto" | "eager" | "deferred";

const primary = new Set(["read", "grep", "find", "ls", "time", "edit", "write", "bash", "ToolSearch"]);
const sizes = new WeakMap<Tool, number>();
function bytes(tool: Tool): number {
  const previous = sizes.get(tool);
  if (previous !== undefined) return previous;
  const { name, description, parameters } = tool;
  const length = Buffer.byteLength(JSON.stringify({ name, description, parameters }));
  sizes.set(tool, length);
  return length;
}

export class ToolExposure implements AgentToolPolicy {
  readonly id = "runtime:search";
  readonly mayPause = false;
  private readonly selected = new Set<string>();
  constructor(readonly mode: ToolLoading, private readonly allow?: string[], private readonly deny?: string[]) {}

  reset(): void { this.selected.clear(); }

  permits(name: string): boolean {
    if ((name === "Task" || name === "Agent") && (this.deny?.includes("Agent") || this.deny?.includes("Task"))) return false;
    return (!this.allow || this.allow.includes(name)) && !this.deny?.includes(name);
  }

  readonly afterTool: NonNullable<AgentToolPolicy["afterTool"]> = event => {
    if (event.isError || (event.toolName !== "ToolSearch" && event.toolName !== "mcp_connect")) return;
    const matches = (event.result.details as { matches?: unknown } | undefined)?.matches;
    if (!Array.isArray(matches)) return;
    for (const name of matches) {
      if (typeof name === "string" && this.permits(name)) this.selected.add(name);
    }
  };

  project(tools: Tool[], window: number) {
    const allowed = tools.filter(tool => this.permits(tool.name));
    const hasAlias = allowed.some(tool => tool.name === "Agent" &&
      "aliases" in tool && Array.isArray(tool.aliases) && tool.aliases.includes("Task"));
    const unique = hasAlias ? allowed.filter(tool => tool.name !== "Task") : allowed;
    const size = unique.reduce((n, tool) => n + bytes(tool), 0);
    // Estimate 4 bytes/token, at most 15% of the window and 48 KiB upfront.
    const budget = Math.min(49152, window * 0.6);
    const defer = unique.some(t => t.name === "ToolSearch") &&
      (this.mode === "deferred" || (this.mode === "auto" && size > budget));
    const loaded = (tool: Tool) => primary.has(tool.name) || tool.name === "mcp_connect" || this.selected.has(tool.name) ||
      (hasAlias && tool.name === "Agent" && this.selected.has("Task"));
    const visible = defer ? unique.filter(loaded) : unique;
    const hidden = defer ? unique.filter(t => !loaded(t)) : [];
    // Bound catalog overhead. Search can also find tools omitted from this hint.
    const hint = hidden.length ? `\nUse ToolSearch to load extra tools. Search by keyword or select:name. Available examples: ${hidden.slice(0, 40).map(t => t.name).join(", ").slice(0, 850)}.` : "";
    return {
      visible, hint, deferred: hidden.length,
      toolTokens: Math.ceil(visible.reduce((n, tool) => n + bytes(tool), 0) / 4),
    };
  }

  forRequest(context: Context, window: number): Context {
    if (!context.tools?.length) return context;
    const { visible, hint } = this.project(context.tools, window);
    return {
      ...context, tools: visible,
      systemPrompt: hint ? (context.systemPrompt ?? "") + hint : context.systemPrompt,
    };
  }
}
