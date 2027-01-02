/**
 * [WHO]: Legacy and opt-in declaration probes
 * [FROM]: Built public package exports
 * [TO]: Standalone tsc --noEmit check
 * [HERE]: test/reserves-consumer.mts
 */
import { createAgentSession, type TurnTailSource } from "catui-agent";
import { createAudienceAccess, SessionManager } from "catui-agent/session";
import type { AudienceAccess, Origin } from "catui-protocol";
import { canRecall, NanoMemEngine, type MemoryScope } from "catui-mem";

const source: TurnTailSource = async ({ sessionId, signal }) => signal?.aborted ? undefined : sessionId;
void createAgentSession({ sessionManager: SessionManager.inMemory() });
void createAgentSession({ turnTail: [source, () => undefined] });
const origin: Origin = { agentId: "tenant/bot", threadId: "main", surface: "private",
  audience: { kind: "private", audienceId: "tenant/user" } };
const access: AudienceAccess = createAudienceAccess(origin, () => true);
void createAgentSession({ sessionManager: SessionManager.inMemory(".", undefined, access), turnTail: [source] });
const legacy = new NanoMemEngine({ defaultScope: { agentId: "legacy" } });
void legacy.searchEntries("topic");
const scope: MemoryScope = { agentId: origin.agentId, origin, visibility: origin.audience, project: "sample" };
const protectedEngine = new NanoMemEngine({ memoryDir: "fixtures", access, defaultScope: scope });
void protectedEngine.searchEntries("topic");
canRecall(scope, access);
