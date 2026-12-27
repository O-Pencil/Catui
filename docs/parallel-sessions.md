# Work in a second session

Type `/parallel` in the terminal editor to open a new session while the current agent keeps working. Use `/parallel 123abc` to open a saved session by unique ID prefix in this workspace. Type `/quit` in the foreground session to return. Child exit or a failed launch restores the original terminal and its current state.

Each session runs in its own process. The original agent and its tasks continue in memory and may be waiting for input when you return. Both sessions share the **same workspace**. Avoid concurrent edits to the same file. For isolated changes use a worktree. Closing the terminal can stop both processes.

Only local editor submission can hand off the terminal. The operation is unavailable through RPC, remote commands and model tools. The child starts with the parent's workspace, agent, session directory and CLI restrictions. It also applies any stricter saved limits. Incompatible limits fail closed. One-off CLI API keys, prompts and per-command approvals are never forwarded as arguments. A parent started with `--no-session` opens only another in-memory session. Return to an ancestor by exiting its child. Catui blocks reopening that ancestor in the foreground process.

Finish any visible confirmation before switching. New TUI questions stay with the parent and their original timeout still applies. The optional legacy shell approval reader denies new raw terminal prompts while the child owns stdin. External editor requests in the background are declined.

Run `node --test --import tsx test/continuity-parallel.test.ts` for local checks. For a terminal smoke test start Catui with `--no-session --permission read-only`, run `/parallel`, then use `/quit` twice. The first quit returns to the parent.
