/**
 * [WHO]: SessionStats, context usage and optional request budget attribution
 * [FROM]: Agent/AI message types and session compaction accounting
 * [TO]: AgentSession and regression tests
 * [HERE]: core/runtime/session-queries.ts - pure snapshot queries
 */
import type { AgentMessage } from "@catui/agent-core";
import { dirname } from "node:path";
import type { AssistantMessage, Model } from "@catui/ai/types";
import { DEFAULT_PROVIDER_MAX_OUTPUT_TOKENS } from "../model/custom-providers.js";
import type { ContextUsage } from "../extensions-host/index.js";
import { latestOnCheckedBranch } from "../session/session-history.js";
import type { SessionEntry } from "../session/session-manager.js";
import { calculateContextTokens, estimateContextTokens } from "../session/compaction/index.js";

/** Session statistics for /session command */
export interface SessionStats {
  sessionFile: string | undefined;
  sessionId: string;
  userMessages: number;
  assistantMessages: number;
  toolCalls: number;
  toolResults: number;
  totalMessages: number;
  tokens: {
    input: number;
    output: number;
    cacheRead: number;
    cacheWrite: number;
    total: number;
  };
  cost: number;
}

export function getSessionStats(messages: AgentMessage[], sessionFile: string | undefined, sessionId: string): SessionStats {
  const state = { messages };
  const userMessages = state.messages.filter((m) => m.role === "user").length;
  const assistantMessages = state.messages.filter(
    (m) => m.role === "assistant",
  ).length;
  const toolResults = state.messages.filter(
    (m) => m.role === "toolResult",
  ).length;

  let toolCalls = 0;
  let totalInput = 0;
  let totalOutput = 0;
  let totalCacheRead = 0;
  let totalCacheWrite = 0;
  let totalCost = 0;

  for (const message of state.messages) {
    if (message.role === "assistant") {
      const assistantMsg = message as AssistantMessage;
      toolCalls += assistantMsg.content.filter(
        (c) => c.type === "toolCall",
      ).length;
      totalInput += assistantMsg.usage.input;
      totalOutput += assistantMsg.usage.output;
      totalCacheRead += assistantMsg.usage.cacheRead;
      totalCacheWrite += assistantMsg.usage.cacheWrite;
      totalCost += assistantMsg.usage.cost.total;
    }
  }

  return {
    sessionFile,
    sessionId,
    userMessages,
    assistantMessages,
    toolCalls,
    toolResults,
    totalMessages: state.messages.length,
    tokens: {
      input: totalInput,
      output: totalOutput,
      cacheRead: totalCacheRead,
      cacheWrite: totalCacheWrite,
      total: totalInput + totalOutput + totalCacheRead + totalCacheWrite,
    },
    cost: totalCost,
  };
}

interface RequestBudget {
  systemPrompt: string;
  project: readonly { path: string; content: string; persona?: boolean }[];
  shadowed?: readonly { path: string; winner: string }[];
  cwd?: string;
  agentDir?: string;
  additions?: ReadonlyMap<string, number>;
  schemas: { visible: readonly unknown[]; deferred: number; toolTokens: number; hint: string };
}

export function getContextUsage(messages: AgentMessage[], model: Model<any> | undefined, branchEntries: SessionEntry[], input?: RequestBudget): ContextUsage | undefined {
  if (!model) return undefined;

  const contextWindow = model.contextWindow ?? 0;
  if (contextWindow <= 0) return undefined;

  // After compaction, the last assistant usage reflects pre-compaction context size.
  // We can only trust usage from an assistant that responded after the latest compaction.
  // If no such assistant exists, context token count is unknown until the next LLM response.
  const latestCompaction = latestOnCheckedBranch(branchEntries);

  if (latestCompaction) {
    // Check if there's a valid assistant usage after the compaction boundary
    const compactionIndex = branchEntries.lastIndexOf(latestCompaction);
    let hasPostCompactionUsage = false;
    for (let i = branchEntries.length - 1; i > compactionIndex; i--) {
      const entry = branchEntries[i];
      if (entry.type === "message" && entry.message.role === "assistant") {
        const assistant = entry.message;
        if (
          assistant.stopReason !== "aborted" &&
          assistant.stopReason !== "error"
        ) {
          const contextTokens = calculateContextTokens(assistant.usage);
          if (contextTokens > 0) {
            hasPostCompactionUsage = true;
          }
          break;
        }
      }
    }

    if (!hasPostCompactionUsage) {
      return { tokens: null, contextWindow, percent: null };
    }
  }

  const estimate = estimateContextTokens(messages);
  if (input) {
    const { schemas, systemPrompt, project } = input;
    const fixed = Math.ceil(Buffer.byteLength(systemPrompt + schemas.hint) / 4);
    let projectBytes = 0;
    const sources = project.map(file => {
      const included = systemPrompt.includes(file.persona ? file.content : `## ${file.path}\n\n${file.content}`);
      const scope = file.persona ? "persona" : dirname(file.path) === input.agentDir ? "profile" :
        dirname(file.path) === input.cwd ? "project" : "inherited";
      const bytes = included ? Buffer.byteLength(file.content) : 0;
      if (!file.persona) projectBytes += bytes;
      return { path: file.path, scope, tokens: Math.ceil(bytes / 4), skipped: included ? undefined : "replaced" };
    });
    for (const row of input.shadowed ?? []) {
      sources.push({ path: row.path, scope: "rule", tokens: 0, skipped: "shadowed by " + row.winner });
    }
    const projectTokens = Math.min(fixed, Math.ceil(projectBytes / 4));
    let system = fixed - projectTokens;
    const extensions: Record<string, number> = Object.create(null);
    for (const [path, bytes] of input.additions ?? []) {
      const id = path.replaceAll("\\", "/").split("/").slice(-3).join("/");
      const tokens = Math.min(system, Math.ceil(bytes / 4));
      extensions[id] = (extensions[id] ?? 0) + tokens;
      system -= tokens;
    }
    // The last provider usage already includes the instructions and tool definitions.
    const measured = estimate.usageTokens > 0;
    const tokens = estimate.tokens + (measured ? 0 : fixed + schemas.toolTokens);
    const output = Math.min(DEFAULT_PROVIDER_MAX_OUTPUT_TOKENS, model.maxTokens, contextWindow);
    return { tokens, contextWindow, percent: 100 * tokens / contextWindow, budget: {
      system, project: projectTokens, sources, extensions, tools: schemas.toolTokens,
      visible: schemas.visible.length, deferred: schemas.deferred,
      history: Math.max(0, tokens - fixed - schemas.toolTokens),
      output, available: Math.max(0, contextWindow - tokens - output), measured,
    } };
  }
  const percent = (estimate.tokens / contextWindow) * 100;

  return {
    tokens: estimate.tokens,
    contextWindow,
    percent,
  };
}

export function extractUserMessageText(content: string | Array<{ type: string; text?: string }>): string {
  return typeof content === "string" ? content : content.filter(c => c.type === "text").map(c => c.text).join("");
}
