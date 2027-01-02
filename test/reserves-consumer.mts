/**
 * [WHO]: Legacy, opt-in and immutable observer declaration probes
 * [FROM]: Built public package exports and executable host example
 * [TO]: Standalone tsc --noEmit check
 * [HERE]: test/reserves-consumer.mts
 */
import { createAgentSession, type TurnTailSource } from "catui-agent";
import { createAudienceAccess, SessionManager } from "catui-agent/session";
import type { AudienceAccess, Origin } from "catui-protocol";
import { canRecall, NanoMemEngine, openEmbeddedMemory, type MemoryScope } from "catui-mem";
import { readInFlight, type LiveInput } from "../docs/in-flight.mjs";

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

function inspect(live: Iterable<LiveInput>) {
  const [row] = readInFlight(access, live);
  // @ts-expect-error Observers cannot control a session.
  row.session.abort();
  // @ts-expect-error Queue state is read-only.
  row.pending++;
  // @ts-expect-error Resource observations are immutable.
  row.held.push("resource");
}

async function embedded(memoryDir: string) {
  const options = { access, memoryDir, project: "sample" };
  const turn = await openEmbeddedMemory(options).begin("task");
  const context: TurnTailSource = turn.context;
  await createAgentSession({ turnTail: [context] });
  turn.discard();
  // @ts-expect-error Learning requires an LLM.
  openEmbeddedMemory({ ...options, mode: "learn" });
}
