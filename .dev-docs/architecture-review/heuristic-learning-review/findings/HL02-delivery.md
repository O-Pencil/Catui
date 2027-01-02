# HL02 — Delivery and persistence

An async decision can outlive the task, session or lock. Reserve the ID synchronously, abort on shutdown, check ownership and current task at commit, and leave a busy occurrence pending. Only strict false consumes a skip. Failures wake. Serialize updates per file and publish complete JSON so readers cannot see partial writes. Preserve missed notifications and direct session, final and one-shot delivery. Check both cancellation and concurrent completion with real files.
