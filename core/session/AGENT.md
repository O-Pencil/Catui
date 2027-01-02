# core/session/

> P2 | Parent: ../AGENT.md

Member List
compaction/: Context-window preparation, model-scaled compaction budgets, summary generation and branch summarization; see compaction/AGENT.md
audience.ts: createAudienceAccess, live grants, exact journal binding and default labels
session-manager.ts: SessionManager facade, audience binding, guarded transitions, journal entry creation, label indexing, branching, persistence and rollback on write errors
session-history.ts: Entry ID generation, in-memory migration, branch traversal, labeled trees and context projection after compaction
session-listing.ts: Bounded picker metadata, tolerant session scans, most recent path and audience-checked modification time counts
session-file.ts: readJournal, recoverSessionCopy, isSessionHeader, SessionWriter. Validates journal records, holds per-process writer leases and checks file revisions before writes and confirmed removal
session-search.ts: searchSessionText, SessionHit and forkSearchHit. On-demand local user and assistant message search, bounded snippets and revision-checked branch forks

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENT.md
