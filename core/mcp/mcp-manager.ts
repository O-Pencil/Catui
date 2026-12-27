/**
 * [WHO]: MCPManager, bounded startup and local per-server reconnect and task recovery
 * [FROM]: MCPClient, adapter, config, task journal and extension supervision contracts
 * [TO]: Consumed by core/index.ts, core/runtime/sdk.ts
 * [HERE]: core/mcp/mcp-manager.ts - MCP client lifecycle and tool integration
 */
import { Type } from "@sinclair/typebox";
import { MCPClient } from "./mcp-client.js";
import { McpTaskJournal } from "./task-journal.js";
import type { ExtensionCommandContext } from "../extensions-host/types.js";
import type { TaskRow } from "../extensions-host/supervision.js";
import type { MCPServerConfig } from "./mcp-types.js";
import { loadMCPTools, toSafeToolName } from "./mcp-adapter.js";
import { listEnabledMCPServers } from "./mcp-config.js";
import type { ToolDefinition } from "../extensions-host/index.js";
import type { AuthStorage } from "../platform/config/auth-storage.js";

export interface MCPManagerOptions {
  mcpConfigPath?: string;
  agentDir?: string;
  authStorage?: AuthStorage;
  session?: () => { cwd: string; session: string; persist: boolean };
  publish?: (tools: ToolDefinition[], removed?: ToolDefinition[]) => void;
  permits?: (name: string) => boolean;
  localControl?: boolean;
}

export class MCPManager {
  private client: MCPClient;
  private tools: ToolDefinition[] = [];
  private enabledServerIds: string[] = [];
  private startedServerIds: string[] = [];
  private failedServerIds: string[] = [];
  private workingDir: string;
  private readonly options: MCPManagerOptions;
  private disposed = false;
  private readonly connecting = new Map<string, Promise<ToolDefinition[]>>();
  private readonly ready = new Map<string, ToolDefinition[]>();
  private readonly queue: Array<() => void> = [];
  private busy = 0;
  private journal?: McpTaskJournal;

  constructor(options: MCPManagerOptions = {}) {
    this.options = options;
    this.client = new MCPClient(options.authStorage, options.agentDir, options.mcpConfigPath);
    this.workingDir = process.cwd();
  }

  /**
   * Set the working directory for MCP servers (e.g., user's project dir)
   */
  setWorkingDir(dir: string): void {
    this.workingDir = dir;
  }

  /**
   * Initialize MCP manager and load tools
   */
  async initialize(lazy = false): Promise<void> {
    const enabled = listEnabledMCPServers(this.options.agentDir, this.options.mcpConfigPath);
    this.enabledServerIds = [...new Set(enabled.map(s => s.id).filter(id => id && !/[\x00-\x1f\x7f-\x9f/]/.test(id)))];
    for (const server of enabled) this.client.addServer(this.resolveServerConfig(server));
    if (this.options.session && this.options.agentDir) {
      this.journal = new McpTaskJournal(this.options.agentDir, this.options.session,
        id => !this.disposed && this.enabledServerIds.includes(id) ? this.client.getServer(id) : undefined,
        provider => this.client.credentialFingerprint(provider),
        (id, tool) => !!tool && this.permits(tool) && this.permits(toSafeToolName(id + "/resume_task")));
    }
    if (lazy) {
      if (this.enabledServerIds.length && this.permits("mcp_connect")) this.tools = [this.connector()];
      return;
    }
    await Promise.all(this.enabledServerIds.map(id => this.connect(id).catch(() => undefined)));
    if (!this.disposed) this.tools = this.enabledServerIds.flatMap(id => this.ready.get(id) ?? []);
  }

  private permits(name: string): boolean {
    return this.options.permits?.(name) ?? true;
  }

  private connector(): ToolDefinition {
    return {
      name: "mcp_connect", label: "Connect MCP",
      description: "Load tools for one configured MCP server. Retry a failed connection by naming it again. Servers: " + this.enabledServerIds.join(", "),
      parameters: Type.Object({ server: Type.String() }),
      execute: async (_id, args, signal) => {
        const tools = await this.connect((args as {server: string}).server, signal);
        const matches = tools.map(t => t.name);
        return { content: [{ type: "text", text: "Available MCP tools: " + matches.join(", ") }], details: { matches } };
      },
    };
  }

  async connect(id: string, signal?: AbortSignal): Promise<ToolDefinition[]> {
    signal?.throwIfAborted();
    if (this.disposed || !this.enabledServerIds.includes(id)) throw new Error("MCP server unavailable");
    if (this.ready.has(id)) return this.ready.get(id)!;
    let pending = this.connecting.get(id);
    if (!pending) {
      pending = this.start(id).finally(() => this.connecting.delete(id));
      this.connecting.set(id, pending);
    }
    if (!signal) return pending;
    signal.throwIfAborted();
    // The transport may be shared by other callers. Cancel only this wait.
    let abort: () => void;
    const cancelled = new Promise<never>((_, reject) => {
      abort = () => reject(signal.reason);
      signal.addEventListener("abort", abort, { once: true });
    });
    try { return await Promise.race([pending, cancelled]); }
    finally { signal.removeEventListener("abort", abort!); }
  }

  private async start(id: string): Promise<ToolDefinition[]> {
    if (this.busy >= 4) await new Promise<void>(resolve => this.queue.push(resolve));
    this.busy++;
    try {
      if (this.disposed || !await this.client.startServer(id) || this.disposed) throw new Error("MCP server failed to start: " + id);
      const tools = (await loadMCPTools(this.client, id, this.journal)).filter(tool => this.permits(tool.name));
      if (this.disposed) throw new Error("MCP discovery cancelled");
      const seen = new Set([...this.tools, ...Array.from(this.ready.values()).flat()].map(tool => tool.name));
      for (const tool of tools) {
        if (seen.has(tool.name)) throw new Error("Duplicate MCP tool name: " + tool.name);
        seen.add(tool.name);
      }
      this.options.publish?.(tools);
      this.ready.set(id, tools);
      this.startedServerIds.push(id);
      this.failedServerIds = this.failedServerIds.filter(failed => failed !== id);
      this.tools.push(...tools);
      return tools;
    } catch (error) {
      this.client.stopServer(id);
      if (!this.disposed && !this.failedServerIds.includes(id)) this.failedServerIds.push(id);
      throw error;
    } finally {
      this.busy--;
      this.queue.shift()?.();
    }
  }

  /** Local action only. Never restart an active transport on a model's connect request. */
  async reconnect(id: string): Promise<ToolDefinition[]> {
    if (this.disposed || !this.enabledServerIds.includes(id) || !this.permits("mcp_connect")) {
      throw new Error("MCP server unavailable");
    }
    if (this.connecting.has(id) || this.client.hasActiveOperations(id)) {
      throw new Error("Wait for this server's current operation before reconnecting.");
    }
    const previous = this.ready.get(id);
    if (previous) {
      this.options.publish?.([], previous);
      this.ready.delete(id);
      this.tools = this.tools.filter(tool => !previous.includes(tool));
      this.startedServerIds = this.startedServerIds.filter(started => started !== id);
      this.client.stopServer(id);
    }
    this.options.authStorage?.reload();
    return this.connect(id);
  }

  tasks(ctx: ExtensionCommandContext): TaskRow[] {
    const session = this.options.session?.();
    const valid = () => !this.disposed && !ctx.supervised && this.options.localControl !== false &&
      !!session && ctx.agentDir === this.options.agentDir && ctx.cwd === session.cwd &&
      ctx.sessionManager.getSessionId() === session.session && this.options.session?.().session === session.session;
    if (!valid()) return [];
    const servers: TaskRow[] = this.permits("mcp_connect") ? this.enabledServerIds.map(id => {
      const connecting = this.connecting.has(id);
      const ready = this.ready.has(id);
      const failed = this.failedServerIds.includes(id);
      return {
        id: "server-" + encodeURIComponent(id), title: "MCP server · " + id,
        status: connecting ? "connecting" : ready ? "ready" : failed ? "failed" : "available",
        detail: "Resume connects or restarts only this server. Use /reload after changing server configuration.",
        actions: connecting ? {} : { resume: async () => {
          if (!valid() || !ctx.hasUI || !ctx.isIdle() || ready !== this.ready.has(id)) {
            throw new Error("Refresh /tasks in the original idle session before reconnecting.");
          }
          const tools = await this.reconnect(id);
          if (valid()) ctx.ui.notify(`MCP server ${id} ready with ${tools.length} tools.`, "info");
        } },
      };
    }) : [];
    const tasks = this.journal?.rows(ctx, async (id, task, signal, current) => {
      if (!valid() || !ctx.hasUI) throw new Error("Check the task locally in its original session.");
      this.options.authStorage?.reload();
      if (!current()) throw new Error("MCP account or tool policy changed.");
      await this.connect(id, signal);
      signal.throwIfAborted();
      if (!valid() || !current()) throw new Error("MCP session or account changed.");
      const onProgress = this.journal!.recovery(id, task);
      return this.client.resumeTask(id, task, { signal, onProgress });
    }) ?? [];
    return [...tasks, ...servers];
  }

  /**
   * Resolve dynamic placeholders in server configuration
   */
  private resolveServerConfig(server: MCPServerConfig): MCPServerConfig {
    const resolved = { ...server };

    // Replace {cwd} placeholder with actual working directory
    if (resolved.args) {
      resolved.args = resolved.args.map((arg) =>
        arg.replace(/\{cwd\}/g, this.workingDir),
      );
    }

    // Set cwd if not specified
    if (!resolved.cwd) {
      resolved.cwd = this.workingDir;
    }

    return resolved;
  }

  /**
   * Get all MCP tools as Catui ToolDefinitions
   */
  getTools(): ToolDefinition[] {
    return this.tools;
  }

  /**
   * Get the MCP client instance
   */
  getClient(): MCPClient {
    return this.client;
  }

  getStatus(): {
    enabledServers: string[];
    startedServers: string[];
    failedServers: string[];
    toolCount: number;
  } {
    return {
      enabledServers: [...this.enabledServerIds],
      startedServers: [...this.startedServerIds],
      failedServers: [...this.failedServerIds],
      toolCount: this.tools.length,
    };
  }

  /**
   * Cleanup: stop all servers
   */
  dispose(): void {
    this.disposed = true;
    this.journal?.dispose();
    this.client.stopAllServers();
    for (const server of this.client.getServers()) this.client.removeServer(server.id);
    this.tools = [];
    this.ready.clear();
    this.startedServerIds = [];
    this.failedServerIds = [];
  }
}
