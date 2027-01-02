# Loop Extension

`/loop` schedules a recurring prompt or slash command for the current session.
Uses the unified **cron scheduler** architecture per the refactoring plan.

For the autonomous "keep digging until done" runner, see the sibling
[`grub` extension](../grub/README.md).

## Architecture

```
/loop command ──→ addCronTask ──→ unified store ──→ cron scheduler ──→ onFire ──→ dispatch
                     │                                  │
              CronCreate tool                    file watcher (3s reload)
              CronDelete tool                    jitter + lock
              CronList tool                      7-day expiry
```

**Key design decisions**:
- Single scheduler (cron scheduler) for all tasks
- Single storage (`<agentDir>/cron/scheduled_tasks.json` for durable, memory for session) — agent state lives with the agent, not the project
- `/loop` command and CronCreate tool both use `addCronTask`
- Enhanced features (--name, --max, --quiet, pause/resume) built on top

## Quick start

```
/loop check the build                       # every 10m (default)
/loop 5m /grub status                       # slash command every 5 minutes
/loop every 10m Review test failures
/loop Drink water every 30m --name hydrate --max 8 --quiet
/loop Check build every 5m --durable        # persists across sessions
```

## Manage

```
/loop list                  # all scheduled loops
/loop status <ref>          # detail one loop (ref = name or id)
/loop pause <ref>
/loop resume <ref>
/loop run <ref>             # fire immediately
/loop cancel <ref>          # remove one
/loop clear                 # remove all
```

`<ref>` can be either the auto-generated id or the `--name` slug.

## Approved feed checks

For a durable recurring task, a locally approved function can skip a prompt when
the feed has no updates. Create a frozen run in the current checkout with
`node --import tsx scripts/heuristic-learning-e2e.ts --mode=offline`. Review the
candidate and report in `.catui-build/heuristic-learning/<runId>/`. Use the full
run ID and the eight-character task ID.

```text
/loop approve <taskId> <runId>
/loop revoke <taskId>
```

Approval requires local UI confirmation. Check the agent, task, prompt, run,
feed version and source digest before accepting. Declining removes any existing
grant. Revocation leaves the task scheduled. Both commands run locally without
sending a prompt. Only approve runs from trusted storage. The report and grant
are local files, and anyone with write access to agent state can change it.

The collector publishes `<agentDir>/cron/checks/<taskId>/snapshot.json` atomically
before each occurrence. Publish after creation or the last consumed occurrence.
A snapshot expires if another scheduled occurrence has passed since its first
due time. Keep the collector and scheduler clocks aligned. The consumer updates
`seen` after successful processing. Loop only reads the snapshot.

```json
{"seen":[{"source":"news","id":"7","rev":1}],"items":[{"source":"news","id":"7","rev":2}]}
```

Each record uses nonempty case-sensitive strings and a nonnegative safe integer
revision. This example wakes the agent. Approval copies `candidate.js` and
`manifest.json` beside the snapshot and writes `approval.json` last. Loop checks
the task, files and runtime version on every occurrence and again before a
skip. Only an exact `{wakeAgent:false}` consumes an occurrence without delivery.
Missing or stale data, faults, revocation and changed versions deliver the
original prompt. A stopped scheduler consumes no pending decision. Session
tasks, one-shots, final expiry and missed notifications bypass the evaluator.

Each session starts a child on first use. The child reuses the WASM module and
creates a fresh QuickJS runtime per input. The execution budget is 100 ms,
16 MiB of heap and 512 KiB of stack, with a 1 KiB output limit and a 5 second
process watchdog per batch. Shutdown and cancellation terminate the child.
Regenerate and approve a new run after a runtime change.

The [phase 2 review](../../../.dev-docs/architecture-review/heuristic-learning-review/README.md)
describes offline verification and the remaining pilot scope.

## Flags

- `--name <slug>` — give the loop a friendly handle so you can `pause hydrate`
  instead of memorising hex ids.
- `--max <n>` — auto-cancel after `n` runs.
- `--quiet` (or `-q`) — suppress per-tick UI messages. Errors and terminal
  events still surface; routine ticks are still recorded via `appendEntry`.
- `--durable` (or `-d`) — persist the loop across sessions. Durable loops are
  saved to `<agentDir>/cron/scheduled_tasks.json` and will resume when you
  reopen the agent in any project.

## Notes

- By default, loops are **session-scoped**: closing the session clears them.
- Use `--durable` to persist loops across sessions.
- Durable loops are stored in `<agentDir>/cron/scheduled_tasks.json`
  (typically `~/.catui/agents/default/cron/scheduled_tasks.json`). They
  follow the agent across projects, not the project across agents.
- **Auto-expiry**: Durable loops automatically expire after 7 days to prevent
  zombie tasks from accumulating.
- Due tasks wait for the agent to be idle; missed intervals collapse to one
  pending run.
- Slash-command payloads are detected at parse time and dispatched through
  `executeCommand`; everything else is delivered through `sendUserMessage` as
  a follow-up turn.
- After each loop tick the last assistant message is captured (truncated to
  120 chars) and shown in `/loop status <ref>` as `Last output`.
- Supports `s/m/h/d` durations and `hourly`/`daily` shortcuts.
- **Jitter**: Tasks have deterministic jitter (based on task ID) to avoid
  traffic spikes at round times.
- **Scheduler lock**: Multiple sessions in the same project use proper-lockfile
  to prevent duplicate task execution.

## Cron Tools

The extension also registers three tools for the model to use directly:

| Tool | Purpose |
|------|---------|
| `CronCreate` | Create a scheduled task with cron expression |
| `CronDelete` | Delete a scheduled task by ID |
| `CronList` | List all active scheduled tasks |

This allows the model to create and manage scheduled tasks through natural
language understanding, following the refactoring plan's architecture.
