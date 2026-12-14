/**
 * [WHO]: MCPManager class
 * [FROM]: Depends on mcp/mcp-client, mcp/mcp-adapter, mcp/mcp-config, extensions
 * [TO]: Consumed by core/index.ts, core/runtime/sdk.ts
 * [HERE]: core/mcp/mcp-manager.ts - MCP client lifecycle and tool integration
 */
import { MCPClient } from "./mcp-client.js";
import type { MCPServerConfig } from "./mcp-types.js";
import { loadMCPTools } from "./mcp-adapter.js";
import { listEnabledMCPServers } from "./mcp-config.js";
import type { ToolDefinition } from "../extensions-host/index.js";
import type { AuthStorage } from "../platform/config/auth-storage.js";

export interface MCPManagerOptions {
  mcpConfigPath?: string;
  agentDir?: string;
  authStorage?: AuthStorage;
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
  async initialize(): Promise<void> {
    // Load enabled servers
    let enabledServers = listEnabledMCPServers(this.options.agentDir, this.options.mcpConfigPath);
    this.enabledServerIds = enabledServers.map((s) => s.id);
    this.startedServerIds = [];
    this.failedServerIds = [];

    // Resolve dynamic placeholders in server configs
    enabledServers = enabledServers.map((server) => this.resolveServerConfig(server));

    for (const serverConfig of enabledServers) {
      if (this.disposed) return;
      this.client.addServer(serverConfig);

      const ok = await this.client.startServer(serverConfig.id);
      if (this.disposed) {
        this.client.stopAllServers();
        return;
      }
      (ok ? this.startedServerIds : this.failedServerIds).push(serverConfig.id);
      if (!ok) this.client.removeServer(serverConfig.id);
    }

    // Load tools from all servers
    this.tools = await loadMCPTools(this.client);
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
    this.client.stopAllServers();
    for (const server of this.client.getServers()) this.client.removeServer(server.id);
    this.tools = [];
  }
}
