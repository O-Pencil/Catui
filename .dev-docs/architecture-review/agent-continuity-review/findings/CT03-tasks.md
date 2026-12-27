# CT03 Observable and recoverable work

The local task extension already delegates to task owners. Extend this contract with scoped status, messages, usage, bounded log tails and actionable waiting states. Keep shell and child process handles session-local. Recover durable evidence only, revalidate isolated work and require confirmation to apply. Reattach to remote tasks by server identity and ID without replaying calls. Replay unresolved questions and deduplicate remote input across reconnects. Test stale IDs, partial changes, cross-session visibility, duplicate answers and cancellation.

History search should be explicit, local, cancellable and branch-aware. Avoid growing the eager picker index. Interactive mode owns switching. Keep background work tied to its original session, drain or isolate its approvals and do not silently cancel on navigation. Check returning to live work and leaving restricted sessions.
