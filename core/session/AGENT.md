# core/session/

> P2 | Parent: ../AGENT.md

Member List
compaction/: Context-window preparation, model-scaled compaction budgets, summary generation and branch summarization; see compaction/AGENT.md
session-manager.ts: SessionManager class, guarded session transitions, lazy migrations and JSONL appends, forking and rollback of in-memory changes on write errors
session-file.ts: readJournal, recoverSessionCopy, isSessionHeader, SessionWriter. Validates journal records, holds per-process writer leases and checks file revisions before writes and confirmed removal
session-search.ts: searchSessionText, SessionHit and forkSearchHit. On-demand local user and assistant message search, bounded snippets and revision-checked branch forks

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
