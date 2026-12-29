# core/platform/utils/

> P2 | Parent: ../AGENT.md

Member List
visible-entries.ts: visibleEntries() filters one directory with nested ignore rules, symlink targets and the caller's root matcher.
sleep.ts: sleep() function, sleep helper that respects abort signal, no external dependencies
shell.ts: getShellConfig(), getSystemShellConfig(), getShellEnv() and killProcessTree(). Approved commands use an absolute system interpreter independent of project settings, startup scripts and the normal shell cache.
tools-manager.ts: ensureTool() function, ToolManager class, external tool installation and management (ripgrep, fd, etc.), downloads and extracts to ~/.catui/bin/
logger.ts: AgentLogger interface, createLogger(), noopLogger, structured JSON logging with session/turn/span tracing, key types: LogEntry, LogLevel

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
