/**
 * [WHO]: McpTaskJournal remembers server task references and verifies recovery scope
 * [FROM]: File-configured MCP server identity, current CLI profile, task progress
 * [TO]: MCP manager, adapter and SDK local task registration
 * [HERE]: core/mcp/task-journal.ts - no arguments, credentials or tool results on disk
 */
import { createHash, randomUUID } from "node:crypto";
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { TaskRow } from "../extensions-host/supervision.js";
import type { ExtensionCommandContext } from "../extensions-host/types.js";
import type { MCPServerConfig, MCPToolResult } from "./mcp-types.js";
import type { Progress } from "./operations.js";

interface Entry {
  server: string;
  tool?: string;
  fingerprint: string;
  task: string;
  status: string;
}
const hash = (data: unknown) => createHash("sha256").update(JSON.stringify(data)).digest("hex");
const safe = (text: string) => text.replace(/[\x00-\x1f\x7f-\x9f]/g, " ");
const states = new Set(["working", "input_required", "cancelled", "completed", "failed"]);
const validId = (id: unknown): id is string => typeof id === "string" && id.length > 0 &&
  id.length <= 1024 && safe(id) === id && !/[\u202a-\u202e\u2066-\u2069]/u.test(id);

export class McpTaskJournal {
  private active = new Map<string, AbortController>();
  private ephemeral = new Map<string, Entry[]>();
  constructor(
    private readonly directory: string,
    private readonly scope: () => { cwd: string; session: string; persist: boolean },
    private readonly config: (id: string) => MCPServerConfig | undefined,
    private readonly account: (provider: string) => unknown,
    private readonly permits: (server: string, tool?: string) => boolean = () => true,
  ) {}

  private path(): string {
    const scope = this.scope();
    const key = hash([scope.cwd, scope.session]);
    return scope.persist ? join(this.directory, "mcp-tasks", key + ".json") : "memory:" + key;
  }

  private fingerprint(server: string) {
    const config = this.config(server);
    if (!config) return;
    const credential = config.authProvider ? this.account(config.authProvider) : null;
    if (config.authProvider && !credential) return;
    return hash([config, credential]);
  }

  private read(path: string): Entry[] {
    if (path.startsWith("memory:")) return [...(this.ephemeral.get(path) ?? [])];
    try {
      const stat = lstatSync(path);
      if (!lstatSync(dirname(path)).isDirectory() || !stat.isFile() || stat.nlink !== 1 || stat.size > 1024 * 1024) return [];
      const rows: Entry[] = JSON.parse(readFileSync(path, "utf8"));
      return rows.filter(row => validId(row?.task) && states.has(row.status) && validId(row.server) &&
        (!row.tool || validId(row.tool)) && typeof row.fingerprint === "string").slice(0, 100);
    } catch { return []; }
  }

  observer(server: string, tool?: string): (progress: Progress) => void {
    const path = this.path();
    const fingerprint = this.fingerprint(server);
    return ({taskId, status}) => {
      if (!fingerprint || !validId(taskId) || !status || !states.has(status)) return;
      try {
        const rows = this.read(path);
        const index = rows.findIndex(r => r.task === taskId && r.fingerprint === fingerprint);
        if (index >= 0 && rows[index].status === status) return;
        if (index >= 0) rows.splice(index, 1);
        rows.unshift({ server, tool, fingerprint, task: taskId, status });
        if (path.startsWith("memory:")) {
          this.ephemeral.set(path, rows.slice(0, 100));
          return;
        }
        mkdirSync(dirname(path), { mode: 0o700, recursive: true });
        if (!lstatSync(dirname(path)).isDirectory()) return;
        const tmp = path + "." + randomUUID();
        try {
          writeFileSync(tmp, JSON.stringify(rows.slice(0, 100)), { flag: "wx", mode: 0o600 });
          renameSync(tmp, path);
        } finally { rmSync(tmp, { force: true }); }
      } catch { /* Persistence failure must not turn a completed operation into a retry. */ }
    };
  }

  recovery(server: string, task: string) {
    const fingerprint = this.fingerprint(server);
    const record = this.read(this.path()).find(row => row.server === server && row.task === task && row.fingerprint === fingerprint);
    if (!record || !this.permits(server, record.tool)) throw new Error("Task unavailable for this session, account or tool policy.");
    return this.observer(server, record.tool);
  }

  dispose(): void {
    for (const controller of this.active.values()) controller.abort();
    this.active.clear();
  }

  rows(ctx: ExtensionCommandContext, resume: (server: string, task: string, signal: AbortSignal,
    valid: () => boolean) => Promise<MCPToolResult>): TaskRow[] {
    const path = this.path();
    return this.read(path).filter(row => this.permits(row.server, row.tool)).map(row => {
      const id = hash([row.fingerprint, row.task]).slice(0, 20);
      const valid = () => path === this.path() && this.permits(row.server, row.tool) && row.fingerprint === this.fingerprint(row.server);
      const active = this.active.get(id);
      return {
        id, title: safe(row.server + " · " + row.task),
        status: active ? "checking" : valid() ? row.status : "server or account changed",
        detail: active ? "Stop ends this local check. The server task continues." :
          "Resume inspects the existing server task without calling the original tool again.",
        actions: active ? { stop: () => active.abort() } : valid() && row.status !== "cancelled" ? { resume: async () => {
          if (this.active.has(id) || !valid()) throw new Error("Task unavailable or already being checked");
          const controller = new AbortController();
          this.active.set(id, controller);
          try {
            const result = await resume(row.server, row.task, controller.signal, valid);
            if (valid() && !controller.signal.aborted) ctx.ui.notify(safe(result.error ?? result.content.map(c => c.text).join(" ")).slice(0, 8000),
              result.error ? "error" : "info");
          } catch (error) {
            if (!controller.signal.aborted) throw error;
          } finally { this.active.delete(id); }
        } } : {},
      };
    });
  }
}
