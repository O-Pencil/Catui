/**
 * [WHO]: MCPClient, including cancellable calls and explicit task recovery
 * [FROM]: Depends on operations, child_process, node:fs, config, auth-storage, mcp-config, mcp-types
 * [TO]: Consumed by core/mcp/index.ts, core/mcp/mcp-manager.ts, core/mcp/mcp-adapter.ts
 * [HERE]: core/mcp/mcp-client.ts - Configured stdio, HTTP and SDK-backed SSE clients
 */
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { randomUUID } from "node:crypto";
import { asToolResult, followTask, readEventStream, reportProgress, taskCapabilities, type Operation, type WireMessage as JsonRpcMessage } from "./operations.js";
import { spawn, type ChildProcessWithoutNullStreams } from "child_process";
import { existsSync, readFileSync } from "fs";
import { join } from "path";
import { getAgentDir } from "../../config.js";
import { AuthStorage } from "../platform/config/auth-storage.js";
import { getMCPConfigPath } from "./mcp-config.js";
import type { MCPServerConfig, MCPTool, MCPToolResult } from "./mcp-types.js";

// Log level control: MCP internal logs only shown with explicit CATUI_DEBUG.
// Normal dev mode (npm run dev) does NOT print MCP server stderr or JSON-RPC traces.
const isExplicitDebug = ["1", "true", "yes", "on"].includes(
  (process.env.CATUI_DEBUG ?? "").toLowerCase(),
);

function mcpLog(...args: unknown[]): void {
  if (isExplicitDebug) {
    console.error(...args);
  }
}

function mcpWarn(...args: unknown[]): void {
  if (isExplicitDebug) {
    console.warn(...args);
  }
}

function mcpError(...args: unknown[]): void {
  // Errors are always shown
  console.error(...args);
}

/** Normalize thrown values for logs (avoids "undefined" when rejections are non-Error). */
function formatUnknownError(error: unknown): string {
  if (error == null) return "Unknown error";
  if (error instanceof Error) {
    const m = error.message?.trim();
    if (m.length > 0) return m;
    return error.name && error.name !== "Error" ? error.name : "Error (empty message)";
  }
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

/**
 * Per-server startup failure: always log a one-liner via mcpLog (visible only with CATUI_DEBUG).
 * sdk.ts prints the concise summary ("N failed") for all modes.
 */
function logMcpStartupFailure(
  kind: "stdio" | "http",
  serverId: string,
  error: unknown,
): void {
  const detail = formatUnknownError(error);
  mcpLog(
    kind === "http"
      ? `[MCP] HTTP init failed ${serverId}: ${detail}`
      : `[MCP] stdio start failed ${serverId}: ${detail}`,
  );
}

interface PendingRequest {
  resolve: (value: unknown) => void;
  reject: (reason?: unknown) => void;
  timer: NodeJS.Timeout;
}

interface ServerRuntime {
  process: ChildProcessWithoutNullStreams;
  buffer: Buffer;
  nextRequestId: number;
  pendingRequests: Map<number, PendingRequest>;
}

interface SpawnSpec {
  command: string;
  args: string[];
}

interface HTTPSession {
  sessionId?: string;
  initialized: boolean;
  version?: string;
}

const protocolVersion = "2025-11-25";

/**
 * MCP Client class
 * Manages connections to MCP servers and tool calls
 */
export class MCPClient {
  private servers = new Map<string, MCPServerConfig>();
  private serverRuntimes = new Map<string, ServerRuntime>();
  private serverTools = new Map<string, MCPTool[]>();
  private httpSessions = new Map<string, HTTPSession>();
  private sseSessions = new Map<string, Client>();
  private tasks = new Map<string, ReturnType<typeof taskCapabilities>>();
  private operations = new Map<string, { serverId: string; controller: AbortController; notify: Operation["onProgress"] }>();
  private nextHttpId = 1;
  private authStorage: AuthStorage;
  private agentDir?: string;
  private mcpConfigPath?: string;

  /**
   * @param auth Optional host storage or path to auth.json.
   * @param agentDir Optional agent directory for config path resolution. If omitted, uses getAgentDir().
   * @param mcpConfigPath Optional explicit MCP config file path. Overrides default resolution.
   */
  constructor(auth?: AuthStorage | string, agentDir?: string, mcpConfigPath?: string) {
    this.agentDir = agentDir;
    this.mcpConfigPath = mcpConfigPath;
    this.authStorage = typeof auth === "object" ? auth :
      AuthStorage.create(auth ?? join(agentDir ?? getAgentDir(), "auth.json"));
    this.loadServersFromConfig();
  }

  /**
   * Load MCP server configurations from config file
   */
  private loadServersFromConfig(): void {
    const configPath = getMCPConfigPath(this.agentDir, this.mcpConfigPath);

    if (!existsSync(configPath)) {
      return;
    }

    try {
      const config = JSON.parse(readFileSync(configPath, "utf-8"));
      const servers: MCPServerConfig[] = config.mcpServers || [];

      for (const server of servers) {
        if (server.enabled !== false) {
          this.servers.set(server.id, server);
        }
      }
    } catch (error) {
      mcpError(`Failed to load MCP config: ${error}`);
    }
  }

  /**
   * Get all configured servers
   */
  getServers(): MCPServerConfig[] {
    return Array.from(this.servers.values());
  }

  /**
   * Get a specific server by ID
   */
  getServer(id: string): MCPServerConfig | undefined {
    return this.servers.get(id);
  }

  /**
   * Add or update a server configuration
   */
  addServer(server: MCPServerConfig): void {
    this.servers.set(server.id, server);
  }

  /**
   * Remove a server
   */
  removeServer(id: string): void {
    this.stopServer(id);
    this.servers.delete(id);
  }

  private getRuntime(serverId: string): ServerRuntime | undefined {
    return this.serverRuntimes.get(serverId);
  }

  private convertNpxArgsToNpmExecArgs(args: string[]): string[] | undefined {
    // Convert: npx -y <pkg> [rest...]
    // To:      npm exec --yes <pkg> -- [rest...]
    if (args.length === 0) return undefined;
    const normalized = [...args];
    if (normalized[0] === "-y" || normalized[0] === "--yes") {
      normalized.shift();
    }
    const pkg = normalized.shift();
    if (!pkg) return undefined;
    return ["exec", "--yes", pkg, ...(normalized.length > 0 ? ["--", ...normalized] : [])];
  }

  private getSpawnAttempts(server: MCPServerConfig): SpawnSpec[] {
    if (!server.command) return [];
    const attempts: SpawnSpec[] = [];
    const cmd = server.command.trim();
    const lower = cmd.toLowerCase();
    const commandArgs = server.args ?? [];

    if (process.platform === "win32" && lower === "npx") {
      attempts.push({ command: "npx.cmd", args: commandArgs });
      const npmExecArgs = this.convertNpxArgsToNpmExecArgs(commandArgs);
      if (npmExecArgs) {
        attempts.push({ command: "npm.cmd", args: npmExecArgs });
      }
      attempts.push({ command: "npx", args: commandArgs });
      return attempts;
    }

    attempts.push({ command: cmd, args: commandArgs });

    if (lower === "npx") {
      const npmExecArgs = this.convertNpxArgsToNpmExecArgs(commandArgs);
      if (npmExecArgs) {
        attempts.push({
          command: process.platform === "win32" ? "npm.cmd" : "npm",
          args: npmExecArgs,
        });
      }
    }

    return attempts;
  }

  private async spawnProcess(
    spec: SpawnSpec,
    env: NodeJS.ProcessEnv,
    cwd?: string,
  ): Promise<ChildProcessWithoutNullStreams> {
    return await new Promise((resolve, reject) => {
      // On Windows, use shell mode but pass command as a single string to avoid DEP0190 warning
      // On Unix, use non-shell mode for better security
      const useShell = process.platform === "win32";
      const child = useShell
        ? spawn([spec.command, ...spec.args].map(arg => arg.includes(" ") ? `"${arg}"` : arg).join(" "), {
            env,
            cwd,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
            shell: true,
          })
        : spawn(spec.command, spec.args, {
            env,
            cwd,
            stdio: ["pipe", "pipe", "pipe"],
            windowsHide: true,
            shell: false,
          });

      const onError = (err: Error) => {
        child.removeListener("spawn", onSpawn);
        reject(err);
      };
      const onSpawn = () => {
        child.removeListener("error", onError);
        resolve(child);
      };

      child.once("error", onError);
      child.once("spawn", onSpawn);
    });
  }

  private attachStdoutParser(serverId: string, runtime: ServerRuntime): void {
    const rejectPending = (reason: Error): void => {
      if (this.serverRuntimes.get(serverId) !== runtime) {
        return;
      }
      for (const pending of runtime.pendingRequests.values()) {
        clearTimeout(pending.timer);
        pending.reject(reason);
      }
      runtime.pendingRequests.clear();
      this.serverRuntimes.delete(serverId);
    };

    // Broken pipe when the child exits before we finish initialize — prevents unhandled "error" on stdin.
    runtime.process.stdin.on("error", (err) => {
      const code = (err as NodeJS.ErrnoException).code;
      const detail =
        code === "EPIPE"
          ? "process exited before MCP handshake (check command and npm package name)"
          : err instanceof Error
            ? err.message
            : String(err);
      mcpLog(`[MCP:${serverId}] stdin: ${detail}`);
      rejectPending(new Error(`MCP server ${serverId} stdin closed: ${detail}`));
    });

    runtime.process.stdout.on("data", (chunk: Buffer) => {
      runtime.buffer = Buffer.concat([runtime.buffer, chunk]);
      this.processStdoutBuffer(serverId, runtime);
    });

    runtime.process.stderr.on("data", (chunk: Buffer) => {
      const text = chunk.toString("utf8").trim();
      if (text.length > 0) {
        // Only show stderr in explicit debug mode (CATUI_DEBUG=1)
        if (isExplicitDebug) {
          mcpError(`[MCP:${serverId}] ${text}`);
        }
      }
    });

    runtime.process.on("exit", (code, signal) => {
      if (this.serverRuntimes.get(serverId) !== runtime) {
        return;
      }
      const message = `[MCP:debug] Server exited: code=${code ?? "null"}, signal=${signal ?? "null"}`;
      mcpLog(message);
      rejectPending(new Error(message));
    });

    runtime.process.on("error", (err) => {
      const message = `MCP server ${serverId} process error: ${err instanceof Error ? err.message : String(err)}`;
      rejectPending(new Error(message));
    });
  }

  private processStdoutBuffer(serverId: string, runtime: ServerRuntime): void {
    // MCP SDK uses line-delimited JSON protocol (not Content-Length framing)
    // Format: {json}\n
    while (runtime.buffer.length > 0) {
      const lineEnd = runtime.buffer.indexOf("\n");
      if (lineEnd === -1) {
        // No complete line yet, wait for more data
        return;
      }
      const line = runtime.buffer.slice(0, lineEnd).toString("utf8").replace(/\r$/, "");
      runtime.buffer = runtime.buffer.slice(lineEnd + 1);
      if (line.length > 0) {
        mcpLog(`[MCP:${serverId}] Received: ${line.slice(0, 200)}`);
        this.handleJsonRpcMessage(serverId, line);
      }
    }
  }

  private progress(serverId: string, msg: JsonRpcMessage): void {
    if (msg.method !== "notifications/progress" || !msg.params) return;
    const token = msg.params.progressToken;
    const op = typeof token === "string" ? this.operations.get(token) : undefined;
    if (op?.serverId === serverId) reportProgress(msg.params, op.notify);
  }

  private handleJsonRpcMessage(serverId: string, raw: string): void {
    let msg: JsonRpcMessage;
    try {
      msg = JSON.parse(raw) as JsonRpcMessage;
    } catch {
      return;
    }

    if (msg.id === undefined) {
      this.progress(serverId, msg);
      return;
    }

    const id = typeof msg.id === "number" ? msg.id : Number(msg.id);
    if (!Number.isFinite(id)) {
      return;
    }

    const runtime = this.serverRuntimes.get(serverId);
    if (!runtime) return;

    const pending = runtime.pendingRequests.get(id);
    if (!pending) return;

    clearTimeout(pending.timer);
    runtime.pendingRequests.delete(id);

    if (msg.error) {
      pending.reject(
        new Error(
          msg.error.message || `JSON-RPC error ${msg.error.code ?? "unknown"}`,
        ),
      );
      return;
    }

    pending.resolve(msg.result);
  }

  private writeFramedMessage(
    runtime: ServerRuntime,
    message: Record<string, unknown>,
  ): void {
    // MCP SDK uses line-delimited JSON protocol
    const body = JSON.stringify(message);
    const framed = body + "\n";
    runtime.process.stdin.write(framed);
  }

  private sendNotification(
    serverId: string,
    method: string,
    params?: Record<string, unknown>,
  ): void {
    const server = this.servers.get(serverId);
    if (server?.transport === "http") {
      void this.sendHttpRequest(server, method, params, 3000, true).catch(() => {});
      return;
    }

    const runtime = this.getRuntime(serverId);
    if (!runtime) return;
    this.writeFramedMessage(runtime, {
      jsonrpc: "2.0",
      method,
      params: params ?? {},
    });
  }

  private async sendRequest<T = unknown>(
    serverId: string,
    method: string,
    params?: Record<string, unknown>,
    timeoutMs = 20_000,
    op: Operation = {},
  ): Promise<T> {
    op.signal?.throwIfAborted();
    const server = this.servers.get(serverId);
    if (!server) {
      throw new Error(`Server ${serverId} not found`);
    }

    if (server.transport === "http") {
      return (await this.sendHttpRequest(
        server,
        method,
        params,
        timeoutMs,
        false, true, op,
      )) as T;
    }

    if (server.transport === "sse") {
      const client = this.sseSessions.get(serverId);
      if (!client) throw new Error(`SSE server ${serverId} is not connected`);
      if (method === "tools/list") return await client.listTools(params, { timeout: timeoutMs }) as T;
      const options = { signal: op.signal, timeout: timeoutMs };
      const { CreateTaskResultSchema, CallToolResultSchema } = await import("@modelcontextprotocol/sdk/types.js");
      if (method === "tools/call" && typeof params?.name === "string") {
        const input = {
          name: params.name, arguments: params.arguments as Record<string, unknown>,
          _meta: params._meta as { progressToken: string } | undefined,
        };
        if (params.task) return await client.request({ method, params: input }, CreateTaskResultSchema, { ...options, task: {} }) as T;
        return await client.callTool(input, undefined, options) as T;
      }
      if (typeof params?.taskId === "string") {
        const tasks = client.experimental.tasks;
        if (method === "tasks/get") return await tasks.getTask(params.taskId, options) as T;
        if (method === "tasks/result") return await tasks.getTaskResult(params.taskId, CallToolResultSchema, options) as T;
        if (method === "tasks/cancel") return await tasks.cancelTask(params.taskId, options) as T;
      }
      throw new Error(`Unsupported SSE method ${method}`);
    }

    const runtime = this.getRuntime(serverId);
    if (!runtime) {
      throw new Error(`Server ${serverId} is not running`);
    }

    const id = runtime.nextRequestId++;
    const payload = {
      jsonrpc: "2.0",
      id,
      method,
      params: params ?? {},
    };

    return new Promise<T>((resolve, reject) => {
      const cancel = (reason: unknown) => {
        if (!runtime.pendingRequests.delete(id)) return;
        clearTimeout(timer);
        detach();
        reject(reason);
        if (method === "tools/call" && !params?.task) {
          this.sendNotification(serverId, "notifications/cancelled", { requestId: id, reason: "Call cancelled" });
        }
      };
      const onAbort = () => cancel(op.signal?.reason);
      const detach = () => op.signal?.removeEventListener("abort", onAbort);
      const timer = setTimeout(() => cancel(new Error(`MCP request timed out: ${serverId} ${method} (${timeoutMs}ms)`)), timeoutMs);
      op.signal?.addEventListener("abort", onAbort, { once: true });
      runtime.pendingRequests.set(id, {
        resolve: (value) => { detach(); resolve(value as T); },
        reject: (error) => { detach(); reject(error); },
        timer,
      });
      try { this.writeFramedMessage(runtime, payload); }
      catch (error) { cancel(error); }
    });
  }

  private getHttpSession(serverId: string): HTTPSession {
    const existing = this.httpSessions.get(serverId);
    if (existing) return existing;
    const created: HTTPSession = { initialized: false };
    this.httpSessions.set(serverId, created);
    return created;
  }

  private async buildHttpHeaders(
    server: MCPServerConfig,
    sessionId?: string,
  ): Promise<Record<string, string>> {
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      "MCP-Protocol-Version": this.httpSessions.get(server.id)?.version ?? protocolVersion,
      ...(server.headers ?? {}),
    };

    if (sessionId) {
      headers["Mcp-Session-Id"] = sessionId;
    }

    if (server.authProvider) {
      const token = await this.authStorage.getApiKey(server.authProvider);
      if (token) {
        const headerName = server.authHeaderName?.trim() || "Authorization";
        const scheme = server.authScheme ?? "bearer";
        headers[headerName] = scheme === "raw" ? token : `Bearer ${token}`;
      }
    }

    return headers;
  }

  private async ensureHttpInitialized(server: MCPServerConfig): Promise<void> {
    const session = this.getHttpSession(server.id);
    if (session.initialized) {
      return;
    }

    const initPayload = {
      protocolVersion,
      capabilities: {},
      clientInfo: { name: "catui-agent", version: "1.11.12" },
    };
    const init = await this.sendHttpRequest(server, "initialize", initPayload, server.initTimeout ?? 20_000) as Record<string, unknown>;
    this.tasks.set(server.id, taskCapabilities(init?.capabilities));
    if (typeof init?.protocolVersion === "string") session.version = init.protocolVersion;
    session.initialized = true;
    await this.sendHttpRequest(server, "notifications/initialized", {}, server.initTimeout ?? 20_000, true);
  }

  private async sendHttpRequest(
    server: MCPServerConfig,
    method: string,
    params: Record<string, unknown> | undefined,
    timeoutMs: number,
    isNotification = false,
    allowRetry = true,
    op: Operation = {},
  ): Promise<unknown> {
    if (!server.url) {
      throw new Error(`HTTP MCP server ${server.id} is missing a url`);
    }

    const session = this.getHttpSession(server.id);
    if (method !== "initialize" && !session.initialized) {
      await this.ensureHttpInitialized(server);
    }

    const requestId = this.nextHttpId++;
    const body = isNotification
      ? {
          jsonrpc: "2.0",
          method,
          params: params ?? {},
        }
      : {
          jsonrpc: "2.0",
          id: requestId,
          method,
          params: params ?? {},
        };

    const signal = AbortSignal.any([AbortSignal.timeout(timeoutMs), ...(op.signal ? [op.signal] : [])]);
    const cancel = () => {
      if (this.httpSessions.get(server.id) !== session) return;
      this.sendNotification(server.id, "notifications/cancelled", { requestId, reason: "Call cancelled" });
    };
    if (method === "tools/call" && !params?.task) signal.addEventListener("abort", cancel, { once: true });
    try {
      const response = await fetch(server.url, {
        method: "POST",
        headers: await this.buildHttpHeaders(
          server,
          method === "initialize" ? undefined : session.sessionId,
        ),
        body: JSON.stringify(body),
        signal,
        redirect: "error",
      });

      if (response.status === 404 && session.sessionId && method !== "initialize") {
        if (this.httpSessions.get(server.id) === session) this.httpSessions.delete(server.id);
        if (allowRetry && method === "tools/list") {
          void response.body?.cancel().catch(() => {});
          return this.sendHttpRequest(server, method, params, timeoutMs, isNotification, false, op);
        }
      }

      if (!response.ok) {
        if (response.status === 401 && server.authProvider) {
          throw new Error(
            `HTTP MCP request failed (401 Unauthorized). The ${server.id} server requires valid credentials for "${server.authProvider}". Re-authenticate and try again.`,
          );
        }
        const errorText = await response.text().catch(() => "");
        throw new Error(
          `HTTP MCP request failed (${response.status} ${response.statusText})${errorText ? `: ${errorText}` : ""}`,
        );
      }

      const nextSessionId = response.headers.get("Mcp-Session-Id");
      if (nextSessionId) {
        session.sessionId = nextSessionId;
      }

      if (isNotification) {
        return undefined;
      }

      const contentType = response.headers.get("content-type") ?? "";
      let message: JsonRpcMessage;
      if (contentType.includes("text/event-stream")) {
        message = await readEventStream(response, requestId, msg => this.progress(server.id, msg));
      } else {
        const raw = await response.text();
        if (!contentType.includes("application/json") && !raw.trim().startsWith("{")) {
          throw new Error(`Unsupported HTTP MCP response content type: ${contentType || "unknown"}`);
        }
        message = JSON.parse(raw) as JsonRpcMessage;
      }
      if (message.id !== requestId) throw new Error("Mismatched MCP response ID");

      if (message.error) {
        throw new Error(message.error.message || `JSON-RPC error ${message.error.code ?? "unknown"}`);
      }
      return message.result;
    } finally {
      signal.removeEventListener("abort", cancel);
    }
  }

  private async initSSEConnection(server: MCPServerConfig): Promise<void> {
    const sseUrl = server.sseUrl;
    if (!sseUrl) {
      throw new Error(`SSE server ${server.id} is missing sseUrl`);
    }

    const [{ Client }, { SSEClientTransport }, { ProgressNotificationSchema }] = await Promise.all([
      import("@modelcontextprotocol/sdk/client/index.js"),
      import("@modelcontextprotocol/sdk/client/sse.js"),
      import("@modelcontextprotocol/sdk/types.js"),
    ]);
    const client = new Client({ name: "catui-agent", version: "1" });
    // Keep the same token across transports. The final response and last progress
    // event may share one SSE chunk, before SDK notification callbacks run.
    client.setNotificationHandler(ProgressNotificationSchema, message => this.progress(server.id, message));
    const transport = new SSEClientTransport(new URL(sseUrl), {
      fetch: async (url, init) => {
        const headers = new Headers(await this.buildHttpHeaders(server));
        headers.delete("Content-Type");
        new Headers(init?.headers).forEach((value, key) => headers.set(key, value));
        return fetch(url, { ...init, headers, redirect: "error" });
      },
    });
    this.stopServer(server.id);
    this.sseSessions.set(server.id, client);
    const timeout = server.initTimeout ?? 20_000;
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        client.connect(transport, { timeout }),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("SSE handshake timed out")), timeout);
        }),
      ]);
      this.tasks.set(server.id, taskCapabilities(client.getServerCapabilities()));
    } finally {
      clearTimeout(timer);
    }
  }

  private async initializeServer(serverId: string): Promise<void> {
    const server = this.servers.get(serverId);
    const isNpx = server?.command?.toLowerCase().includes("npx") ?? false;
    const isWindows = process.platform === "win32";

    // Give server a moment to initialize
    const baseDelay = isWindows && isNpx ? 1500 : 500;
    await new Promise((resolve) => setTimeout(resolve, baseDelay));

    const initTimeout = server?.initTimeout ?? 20_000;

    const initialize = (version: string) => this.sendRequest<Record<string, unknown>>(serverId, "initialize", {
      protocolVersion: version, capabilities: {}, clientInfo: { name: "catui-agent", version: "1" },
    }, initTimeout);
    const info = await initialize(protocolVersion).catch(() => initialize("2024-11-05"))
      .catch(() => initialize("2024-10-07"));
    this.tasks.set(serverId, taskCapabilities(info?.capabilities));
    this.sendNotification(serverId, "notifications/initialized");
  }

  private normalizeToolRecord(serverId: string, tool: unknown): MCPTool | null {
    if (!tool || typeof tool !== "object") return null;
    const obj = tool as Record<string, unknown>;
    const name = obj.name;
    const description = typeof obj.description === "string" ? obj.description : "";
    if (typeof name !== "string") {
      return null;
    }
    const inputSchema =
      obj.inputSchema && typeof obj.inputSchema === "object"
        ? (obj.inputSchema as Record<string, unknown>)
        : { type: "object", properties: {}, additionalProperties: true };

    const support = (obj.execution as { taskSupport?: unknown } | undefined)?.taskSupport;
    return {
      name: `${serverId}/${name}`,
      taskSupport: support === "optional" || support === "required" ? support : undefined,
      displayName:
        typeof obj.title === "string"
          ? obj.title
          : typeof obj.displayName === "string"
            ? obj.displayName
            : undefined,
      description,
      inputSchema,
      serverId,
    };
  }

  private async loadToolsForServer(serverId: string): Promise<MCPTool[]> {
    const tools: MCPTool[] = [];
    let cursor: string | undefined;

    while (true) {
      const result = (await this.sendRequest<Record<string, unknown>>(
        serverId,
        "tools/list",
        cursor ? { cursor } : {},
        20_000,
      )) as Record<string, unknown>;

      const pageTools = Array.isArray(result.tools) ? result.tools : [];
      for (const t of pageTools) {
        const normalized = this.normalizeToolRecord(serverId, t);
        if (normalized) tools.push(normalized);
      }

      const nextCursor =
        typeof result.nextCursor === "string"
          ? result.nextCursor
          : typeof result.cursor === "string"
            ? result.cursor
            : undefined;

      if (!nextCursor || nextCursor === cursor) break;
      cursor = nextCursor;
    }

    this.serverTools.set(serverId, tools);
    return tools;
  }

  /**
   * Initialize the configured transport and cache its tools.
   */
  async startServer(serverId: string): Promise<boolean> {
    const server = this.servers.get(serverId);
    if (!server) {
      throw new Error(`Server ${serverId} not found`);
    }

    if (server.transport === "http") {
      try {
        await this.ensureHttpInitialized(server);
        await this.loadToolsForServer(serverId);
        return true;
      } catch (error) {
        logMcpStartupFailure("http", serverId, error);
        return false;
      }
    }

    if (server.transport === "sse") {
      try {
        await this.initSSEConnection(server);
        await this.loadToolsForServer(serverId);
        return true;
      } catch {
        this.stopServer(serverId);
        mcpLog(`[MCP] SSE init failed ${serverId}`);
        return false;
      }
    }

    // Check if already running
    if (this.serverRuntimes.has(serverId)) {
      return true;
    }

    const attempts = this.getSpawnAttempts(server);
    let lastError: unknown;

    for (const attempt of attempts) {
      try {
        // Default to current working directory if not specified
        const workDir = server.cwd || process.cwd();
        const serverProcess = await this.spawnProcess(attempt, {
          ...process.env,
          ...server.env,
        }, workDir);

        const runtime: ServerRuntime = {
          process: serverProcess,
          buffer: Buffer.alloc(0),
          nextRequestId: 1,
          pendingRequests: new Map(),
        };
        this.serverRuntimes.set(serverId, runtime);
        this.attachStdoutParser(serverId, runtime);

        await this.initializeServer(serverId);
        await this.loadToolsForServer(serverId);
        return true;
      } catch (error) {
        lastError = error;
        this.stopServer(serverId);
      }
    }

    logMcpStartupFailure("stdio", serverId, lastError);
    return false;
  }

  /**
   * Stop an MCP server
   */
  stopServer(serverId: string): void {
    const server = this.servers.get(serverId);
    for (const op of this.operations.values()) {
      if (op.serverId === serverId) op.controller.abort();
    }
    this.tasks.delete(serverId);

    this.serverTools.delete(serverId);
    const sse = this.sseSessions.get(serverId);
    this.sseSessions.delete(serverId);
    void sse?.close().catch(() => {});

    const httpSession = this.httpSessions.get(serverId);
    if (server?.transport === "http" && httpSession?.sessionId && server.url) {
      void this.buildHttpHeaders(server, httpSession.sessionId)
        .then((headers) =>
          fetch(server.url!, {
            method: "DELETE",
            headers,
          }),
        )
        .catch(() => {
        // Ignore termination failures from HTTP MCP servers.
        });
    }

    this.httpSessions.delete(serverId);
    const runtime = this.serverRuntimes.get(serverId);
    if (runtime) {
      for (const pending of runtime.pendingRequests.values()) {
        clearTimeout(pending.timer);
        pending.reject(new Error(`MCP server ${serverId} stopped`));
      }
      runtime.pendingRequests.clear();
      runtime.process.kill();
      this.serverRuntimes.delete(serverId);
    }
  }

  /**
   * Stop all running servers
   */
  stopAllServers(): void {
    const serverIds = new Set<string>([
      ...this.serverRuntimes.keys(),
      ...this.httpSessions.keys(),
      ...this.sseSessions.keys(),
    ]);
    for (const serverId of serverIds) {
      this.stopServer(serverId);
    }
  }

  /**
   * List available tools from all servers
   */
  async listTools(serverId?: string): Promise<MCPTool[]> {
    const tools: MCPTool[] = [];

    if (serverId) {
      if (!this.serverTools.has(serverId)) {
        try {
          await this.loadToolsForServer(serverId);
        } catch {
          // keep cache miss as empty list
        }
      }
      const serverTools = this.serverTools.get(serverId) || [];
      tools.push(...serverTools);
    } else {
      for (const [id] of this.servers.entries()) {
        if (!this.serverTools.has(id)) {
          try {
            await this.loadToolsForServer(id);
          } catch {
            // skip unavailable servers
          }
        }
        tools.push(...(this.serverTools.get(id) || []));
      }
    }

    return tools;
  }

  /**
   * Call an MCP tool
   */
  async callTool(
    toolName: string, args: Record<string, unknown>, timeoutMs?: number, op: Operation = {},
  ): Promise<MCPToolResult> {
    const [serverId, ...name] = toolName.split("/");
    return this.execute(serverId, { name: name.join("/"), args, timeoutMs }, op);
  }

  supportsTasks(serverId: string): boolean {
    return this.tasks.get(serverId)?.calls === true;
  }

  hasActiveOperations(serverId: string): boolean {
    return [...this.operations.values()].some(op => op.serverId === serverId);
  }

  credentialFingerprint(provider: string): string | undefined {
    return this.authStorage.credentialFingerprint(provider);
  }

  async resumeTask(serverId: string, taskId: string, op: Operation = {}): Promise<MCPToolResult> {
    return this.execute(serverId, { taskId }, op);
  }

  private async execute(
    serverId: string, input: { taskId: string } | { name: string; args: Record<string, unknown>; timeoutMs?: number },
    operation: Operation,
  ): Promise<MCPToolResult> {
    const token = randomUUID();
    const controller = new AbortController();
    this.operations.set(token, { serverId, controller, notify: operation.onProgress });
    try {
      const server = this.servers.get(serverId);
      if (!server) throw new Error(`Server ${serverId} not found`);
      const timeout = ("timeoutMs" in input ? input.timeoutMs : undefined) ?? server.toolTimeout ?? 20_000;
      const signals = [controller.signal, AbortSignal.timeout(server.taskTimeout ?? 1_800_000)];
      if (operation.signal) signals.push(operation.signal);
      const op = { signal: AbortSignal.any(signals), onProgress: operation.onProgress };
      const send = (method: string, params: Record<string, unknown>, options: Operation) =>
        this.sendRequest<Record<string, unknown>>(serverId, method, params, timeout, options);
      const supported = this.supportsTasks(serverId);
      const cancel = this.tasks.get(serverId)?.cancel === true;
      let result: Record<string, unknown>;
      if ("taskId" in input) {
        if (!supported) throw new Error("Server does not advertise tool tasks");
        // A resumed task may outlive the caller. Cancelling this wait never cancels the original work.
        result = await followTask(input.taskId, undefined, send, op, false);
      } else {
        const support = this.serverTools.get(serverId)?.find(t => t.name === `${serverId}/${input.name}`)?.taskSupport;
        if (support === "required" && !supported) throw new Error("Required MCP task capability missing");
        const task = supported && support !== undefined;
        result = await send("tools/call", {
          name: input.name, arguments: input.args,
          ...(task ? { task: {} } : {}),
          ...(op.onProgress ? { _meta: { progressToken: token } } : {}),
        }, op);
        if (task && result.task) {
          result = await followTask((result.task as { taskId: string }).taskId, result.task, send, op, cancel);
        } else if (support === "required") throw new Error("Missing MCP task response");
      }
      return asToolResult(result, "name" in input ? input.name : input.taskId);
    } catch (error) {
      operation.signal?.throwIfAborted();
      const message = `MCP request failed: ${formatUnknownError(error)}. Outcome may be unknown. Verify before retrying.`;
      return { content: [{ type: "text", text: message }], error: message };
    } finally {
      this.operations.delete(token);
    }
  }

  /**
   * Check if a tool exists
   */
  hasTool(toolName: string): boolean {
    const [serverId] = toolName.split("/");
    return this.servers.has(serverId);
  }
}
