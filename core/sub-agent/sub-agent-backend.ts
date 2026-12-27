/**
 * [WHO]: InProcessSubAgentBackend class - in-process SubAgent backend, receipts and paired child events
 * [FROM]: Depends on core/runtime/sdk, ./sub-agent-types and ./live-agents
 * [TO]: Consumed by ./sub-agent-runtime, ./index.ts
 * [HERE]: core/sub-agent/sub-agent-backend.ts - in-process SubAgent implementation
 */

import type { CreateAgentSessionOptions } from "../runtime/sdk.js";
import type { AgentSession } from "../runtime/agent-session.js";
import type { AgentMessage } from "@catui/agent-core";
import type { AgentSessionEvent } from "../runtime/agent-session.js";
import type { SubAgentBackend, SubAgentEvent, SubAgentHandle, SubAgentSpec, SubAgentResult } from "./sub-agent-types.js";
import { readFile } from "node:fs/promises";
import { isAbsolute, resolve } from "node:path";
import { calculateTotalTokens, calculateTotalToolUseCount, calculateUsage } from "./agent-result-extractor.js";
import { LiveAgents } from "./live-agents.js";

/**
 * Factory function type for creating an AgentSession.
 * Injected by the caller (agent-session.ts) to avoid a circular dependency
 * between core/sub-agent/ and core/runtime/sdk.ts.
 */
export type CreateSessionFn = (
  options: CreateAgentSessionOptions,
) => Promise<{ session: AgentSession }>;

/**
 * In-process SubAgent backend.
 * Wraps createAgentSession() to run SubAgent in the same process.
 */
export class InProcessSubAgentBackend implements SubAgentBackend {
  readonly live: LiveAgents;

  constructor(private createSession: CreateSessionFn, scope?: () => string) {
    this.live = new LiveAgents(scope);
  }

  async spawn(spec: SubAgentSpec & { agentName?: string }): Promise<SubAgentHandle> {
    const id = spec.agentId ?? crypto.randomUUID();
    const agentId = spec.agentId;

    // Create an internal AbortController that can be triggered by external signal or timeout
    const internalAbortController = new AbortController();
    if (agentId) this.live.reserve(agentId, spec.agentName, spec.description || spec.agentType || "Agent", () => internalAbortController.abort());

    // Forward external signal abort to internal controller
    const signalHandler = () => {
      if (!internalAbortController.signal.aborted) {
        internalAbortController.abort();
      }
    };
    spec.signal.addEventListener("abort", signalHandler);
    if (spec.signal.aborted) signalHandler();

    // Create agent session with our internal signal
    const options: CreateAgentSessionOptions = {
      cwd: spec.cwd,
      tools: spec.tools,
      toolPermission: spec.toolPermission,
      signal: internalAbortController.signal,
      model: spec.model,
    };

    let prompt: string;
    let session: AgentSession;
    try {
      prompt = await buildPromptWithContextFiles(spec);
      internalAbortController.signal.throwIfAborted();
      ({ session } = await this.createSession(options));
      if (internalAbortController.signal.aborted) {
        session.dispose?.();
        internalAbortController.signal.throwIfAborted();
      }
      if (agentId) this.live.ready(agentId, session);
    } catch (error) {
      spec.signal.removeEventListener("abort", signalHandler);
      if (agentId) this.live.finish(agentId, { success: false, error: String(error) }, internalAbortController.signal.aborted);
      throw error;
    }
    const unsubscribe = session.subscribe((event) => {
      if (agentId && event.type === "message_end") this.live.consumed(agentId, event.message);
      const subAgentEvent = toSubAgentEvent(id, event, spec.parentToolCallId);
      if (subAgentEvent) {
        spec.onEvent?.(subAgentEvent);
      }
    });
    const timeoutMs = spec.timeoutMs;

    let status: "running" | "done" | "aborted" | "error" = "running";
    let result: SubAgentResult | undefined;

    // Set up timeout if specified
    let timeoutId: ReturnType<typeof setTimeout> | undefined;
    if (timeoutMs !== undefined) {
      timeoutId = setTimeout(() => {
        if (status === "running") {
          internalAbortController.abort();
        }
      }, timeoutMs);
    }

    // Start the prompt
    const promptPromise = (async () => {
      try {
        spec.onEvent?.({
          type: "agent_start",
          subAgentId: id,
          timestamp: Date.now(),
          agentType: spec.agentType ?? "Agent",
          description: spec.description ?? "",
          isAsync: spec.isAsync ?? false,
          parentToolCallId: spec.parentToolCallId,
        });
        await session.prompt(prompt, {
          images: spec.images,
        });
        internalAbortController.signal.throwIfAborted();
        status = "done";

        // Extract the last assistant message as the result
        const assistantMessages = session.messages.filter(isAssistantMessage);
        const lastAssistant = assistantMessages[assistantMessages.length - 1];
        if (lastAssistant?.stopReason === "error" || lastAssistant?.stopReason === "aborted") {
          throw new Error(lastAssistant.errorMessage || "Agent response stopped unexpectedly");
        }
        const responseText = lastAssistant ? extractTextFromContent(lastAssistant.content) : "";

        // Compute usage metadata from session messages (CC §11.2)
        const messages = session.messages;
        result = {
          success: true,
          response: responseText,
          totalTokens: calculateTotalTokens(messages),
          totalToolUseCount: calculateTotalToolUseCount(messages),
          usage: calculateUsage(messages),
        };
      } catch (error: unknown) {
        if (error instanceof Error && error.name === "AbortError") {
          status = "aborted";
          result = {
            success: false,
            error: "Aborted",
          };
        } else {
          status = "error";
          result = {
            success: false,
            error: error instanceof Error ? error.message : String(error),
          };
        }
      } finally {
        if (spec.exitHook && result) {
          try {
            await spec.exitHook(result);
          } catch (error: unknown) {
            status = "error";
            result = {
              success: false,
              error: `exitHook failed: ${error instanceof Error ? error.message : String(error)}`,
            };
          }
        }
        if (timeoutId !== undefined) {
          clearTimeout(timeoutId);
        }
        // Clean up signal handler
        spec.signal.removeEventListener("abort", signalHandler);
        // Clean up session tracking (CC §XI)
        unsubscribe();
        if (agentId) this.live.finish(agentId, result, internalAbortController.signal.aborted);
        else session.dispose?.();
        spec.onEvent?.({
          type: "agent_end",
          subAgentId: id,
          timestamp: Date.now(),
          success: result?.success ?? false,
          error: result?.error,
          parentToolCallId: spec.parentToolCallId,
        });
      }
    })();

    return {
      id,
      get status() {
        return status;
      },
      async result(): Promise<SubAgentResult> {
        await promptPromise;
        return (
          result ?? {
            success: false,
            error: "No result available",
          }
        );
      },
      async abort(): Promise<void> {
        internalAbortController.abort();
        await session.abort();
      },
      async terminate(): Promise<void> {
        internalAbortController.abort();
        await session.abort();
      },
    };
  }

  /**
   * Get a running agent's session by agent ID (for SendMessage routing, CC §XI).
   * Returns undefined if the agent is not running or has completed.
   */
  getSession(agentId: string): { session: AgentSession; abort: () => void } | undefined {
    return this.live.get(agentId);
  }
}

function isAssistantMessage(message: AgentMessage): message is AgentMessage & { role: "assistant"; content: unknown } {
  return message.role === "assistant" && "content" in message;
}

function toSubAgentEvent(subAgentId: string, event: AgentSessionEvent, parentToolCallId?: string): SubAgentEvent | undefined {
  const timestamp = Date.now();
  switch (event.type) {
    case "message_update":
      return {
        type: "message_update",
        subAgentId,
        timestamp,
        text: extractMessageText(event.message),
        deltaType: event.assistantMessageEvent.type,
      };
    case "message_end":
      return {
        type: "message_end",
        subAgentId,
        timestamp,
        text: extractMessageText(event.message),
      };
    case "tool_execution_start":
      return {
        type: "tool_start",
        toolCallId: event.toolCallId,
        subAgentId,
        timestamp,
        toolName: event.toolName,
        args: event.args,
        parentToolCallId,
      };
    case "tool_execution_update":
      return {
        type: "tool_update",
        subAgentId,
        timestamp,
        toolName: event.toolName,
        partialResult: event.partialResult,
      };
    case "tool_execution_end":
      return {
        type: "tool_end",
        toolCallId: event.toolCallId,
        subAgentId,
        timestamp,
        toolName: event.toolName,
        isError: event.isError,
        result: event.result,
        durationMs: event.durationMs,
        parentToolCallId,
      };
    default:
      return undefined;
  }
}

function extractTextFromContent(content: unknown): string {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) {
    return content
      .filter((part): part is { type: "text"; text: string } =>
        typeof part === "object" && part !== null && "type" in part && part.type === "text" && typeof (part as { text?: unknown }).text === "string"
      )
      .map((part) => part.text)
      .join("\n");
  }
  return "";
}

function extractMessageText(message: unknown): string {
  if (typeof message !== "object" || message === null || !("content" in message)) {
    return "";
  }
  return extractTextFromContent((message as { content?: unknown }).content);
}

async function buildPromptWithContextFiles(spec: SubAgentSpec): Promise<string> {
  if (!spec.contextFiles?.length) {
    return spec.prompt;
  }

  const chunks: string[] = [];
  for (const filePath of spec.contextFiles) {
    const absolutePath = isAbsolute(filePath) ? filePath : resolve(spec.cwd, filePath);
    try {
      const content = await readFile(absolutePath, "utf8");
      chunks.push(`### ${filePath}\n\`\`\`\n${content}\n\`\`\``);
    } catch (error: unknown) {
      chunks.push(
        `### ${filePath}\n(unavailable: ${error instanceof Error ? error.message : String(error)})`,
      );
    }
  }

  return [
    "The following files are injected as current task context. Treat them as read-only context unless the task instructions explicitly allow updates.",
    "",
    ...chunks,
    "",
    spec.prompt,
  ].join("\n");
}
