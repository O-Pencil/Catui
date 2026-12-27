/**
 * [WHO]: createSendMessageTool — the "SendMessage" tool for addressing named running agents
 * [FROM]: Depends on @catui/agent-core, @sinclair/typebox, ./agent-registry, ./sub-agent-backend
 * [TO]: Consumed by core/runtime/agent-session.ts (tool registration alongside Agent/Task tools)
 * [HERE]: core/sub-agent/send-message-tool.ts - SendMessage tool per CC §XI (inter-agent messaging)
 * [COVENANT]: Change message protocol → update agent-input-output.ts
 */

import type { AgentTool } from "@catui/agent-core";
import { type Static, Type } from "@sinclair/typebox";
import type { AgentDefinitionRegistry } from "./agent-registry.js";
import type { InProcessSubAgentBackend } from "./sub-agent-backend.js";

// ============================================================================
// Constants
// ============================================================================

export const SEND_MESSAGE_TOOL_NAME = "SendMessage";

// ============================================================================
// Input Schema (CC §XI — SendMessage)
// ============================================================================

const sendMessageSchema = Type.Object({
  to: Type.String({ minLength: 1, description: "A named child running in this session." }),
  message: Type.String({ minLength: 1, maxLength: 12000 }),
  mode: Type.Optional(Type.Union([Type.Literal("steer"), Type.Literal("followUp"), Type.Literal("notify")])),
});

export type SendMessageInput = Static<typeof sendMessageSchema>;

export function createSendMessageTool(
  config: { registry?: AgentDefinitionRegistry; backend?: InProcessSubAgentBackend } = {},
): AgentTool<typeof sendMessageSchema> {
  return {
    name: SEND_MESSAGE_TOOL_NAME,
    label: "SendMessage",
    description: "Send literal text to a running child. Use steer (default) to redirect, followUp for work after the turn, or notify to share information. A queued receipt does not imply consumption.",
    parameters: sendMessageSchema,
    execute: async (_toolCallId, { to, message, mode = "steer" }, signal) => {
      const live = config.backend?.live;
      const agentId = live?.find(to) ?? config.registry?.findAgentByName(to);
      try {
        signal?.throwIfAborted();
        if (!live) throw new Error("SendMessage backend unavailable");
        if (!agentId) throw new Error(`No running agent found with name '${to}'`);
        const receipt = await live.send(agentId, mode, message);
        return {
          content: [{ type: "text", text: `${mode} ${receipt.id} for ${to}: ${receipt.status}` }],
          details: { to, agentId, ...receipt, delivered: receipt.status === "consumed" },
        };
      } catch (error) {
        return {
          content: [{ type: "text", text: `Failed to deliver message: ${error instanceof Error ? error.message : String(error)}` }],
          details: { to, agentId, delivered: false, status: "failed", reason: "delivery_failed" },
          isError: true,
        };
      }
    },
  };
}
