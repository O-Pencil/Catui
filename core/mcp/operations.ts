/**
 * [WHO]: Tool progress routing, streamed HTTP responses and resumable MCP task polling
 * [FROM]: Node abortable timers and MCP wire types
 * [TO]: File-configured MCPClient and adapter
 * [HERE]: core/mcp/operations.ts - transport-independent operation lifecycle
 */
import { setTimeout as delay } from "node:timers/promises";
import type { MCPToolResult } from "./mcp-types.js";

export interface Progress {
  progress?: number;
  total?: number;
  message?: string;
  taskId?: string;
  status?: string;
}
export interface Operation {
  signal?: AbortSignal;
  onProgress?: (progress: Progress) => void;
}
export interface WireMessage {
  id?: number | string;
  method?: string;
  params?: Record<string, unknown>;
  result?: Record<string, unknown>;
  error?: { code?: number; message?: string; data?: unknown };
}

export function reportProgress(params: Record<string, unknown>, notify?: Operation["onProgress"]): void {
  if (!Number.isFinite(params.progress)) return;
  notify?.({
    progress: params.progress as number,
    total: Number.isFinite(params.total) ? params.total as number : undefined,
    message: typeof params.message === "string" ? params.message.slice(0, 1000) : undefined,
  });
}

/** Return on the matching response even when the server keeps the stream open. */
export async function readEventStream(response: Response, id: number, notify: (msg: WireMessage) => void): Promise<WireMessage> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Missing MCP response body");
  let buffer = "";
  const decoder = new TextDecoder();
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      if (done) buffer += "\n\n";
      let boundary: RegExpExecArray | null;
      while ((boundary = /\r?\n\r?\n/.exec(buffer))) {
        const event = buffer.slice(0, boundary.index);
        buffer = buffer.slice(boundary.index + boundary[0].length);
        const text = event.split(/\r?\n/).filter(line => line.startsWith("data:"))
          .map(line => line.slice(5).trimStart()).join("\n");
        if (!text) continue;
        const msg = JSON.parse(text) as WireMessage;
        if (msg.id === id && (msg.result !== undefined || msg.error)) return msg;
        if (msg.method === "notifications/progress") notify(msg);
      }
      if (done) throw new Error("MCP stream ended before the matching response");
    }
  } finally {
    void reader.cancel().catch(() => {});
  }
}

interface TaskState {
  taskId: string;
  status: string;
  statusMessage?: string;
  pollInterval?: number;
}

export function taskCapabilities(value: unknown) {
  const caps = value as { tasks?: { requests?: { tools?: { call?: object } }; cancel?: object } } | undefined;
  return { calls: !!caps?.tasks?.requests?.tools?.call, cancel: !!caps?.tasks?.cancel };
}

type Send = (method: string, params: Record<string, unknown>, op: Operation) => Promise<Record<string, unknown>>;

export async function followTask(
  taskId: string, initial: unknown, send: Send, op: Operation, canCancel: boolean,
): Promise<Record<string, unknown>> {
  if (!taskId || typeof taskId !== "string") throw new Error("Missing MCP task ID");
  let state = initial as TaskState | undefined;
  try {
    for (;;) {
      op.signal?.throwIfAborted();
      state ??= await send("tasks/get", { taskId }, op) as unknown as TaskState;
      if (state.taskId !== taskId) throw new Error("Unexpected MCP task identity");
      const { status, statusMessage, pollInterval } = state;
      op.onProgress?.({ taskId, status, message: statusMessage?.slice(0, 1000) });
      if (status === "completed" || status === "failed") {
        const result = await send("tasks/result", { taskId }, op);
        return status === "failed" ? { ...result, isError: true } : result;
      }
      if (status !== "working") throw new Error(`Task ${status}: ${statusMessage ?? "no detail"}`);
      const interval = Number.isFinite(pollInterval) ? Math.max(100, pollInterval!) : 1000;
      if (interval > 2147483647) throw new Error("Unsupported task polling interval");
      await delay(interval, undefined, { signal: op.signal });
      state = undefined;
    }
  } catch (error) {
    if (op.signal?.aborted && canCancel && (!state || state.status === "working")) {
      await send("tasks/cancel", { taskId }, { signal: AbortSignal.timeout(3000) }).catch(() => {});
    }
    throw new Error(`MCP task ${taskId}: ${String(error)}. Check the existing task before retrying the operation.`);
  }
}

export function asToolResult(result: Record<string, unknown>, name: string): MCPToolResult {
  const content: MCPToolResult["content"] = Array.isArray(result.content)
    ? result.content.map(item => ({
      type: item.type === "image" || item.type === "resource" ? item.type : "text",
      text: typeof item.text === "string" ? item.text : typeof item.message === "string" ? item.message : undefined,
      data: item,
    }))
    : [{ type: "text", text: JSON.stringify(result) }];
  const error = result.isError === true ? content.map(c => c.text).filter(Boolean).join("\n") || `MCP tool ${name} failed` : undefined;
  return { content, error };
}
