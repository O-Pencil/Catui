---
name: sdk
description: Use when the user asks how to embed Catui programmatically (createAgentSession).
surface: catui-agent, catui-agent/runtime
owner: core/runtime/sdk.ts  # DIP P2 anchor — read its AGENT.md member list to find code
status: active
---

# SDK Integration

Use `npm install catui-agent` in a Node.js host. You do not need to install a global CLI or run a separate server.

## Request-only host context

On the R1/R2 branch, pass ordered `TurnTailSource` functions as `turnTail` to `createAgentSession`. Each receives a frozen request with the current `sessionId` and optional abort signal. A source can return text, undefined or a promise of either. After extension context hooks, the SDK appends nonblank values as one untrusted JSON array in a user message. This works with extensions disabled. An empty array adds no message. The record stays out of session events, compaction and replay. Model replies and tool actions can still reflect it.

Resolve dispatch ownership and permission from authenticated host state. Return undefined when idle. Check the dispatch again after asynchronous work and throw on stale ownership or revocation. Render each request independently, including tool continuations and retries. Clear host inputs on completion, cancellation, switch and disposal. Moving a tail preserves the preceding request bytes but may reduce reuse of later tool steps.

## Observing a serialized dispatch

The [typed host example](in-flight.mts) uses the public session subscription and getters. It adds no SDK export. Pass the active dispatches for one Bot to `readInFlight`, with the observer's turn ID when running. A waiting lane can inspect the authorized predecessor. Keep the returned snapshots internal to the authorized request. They grant no rights.

Wrap the existing prompt promise in `observeDispatch`. Supply a current-worker check and abort the host's loss signal on cancellation, disposal, disconnect or replacement. A fresh dispatch needs a fresh signal and subscription. Let the promise settle across retries and compaction. Only pass approved opaque IDs for turns, resources and handoff references. Supply confirmed touches from the result owner and live holds from the resource owner. An empty list reports no confirmed references. Omit unknown progress. Without coverage, report unavailable and withhold the affected view.

Use `mailboxContext` inside an R1 source after checking current ownership. Read the live mailbox on each request and pass the host-verified predecessor result at dequeue. Its remaining items are opaque work references. Tag delivered items immediately. The SDK's pending count has no mailbox provenance and is excluded. A missing mailbox throws, a private-only update returns undefined, and an arrival during streaming waits for the next model request. No continuation means only the host can show it.

For [embedded memory](../packages/mem-core/README.md#embedded-memory), use the open turn's async `context` as another source. Bind it to the same authenticated dispatch and clear it on settlement.

## Protected sessions

Import `createAudienceAccess` and `SessionManager` from `catui-agent/session`. Use tenant-qualified IDs and a callback that checks current membership and any grants on which the session depends. For example, these host functions prepare a fresh journal and bind it before SDK restore.

```ts
import type { Origin, Provenance } from "catui-protocol";
import { createAgentSession, type TurnTailSource } from "catui-agent";
import { createAudienceAccess, SessionManager } from "catui-agent/session";

function start(cwd: string, journalDir: string, origin: Origin,
  authorized: (record: Provenance) => boolean, render: TurnTailSource) {
  const access = createAudienceAccess(origin, authorized);
  const sessionManager = SessionManager.create(cwd, journalDir, undefined, access);
  return createAgentSession({ cwd, sessionManager, turnTail: [render] });
}
```

Supply the same trailing access argument to `open`, `inMemory`, `forkFrom`, `list` and `listAll` after their existing arguments. Protected journals require one exact Bot, thread, surface, channel and audience across the header and every entry. A side thread inherits its verified parent's audience. It gets its own journal. A shared memory grant never opens a different journal. Unbound pickers, local search and standalone file export exclude protected content. Registered channel tools cannot use the session manager. Keep privileged extensions, filesystem access, models, logs and tool permissions under host control.

The journal format remains v3. Unlabeled sessions remain local. Missing, malformed or mixed labels fail closed in protected mode. Use fresh private storage inaccessible to older readers. On revocation, abort active work and deny future replay of affected sessions in the host callback. The SDK cannot infer which earlier answers depended on a shared input or withdraw text already sent.

## Connect an account before a conversation

Create **one** `McpConnection` per account and trusted Streamable HTTP endpoint. Give each account a distinct, stable, model-visible ID (`[a-z][a-z0-9-]{0,31}`). Keep servers, redirect listeners and credential storage in the trusted host, not in a browser renderer or model input. Use HTTPS or loopback HTTP, without URL credentials, secrets or fragments.

```ts
import { createAgentSession } from "catui-agent";
import { McpConnection, type McpOAuthOptions } from "catui-agent/runtime";

export async function connectAccount(id: string, url: string, oauth: McpOAuthOptions) {
  const account = new McpConnection({ id, url, auth: { ...oauth, type: "oauth" } });
  await account.connect();
  return account; // Show account.snapshot.tools in the host's picker.
}

export async function startConversation(
  account: McpConnection,
  selected: string[],
  approve: (tool: string, input: unknown) => Promise<boolean>,
) {
  const lifetime = new AbortController();
  const { session } = await createAgentSession({
    customTools: account.grant(selected, lifetime.signal),
    canUseTool: async ({ toolName, input }) =>
      (await approve(toolName, input)) ? { decision: "allow" } : { decision: "deny" },
  });
  return {
    session,
    close() {
      lifetime.abort();
      session.dispose();
    },
  };
}
```

`selected` contains exact remote names, not the qualified names seen by `canUseTool`. Grants restrict this connection only; configure built-in tools, extensions and model credentials separately. Apply approval to agent calls; invoking a returned definition directly is a trusted host operation, not an agent turn. Treat remote descriptions and results as untrusted input.

**OAuth.** Supply a dedicated `redirectUrl` without a query and `authorize(url, signal)` that opens the system browser and resolves with the complete redirect URL. Stop listening on abort. Catui performs discovery, dynamic registration, PKCE, callback checks, exchange and refresh. For a pre-registered public client, supply `registration: { clientId, issuer }`. Set `scope` if needed. For persistence supply an account-isolated `store` with asynchronous `get`, `set` and `delete` methods backed by secure storage. Values contain sensitive credentials; never log them. Without a store credentials stay in memory.

**API key.** Instead pass `auth: { type: "apiKey", getKey: async () => vault.read(id) }`. The default is `Authorization: Bearer …`; set `header` and `scheme: "raw"` for custom key headers. Keep the same account identity when rotating keys. Omit `auth` for public servers.

**Lifecycle.** Check `snapshot.status` after failures. Only `connect()` may open a browser. On `authorization_required`, call `connect()` directly to handle pending scope consent, select tools again and create fresh grants. An explicit host `scope` takes precedence over server suggestions. An expired server session reports `failed` and requires a new connection and grants. `disconnect()` invalidates all grants and attempts remote session termination but keeps credentials. `revoke()` also deletes this account's local OAuth data; await it and handle storage failures. The host must remove API keys and arrange any provider-side revocation. Cancellation cannot undo a submitted write; verify remote state before retrying.

**File-configured MCP.** This separate path is opt-in with `enableMCP: true` and supports stdio, HTTP and SSE. It uses the session's `authStorage`, `agentDir` and optional `mcpConfigPath`. Session disposal releases those servers, not the shared accounts above. Leave it off when only selected host grants should be available.

## Behavior & defaults
Default Catui sessions load the built-in extension registry from `getBuiltinExtensionPaths()`. `evolution` is included by default but idle-neutral until candidates or promoted artifacts exist.

## Loading the `evolution` extension

CLI and SDK default sessions share `getBuiltinExtensionPaths()`, so `evolution` is part of the default Catui product surface. SDK embedders that build a custom extension list can still point `additionalExtensionPaths` at an absolute path to the bundled extension entry.

The `@catui/agent/extensions` subpath exposes the evolution extension factories and types **without** leaking internal filesystem paths. Two usage patterns:

### Pattern A: embed tools directly (no path lookup)

Useful when you build a custom agent harness and want `evolution_refine` / `evolved_tool` as `ToolDefinition`s in your own runtime:

```ts
import {
  createEvolutionRefineTool,
  createEvolvedTool,
  EvolutionAutoObserver,
  buildEvolutionPromptAppend,
} from "@catui/agent/extensions";
```

Each factory returns a `ToolDefinition` compatible with `customTools` on `createAgentSession`, so you can mix evolution into any host agent:

```ts
await createAgentSession({
  customTools: [createEvolutionRefineTool(), createEvolvedTool()],
});
```

### Pattern B: load the full extension via path in a custom extension list

`evolutionExtension` is the default-exported `ExtensionFactory`. To get the full `/refine` slash command + `turn_end` observer + `before_agent_start` prompt append behavior, point `additionalExtensionPaths` at the bundled entry:

```ts
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const evolutionEntry = require.resolve("@catui/agent/dist/extensions/optional/evolution/index.js");

await createAgentSession({
  additionalExtensionPaths: [path.dirname(evolutionEntry)],
});
```

Pattern B is for embedders that override default extension loading but still want evolution. Pattern A is for embedders that want individual tools without the slash command and observer.

> **Future**: a `CreateAgentSessionOptions.extensionFactories?: ExtensionFactory[]` field is the cleanest way to inject `evolutionExtension` directly without resolving filesystem paths. Tracking in `extensions-host`; do not couple to it until that lands.

## Trust model

- Default loading is idle-neutral: unused evolution registers commands/tools but performs no model calls, creates no evolution ledger, and injects no prompt content.
- Arbitrary generated source execution remains rejected. The only executable slice is workspace-scoped `executable_tool`, invoked through a no-IO JSON template interpreter after approved content-hash and permission-manifest checks.
- Session-scoped artifacts can auto-promote after the eval gate passes. The structured proposal path lets the model self-sign at `turn_end`; gate evidence is the only safety net on that route. Document this before turning it on for end users.
- Global auto-promotion requires `applicability` + `nonApplicability`, no metadata, and content under 800 chars (`canAutoPromoteGlobalEvolution`).
- Auto-rollback triggers only for the **current** revision with a predecessor. Workspace/global scopes require stream-aware falsification evidence; interleaved falsification counts as stronger contamination evidence.

## Code map → DIP
- Owner: `core/runtime/sdk.ts` — read its DIP **P2 member list** (the nearest `AGENT.md`) to locate files.
- Extension factories: `extensions/optional/evolution/*` — read its P2 (`AGENT.md`) for the member list and P3 file headers for contracts.
- Public surface: `extensions.ts` (root) re-exports the factories and types.
- Then follow **P3** file headers (WHO / FROM / TO / HERE) to navigate. Do **not** duplicate code paths here.

## Related
[[extensions]] [[packages]]
