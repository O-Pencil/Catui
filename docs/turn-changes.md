# Inspect and restore edits in Catui

The built-in SubAgent extension supplies these commands in the terminal. They
are unavailable in profiles that disable that extension. The edit history and
an isolated worker's proposed patch have separate lifecycles.

## Inspect a turn

After a coding request, type `/changes`. The latest recorded turn shows
captured paths, any files changed since capture, and available shell check
results. A turn represents one request that produced a tracked tool effect or
notice. Turn numbers belong to the change log.

| Command | Effect |
| --- | --- |
| `/changes list` | Show retained turns and named checkpoints. |
| `/changes 3` | Inspect turn 3 and current Git paths with unconfirmed origin, when available. |
| `/diff 3` | Display the recorded before/after diff locally. |
| `/review 3` | Request a separate, tool-free review with the current model. |

Omit the number for the latest recorded turn. The diff stays the same if you
edit a file later. Check the `[changed since]` flag before acting on a review.
The Git listing is current, may include pre-existing changes and shows at most
25 other paths. Shell check labels come from command text and the tool's
reported success or failure. They do not establish test coverage.

**Only use `/review` when the recorded patch can be shared with your model
provider.** It sends the recorded diff, file labels and turn notes in a separate
request, which may incur model charges. It grants no tools. It skips the model
call if the patch is empty, contains a binary file, cannot be rendered in full
or exceeds 60,000 characters. Text diffs over 512 KiB of combined file data may
be omitted. Inspect large changes in your editor.

## Restore tracked edits

Use `/checkpoint before-refactor` before a new task. After the task finishes,
run `/changes list` and inspect the affected turns. Choose one restoration
scope and confirm the listed paths locally while the agent is idle.

| Command | Scope |
| --- | --- |
| `/undo` | Latest recorded turn. |
| `/undo 3` | All eligible files in turn 3. |
| `/undo 3 src/example.ts` | One project-relative path from turn 3. |
| `/undo @before-refactor` | Eligible edits recorded after that checkpoint. |
| `/undo @before-refactor src/example.ts` | One path across the selected turns. |

A checkpoint marks the current place in the log. It does not copy your project.
Undo compares current bytes and permissions with the recorded result before
restoring any selected file. It restores previously existing files and removes
files created by the selected edits. A conflict cancels restoration. Inspect or
save your independent changes before trying again.

Catui serializes undo and isolated apply operations for the same workspace
across sessions and processes. A temporary lock under `.catui/` covers
validation, file replacement and rollback. If another operation holds the lock
too long, wait for it to finish and inspect the files before retrying.
Other editors and shell commands do not honor this lock. Avoid writing to
the same files during restoration. A mid-write I/O failure triggers a
best-effort rollback and reports paths requiring inspection.

Only verified local `edit` and `write` operations are reversible. Shell commands,
MCP calls, worker patch application, external tools and their side effects are
outside this log. Unsupported paths and files over 2 MiB are skipped. Undo leaves
conversation history and the Git index alone. Session navigation through
`/tree` does not restore files.

Persistent sessions store **full before and after file contents** locally in
`<agentDir>/changes/`, keyed by the canonical workspace path, filesystem device
and directory inode, and session ID. Replacing the workspace directory at the
same path starts a separate history. Catui rechecks the directory identity
after confirmation and before publishing file changes. If the directory has
changed, return to the original workspace and reopen the session.

History files can contain secrets. They use owner-only permissions on POSIX and
are not encrypted by Catui. The log keeps up to 100 recorded turns, about
24 MiB of encoded history and up to 100 checkpoints per session. A checkpoint
expires when edits needed to restore it leave the log. In-memory sessions keep
their history only for the running session.

## Review and accept isolated work

1. Start `/subagent:run Update the parser and its tests --write`. Omit
   `--write` for research with read-only tools. Neither worker profile enables
   the shell.
2. Run `/subagent:report` and inspect the **full patch** at the reported path
   in `.catui/subagent-runs/`. Terminal previews may be truncated. Reports and
   patches may contain private source files. Keep them out of version control.
3. Accept one pending file with `/subagent:apply src/parser.ts`, or every
   pending file with `/subagent:apply`. Use the exact displayed relative path,
   without quotes. A rename is a deletion and an addition, so apply both sides.
4. Inspect the resulting files and run your own validation. Applying a patch
   does not stage, commit or test it.

At a Git repository root, the worker starts from a checkout of the original
commit. Dirty local files are not included. If a worktree is unavailable,
including at a repository subdirectory, Catui uses a temporary copy of the
current directory. The copy skips Git and Catui metadata, `.codex`,
`node_modules` and `dist`. Git previews include tracked changes, commits made
in the isolated tree and non-ignored new files. Unsafe links, special files
and protected paths can block an operation.

Catui checks the original project, the saved patch, the isolated files and
every selected target before writing. If you changed another part of a text
file, try `/subagent:merge`. This creates a **new preview** against the current
files. Review that patch before issuing `/subagent:apply` again. Overlapping
edits, conflicting index changes, binary conflicts and unavailable baselines
require manual inspection. Catui keeps the isolated workspace on conflict.

`/subagent:stop` stops an active worker or detaches pending work for manual
recovery. Note the workspace path in the report before starting another task.

## Reopen a pending Git patch

When a successful isolated run in a persistent session has a Git preview,
Catui stores the task ID, file lists, checkout identities and content hashes
in the agent's private `pending-work` directory. Keep this directory private.
After restarting in the same checkout and session, open `/tasks`, select the
retained worktree and choose **Resume**. This verifies the old patch, Git
registration, isolated changes and any previously applied files. It creates
a fresh three-way preview for the remaining files. It does not rerun the
worker or apply changes.

Read the full new patch, then use `/subagent:apply [path]` and confirm locally.
Each partial apply updates the receipt. The final apply or explicit detach
clears it. A worker interrupted before a completed preview, a temporary
snapshot, a missing or changed worktree, or an invalid receipt requires
manual recovery from the report and remaining files. Temporary directories
can expire, so save important work promptly.
