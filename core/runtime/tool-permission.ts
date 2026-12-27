/**
 * [WHO]: ToolPermission and ToolAccess constrain model and direct shell actions
 * [FROM]: Agent policy contracts, local tools and workspace path checks
 * [TO]: SDK session factory and AgentSession tool/approval binding
 * [HERE]: core/runtime/tool-permission.ts - explicit profiles only
 */
import type { AgentToolPolicy } from "@catui/agent-core";
import { realpathSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";
import { createWorkspaceWriteGuard, type ToolName } from "../tools/index.js";
import { resolveReadPath, resolveToCwd } from "../tools/path-utils.js";
import type { ExtensionUIContext } from "../extensions-host/types.js";
import type { FileApprovalRule } from "../platform/config/settings-manager.js";

export type ToolPermission = "read-only" | "workspace-write" | "ask";
const view: ToolName[] = ["read", "grep", "find", "ls", "time"];
const edit: ToolName[] = [...view, "edit", "write"];
const profiles: Record<ToolPermission, ToolName[]> = {
  "read-only": view,
  "workspace-write": edit,
  ask: [...edit, "bash"],
};

function matchesPath(pattern: string, path: string): boolean {
  if (!pattern || pattern.startsWith("/") || pattern.includes("\\") || pattern.split("/").some(p => p === ".." || p === ".")) return false;
  return pattern.endsWith("/") ? path.startsWith(pattern) : pattern === path;
}

/** Only trusted base tools are installed. There is no portable OS sandbox here. */
export class ToolAccess implements AgentToolPolicy {
  readonly id = "runtime:permission";
  readonly mayPause = false;
  readonly names: ToolName[];
  private ui?: ExtensionUIContext;
  private readonly checkPath: (path: string) => Promise<void>;
  private readonly checkWrite: (path: string) => Promise<void>;
  private pending = Promise.resolve();

  private rules: FileApprovalRule[] = [];
  setApprovalRules(rules: FileApprovalRule[]): void {
    if (!Array.isArray(rules)) throw new Error("Invalid file approval rules");
    const root = realpathSync(this.cwd);
    this.rules = rules.filter(rule => {
      if (!rule || typeof rule.workspace !== "string" || !isAbsolute(rule.workspace) ||
        typeof rule.path !== "string" || !matchesPath(rule.path, rule.path) ||
        !["edit", "write"].includes(rule.operation) || !["allow", "deny"].includes(rule.decision)) {
        throw new Error("Invalid file approval rule. Specify an absolute workspace, operation, relative path and decision.");
      }
      return rule.workspace === root;
    });
  }

  constructor(readonly profile: ToolPermission, private readonly cwd: string, selected?: readonly string[]) {
    if (!Object.hasOwn(profiles, profile)) throw new Error("Unknown permission profile");
    this.names = profiles[profile].filter(name => !selected || selected.includes(name));
    this.checkPath = createWorkspaceWriteGuard(cwd);
    this.checkWrite = createWorkspaceWriteGuard(cwd, true);
  }

  bind(ui: ExtensionUIContext | undefined): void {
    this.ui = (ui as { __nonInteractive?: boolean } | undefined)?.__nonInteractive ? undefined : ui;
  }

  private async approve(tool: string, value: string): Promise<boolean> {
    const ui = this.ui;
    if (!ui || this.profile !== "ask") return false;
    const decision = this.pending.then(() => ui === this.ui && ui.confirm(
      tool === "bash" ? "Allow unsandboxed shell command?" : `Allow ${tool} in this workspace?`,
      JSON.stringify(value),
    ));
    this.pending = decision.then(() => {}, () => {});
    return await decision === true && ui === this.ui;
  }

  async confirmShell(command: string): Promise<void> {
    if (!this.names.includes("bash") || !await this.approve("bash", command)) {
      throw new Error("Shell execution denied by the current permission profile.");
    }
  }

  readonly beforeTool: NonNullable<AgentToolPolicy["beforeTool"]> = async ({ toolName, input }) => {
    if (!this.names.some(name => name === toolName)) return { decision: "deny", reason: "Tool outside permission profile" };
    const args = input as { path?: string; command?: string };
    if (toolName === "bash") {
      await this.confirmShell(args.command ?? "");
    } else if (toolName !== "time") {
      const path = (toolName === "read" ? resolveReadPath : resolveToCwd)(args.path || ".", this.cwd);
      const writing = toolName === "write" || toolName === "edit";
      if (!writing) await this.checkPath(path);
      else {
        await this.checkWrite(path);
        const target = relative(this.cwd, path).split(sep).join("/");
        const matches = this.rules.filter(r => r.operation === toolName && matchesPath(r.path, target));
        if (matches.some(rule => rule.decision === "deny")) {
          return { decision: "deny", reason: "File denied by a workspace approval rule" };
        }
        if (this.profile === "ask" && matches.length === 0 && !await this.approve(toolName, path)) {
          return { decision: "deny", reason: "Write approval was not granted" };
        }
      }
    }
    return { decision: "allow" };
  };
}
