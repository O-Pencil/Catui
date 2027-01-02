/**
 * [WHO]: Standalone extension-free memory package declaration and runtime probe
 * [FROM]: Public catui-mem and catui-protocol exports
 * [TO]: Offline package resolution check
 * [HERE]: test/embedded-consumer.mts
 */
import { openEmbeddedMemory, type LlmFn } from "catui-mem";
import type { AudienceAccess } from "catui-protocol";

const access: AudienceAccess = {
  origin: { agentId: "probe", threadId: "thread", surface: "private",
    audience: { kind: "private", audienceId: "owner" } },
  canRead: ({ origin, visibility }) => origin === access.origin && visibility === access.origin.audience,
};
const options = { access, memoryDir: process.argv[2], project: "probe" };
const llm: LlmFn = async () => { throw new Error("Unexpected call"); };
const reader = openEmbeddedMemory(options);
const turn = await reader.begin("empty");
if (await turn.context() !== undefined) throw new Error("Unexpected recall");
await turn.finish();
const writer = openEmbeddedMemory({ ...options, mode: "learn", llm });
(await writer.begin("aborted")).discard();
