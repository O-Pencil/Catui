# modes/rpc/

> P2 | Parent: ../AGENT.md

Member List
rpc-command-handler.ts: Shared stdio and WebSocket response envelopes, UI notifications, first-response-wins extension dialogs, optional recovery events, session forwarding and list_sessions
rpc-recovery.ts: RpcRecovery retains scoped unanswered dialogs and bounded input receipts for authenticated WebSocket clients
rpc-mode.ts: stdio JSON-lines transport over the shared protocol core, readline command loop, re-exports protocol builders for tests and SDK consumers
rpc-client.ts: Programmatic RPC client, spawns Catui subprocess, async event streaming, exposes loop policy updates
rpc-types.ts: RPC command, response, session, slash command, loop policy and optional reconnect snapshot types

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
