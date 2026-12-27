# Recovering and finding local sessions

If Catui reports a damaged journal, keep the original and choose an unused
destination in a private directory. From the same agent profile, run

```sh
catui --recover-session /path/to/damaged.jsonl /path/to/recovered.jsonl
catui --session /path/to/recovered.jsonl
```

The offline command reads the source once. It copies the complete prefix up
to the first invalid line, reports the line number, and gives the copy its own
session ID. It records the absolute source path as the parent for policy
inheritance. Keep the original available. The command cannot reconstruct a
missing header or a damaged session with no complete entries. It never
overwrites the destination. Later lines may still be useful for manual
inspection, but their parent relationships may be incomplete.

An existing nonempty file must contain a valid UTF-8 session journal. Catui
checks entry IDs and parent order for tree-format sessions. It declines
symbolic and hard links. An empty file can start a new session. Reading an
older supported session leaves it intact until the next append.

## If another terminal owns the file

Catui claims a renewable writer lock alongside the session on the first
write. Switching or closing the session releases it. After an abrupt exit,
allow about 30 seconds for the lease to expire. Avoid removing active locks.
If another terminal changed the file, reopen it before appending. To work
independently, use the same copy command on an intact journal. The copy
includes only entries already on disk.

## Find a message on an older branch

1. Open the session picker with `catui --resume` or `/resume`. Use Tab to
   choose the current project or all projects.
2. Type a literal phrase and press Ctrl+F. Catui scans user and assistant
   text in that scope on demand. It keeps up to 100 matching snippets and
   skips legacy sessions without stable entry IDs. This search excludes
   tool output, thinking blocks and image data.
3. Use the arrow keys to inspect snippets, the file path and the selected
   parent and entry IDs. Esc cancels or goes back. Enter creates a new
   session ending at that message, leaving the original branch in place.
   If the source changed during review, refresh the search before forking.
