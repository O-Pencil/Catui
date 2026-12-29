# modes/acp/

> P2 | Parent: ../AGENT.md

Member List
acp-mode.ts: runAcpMode() binds CatuiAgent to ACP stdin and stdout. The adapter projects new and loaded sessions, dispatches slash commands including /session loop summaries, and enforces ask, read-only and bypass modes. Binding a session and switching during activation emit session_ready for extensions. The UI supplies non-interactive defaults. Bootstrap sends metadata and available commands before replaying history. Live updates stream immediately.

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
