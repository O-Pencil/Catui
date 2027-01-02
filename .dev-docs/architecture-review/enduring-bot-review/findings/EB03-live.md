# EB03 · Serialized observation

The session exposes queue depth, identity and execution events. It cannot identify undelivered mailbox requests, current worker ownership, verified results or resource grants. A loop end may precede retry or compaction. Session supervision is local and can expose command capabilities.

Keep the example in docs as a typed host consumer. Use a dispatch-scoped subscription, host ownership check and terminal cleanup. Project approved identifiers and fixed descriptions only. Check each R2 label before reading state or counting. Render mailbox and predecessor data through R1 at request time. Leave SDK queue management, same-session exclusion and host serialization intact.

Accept only if invalidated observations disappear, stale events cannot revive them, private rows leave no count or handoff, and real queued continuations preserve calls and journal traffic. Reopen SDK placement only for a missing runtime signal.
