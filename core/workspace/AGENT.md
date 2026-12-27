# core/workspace/

> P2 | Parent: ../AGENT.md

Member List
index.ts: Barrel exports — WorktreeManager, worktreeManager singleton, WorkspacePath type
worktree-manager.ts: WorktreeManager owns isolation lifecycle, baseline identity, frozen writePatch, mergePreview, recoveryEvidence, recoverGitPreview, reviewedFiles, selective applyChanges and guarded file access for SubAgent and Team
worktree-recovery.ts: sealPreview and restorePreview bind a retained Git worktree, patch and partially applied files to the original checkout before a new three-way preview.
file-transactions.ts: WorkspaceIdentity, fileTransactions.project and verify bind captures and writes to canonical path, device and inode. Shared workspace locking covers preflight, publication, cache invalidation and guarded rollback.
worktree-changes.ts: collectSnapshot, collectChanges, renderPatch, prepareTarget, mergeAgainstTarget and verifySource use a Git commit or copied baseline for checked writes. dirtyPaths reports current Git changes on demand

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file on changes and verify against parent core/AGENT.md
