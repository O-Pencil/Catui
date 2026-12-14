/**
 * [WHO]: McpConnection, account-scoped remote tools and revocable session grants
 * [FROM]: MCP Streamable HTTP client, ConnectionOAuth, Catui tool definitions
 * [TO]: Embedded applications via catui-agent/runtime
 * [HERE]: Own the transport independently of any single AgentSession
 */
import { AsyncLocalStorage } from "node:async_hooks";
import type { Client } from "@modelcontextprotocol/sdk/client/index.js";
import type { Tool } from "@modelcontextprotocol/sdk/types.js";
import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";
import { Type } from "@sinclair/typebox";
import type { ToolDefinition } from "../extensions-host/types.js";
import { ConnectionOAuth, trustedUrl, type McpOAuthOptions, type ScopeChallenge } from "./connection-oauth.js";
import { toSafeToolName } from "./mcp-adapter.js";

/** Use an opaque, model-visible id per account, not a username or secret. */
export interface McpConnectionOptions {
  id: string;
  url: string;
  auth?: ({ type: "oauth" } & McpOAuthOptions) | {
    type: "apiKey";
    getKey(): Promise<string | undefined>;
    header?: string;
    scheme?: "bearer" | "raw";
  };
}

/** Snapshot state, with no transport or credential contents. */
export type McpConnectionStatus = "disconnected" | "connecting" | "ready" | "authorization_required" | "failed";

/** One owner per remote account. Share this object, not its credentials, across sessions. */
export class McpConnection {
  readonly #id: string;
  readonly #endpoint: string;
  readonly #oauth?: ConnectionOAuth;
  readonly #apiKey?: Extract<McpConnectionOptions["auth"], { type: "apiKey" }>;
  #status: McpConnectionStatus | ScopeChallenge = "disconnected";
  #controller?: AbortController;
  #client?: Client;
  #tools = new Map<string, Tool>();
  #stopping = Promise.resolve();
  // The MCP transport uses a connection-wide signal, not the caller's request signal.
  #request = new AsyncLocalStorage<AbortSignal>();

  constructor({ id, url, auth }: McpConnectionOptions) {
    if (!/^[a-z][a-z0-9-]{0,31}$/.test(id)) throw new Error("Invalid MCP account id");
    this.#id = id;
    this.#endpoint = trustedUrl(url).href;
    if (auth?.type === "oauth") {
      this.#oauth = new ConnectionOAuth({ ...auth, registration: auth.registration && { ...auth.registration } }, this.#endpoint, id);
    } else if (auth) {
      this.#apiKey = { ...auth };
    }
  }

  /** Current connection state and raw names for the host's tool picker. */
  get snapshot() {
    const status: McpConnectionStatus = typeof this.#status === "string" ? this.#status : "authorization_required";
    return { id: this.#id, status, tools: status === "ready" ? [...this.#tools.keys()] : [] };
  }

  #transportFetch(signal: AbortSignal): FetchLike {
    const needsAuth = (challenge?: ScopeChallenge) => {
      if (!signal.aborted) this.#status = challenge ?? "authorization_required";
    };
    const oauthFetch = this.#oauth?.transportFetch(signal, () => this.#status === "connecting", needsAuth);
    return async (url, init) => {
      // Cleanup runs after grants have already been invalidated.
      const closing = init?.method === "DELETE";
      const request = closing ? undefined : this.#request.getStore();
      const signals = [closing ? AbortSignal.timeout(3000) : signal];
      if (request) signals.push(request);
      if (init?.signal) signals.push(init.signal);
      const combined = AbortSignal.any(signals);
      combined.throwIfAborted();
      if (String(url) !== this.#endpoint) throw new Error("Unexpected MCP endpoint");
      const headers = new Headers(init?.headers);
      if (this.#apiKey) {
        const key = await this.#apiKey.getKey();
        if (!key) {
          needsAuth();
          throw new Error("MCP credential unavailable");
        }
        headers.set(this.#apiKey.header ?? "Authorization", this.#apiKey.scheme === "raw" ? key : `Bearer ${key}`);
      }
      combined.throwIfAborted();
      const send = oauthFetch ?? fetch;
      const response = await send(url, { ...init, headers, redirect: "error", signal: combined });
      if (!signal.aborted && response.status === 404 && headers.has("mcp-session-id")) {
        this.#status = "failed";
      }
      if (response.status === 401) needsAuth();
      return response;
    };
  }

  /** Authenticate and discover tools. Reconnecting never restores old grants. */
  async connect(): Promise<void> {
    if (this.#status === "connecting") throw new Error("MCP connection in progress");
    const challenge = typeof this.#status === "object" ? this.#status : undefined;
    const stopped = this.disconnect();
    this.#status = "connecting";
    const controller = this.#controller = new AbortController();
    const { signal } = controller;
    try {
      await stopped;
      signal.throwIfAborted();
      await this.#oauth?.restore(signal, challenge).catch(error => {
        if (challenge && !signal.aborted) this.#status = challenge;
        throw error;
      });
      const [{ Client }, { StreamableHTTPClientTransport }] = await Promise.all([
        import("@modelcontextprotocol/sdk/client/index.js"),
        import("@modelcontextprotocol/sdk/client/streamableHttp.js"),
      ]);
      signal.throwIfAborted();
      const client = this.#client = new Client({ name: "Catui", version: "1" });
      const transport = new StreamableHTTPClientTransport(new URL(this.#endpoint), {
        fetch: this.#transportFetch(signal),
      });
      await client.connect(transport, { signal, timeout: 300_000 });
      const cursors = new Set<string>();
      const names = new Set<string>();
      let cursor: string | undefined;
      do {
        const page = await client.listTools({ cursor }, { signal });
        signal.throwIfAborted();
        for (const tool of page.tools) {
          const name = this.#name(tool.name).toLowerCase();
          if (names.has(name)) throw new Error("Ambiguous MCP tool names");
          names.add(name);
          this.#tools.set(tool.name, tool);
        }
        cursor = page.nextCursor;
        if (cursor && (cursors.has(cursor) || cursors.size >= 100)) throw new Error("Invalid MCP pagination");
        if (cursor) cursors.add(cursor);
      } while (cursor);
      if (this.snapshot.status !== "connecting") throw new Error("MCP handshake failed");
      this.#status = "ready";
    } catch {
      if (signal.aborted) throw new Error("MCP connection cancelled");
      const status = this.#failureStatus();
      const stopped = this.disconnect();
      this.#status = status;
      await stopped;
      throw new Error(status === "failed" ? "MCP connection failed" : "MCP authorization required");
    }
  }

  #failureStatus(): McpConnectionStatus | ScopeChallenge {
    if (typeof this.#status === "object" || this.#status === "authorization_required") return this.#status;
    return "failed";
  }

  #name(raw: string): string {
    return toSafeToolName(`${this.#id}/${raw}`);
  }

  /** Pass only these tools as customTools. Abort the optional signal to withdraw this grant. */
  grant(names: readonly string[], lifetime?: AbortSignal): ToolDefinition[] {
    const client = this.#client;
    const signal = this.#controller?.signal;
    if (!client || !signal || this.#status !== "ready") throw new Error("MCP connection not ready");
    const active = () => !signal.aborted && !lifetime?.aborted && this.#status === "ready";
    return [...new Set(names)].map((name): ToolDefinition => {
      const tool = this.#tools.get(name);
      if (!tool) throw new Error("Unknown MCP tool");
      return {
        name: this.#name(name),
        label: `${this.#id}/${name}`,
        description: tool.description || name,
        parameters: Type.Unsafe(structuredClone(tool.inputSchema)),
        execute: async (_id, args, abort) => {
          if (!active()) throw new Error("MCP grant inactive");
          const request = AbortSignal.any([signal, ...(lifetime ? [lifetime] : []), ...(abort ? [abort] : [])]);
          request.throwIfAborted();
          const result = await this.#request.run(request, () => client.callTool(
            { name, arguments: args as Record<string, unknown> }, undefined, { signal: request },
          )).catch(() => {
            throw new Error(active() ? "MCP tool request failed" : "MCP grant inactive");
          });
          if (!active()) throw new Error("MCP grant inactive");
          if (result.isError) throw new Error("MCP tool returned an error");
          const blocks = Array.isArray(result.content) ? result.content : [];
          const content = blocks.map(block => {
            if (block.type === "image") {
              return { type: "image" as const, data: block.data, mimeType: block.mimeType };
            }
            const text = block.type === "text" ? block.text : JSON.stringify(block);
            return { type: "text" as const, text };
          });
          if (result.structuredContent !== undefined || !content.length) {
            const text = JSON.stringify(result.structuredContent ?? {});
            if (!content.some(block => block.type === "text" && block.text === text)) {
              content.push({ type: "text", text });
            }
          }
          return { content, details: undefined };
        },
      };
    });
  }

  /** Invalidate tools immediately, retaining credentials for the next connection. */
  disconnect(): Promise<void> {
    return this.#stop(false);
  }

  /** Disconnect and delete local OAuth data. Host-owned API keys must be removed by the host. */
  revoke(): Promise<void> {
    return this.#stop(true);
  }

  #stop(forget: boolean): Promise<void> {
    const client = this.#client;
    this.#client = undefined;
    this.#tools.clear();
    this.#status = "disconnected";
    this.#controller?.abort();
    this.#controller = undefined;
    const stopped = this.#stopping.then(async () => {
      const transport = client?.transport;
      if (transport?.sessionId && "terminateSession" in transport && typeof transport.terminateSession === "function") {
        let timer: NodeJS.Timeout | undefined;
        try {
          await Promise.race([
            transport.terminateSession(),
            new Promise<void>(resolve => { timer = setTimeout(resolve, 3000); }),
          ]);
        } catch {
          // Remote cleanup is best-effort; local revocation must always proceed.
        } finally {
          clearTimeout(timer);
        }
      }
      await Promise.all([client?.close(), this.#oauth?.stop(forget)]);
    });
    this.#stopping = stopped.catch(() => {});
    return stopped;
  }
}
