# Inspect and control local work

Use `/tasks` in an interactive session to choose a task and see its available actions. Use `/tasks list` for a text snapshot. Waiting, blocked and failed work appears before ordinary activity within each group. Nested agents appear under the agent that started them. Claimed team tasks appear below their assigned teammates. Times, model names, token counts and costs come from the owner when available.

Use the full identifier from the list. The following examples use placeholders.

```text
/tasks agent/<run-id> inspect
/tasks agent/<run-id> steer Focus on the importer first.
/tasks agent/<run-id> followUp Also check the export format.
/tasks agent/<run-id> notify The fixture now lives under test/data.
/tasks shell/<job-id> tail
/tasks shell/<job-id> stop
/tasks workflow/<run-id> inspect
/tasks workflow/<run-id> stop
```

For a pending team permission, inspect the requested operation and target first. Choose `deny` on the task to decline. Use the displayed `/team:approve <request-id>` command only if you intend to grant the requested access.

## Child messages

Name a child when starting it with the Agent tool. The parent can use `SendMessage` with `to`, `message` and optional `mode`. Names are unique among active siblings. A local operator can address the precise run ID through `/tasks`, including a nested child.

| Mode | Delivery |
| --- | --- |
| `steer` | Direct the running child at its next steering opportunity. This is the default. |
| `followUp` | Queue another request for the end of the current turn. |
| `notify` | Queue an informational note as a follow-up. This may still cause another model request. |

Text goes to the child's model as literal content. Leading slash commands and skill templates are never expanded by the message dispatcher. A message may contain up to 12,000 characters. Receipts progress from `queued` to `consumed` when the child loop emits the matching message event. Consumption only confirms that the message entered the conversation. Pending receipts become `failed` if the child exits. Review up to 100 recent receipts per run with `inspect`.

## Shell jobs

Start a Bash tool command with `run_in_background: true`. Its reply contains a job ID and a private temporary log path. The last 32 KiB of combined output is available immediately through `tail`. The log is written asynchronously and can contain sensitive output. Review the log path with `inspect` and remove files you no longer need.

The model can read a shell or child result through `TaskOutput` with the raw ID, without the owner prefix. Set `block` to `false` for a snapshot. Blocking polls default to 30 seconds. Bash also accepts a shell `task_id` to retrieve recent output. `TaskStop` requests cancellation from the live owner. A stop can take time to finish. A stale handle cannot stop a new process.

## Scope and retention

Shell and child controls belong to the current live session. Switching sessions hides them. Returning to the original live session restores access. The runtime retains up to 64 finished shells and 32 finished child runs per host. Completed child previews are limited to 8,000 characters. Closing the host releases its handles and cancels remaining work. Restarting does not reconstruct handles from log paths or process IDs.

Team records, [workflows](workflows.md) and [isolated work](turn-changes.md) have separate persistence rules. Each owner decides which actions are valid. Local task controls are excluded from remote command catalogs.
