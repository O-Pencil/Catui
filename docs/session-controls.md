# Session limits, memory and model selection

## Resume with the original limits

```sh
catui --permission read-only --offline
catui --continue
catui --session ./saved.jsonl
```

Catui checks saved limits before loading executable extensions and project resources. Explicit tool profiles, selected base tools, disabled resources, offline startup, lazy MCP startup, memory mode and project scope follow a persisted session under the same agent profile. A fork inherits limits from its parent. The metadata lives under `session-policies` in the agent directory. Protect that directory. A transcript copied alone to another profile or computer does not carry those protections.

A new selection of tools narrows the saved list. To replace restrictions deliberately, run `catui --session ./saved.jsonl --reset-session-policy` with the complete set of desired flags. Omitting a flag during reset may restore its permissive default. Interactive switches into a stricter session are refused. Reopen it in its own process. `--no-session` cannot be combined with startup resume options. One-time approvals and API keys are excluded from resume hints.

See [recovery and search](session-recovery.md), [running a second session](parallel-sessions.md) and [task controls](task-supervision.md).

## Choose what the memory engine can do

```sh
catui --memory off
catui --memory read-only --memory-scope project
catui --memory auto --memory-scope project
```

| Option | Behavior |
| --- | --- |
| `auto` | Normal recall, maintenance, learning and explicit memory tools. Default. |
| `read-only` | Recall and search saved records without updating scores, indexes, archives, episodes or extraction jobs. Ranking can differ because semantic indexing and archive revival are skipped. |
| `off` | Skip NanoMem initialization, recall, learning and tools. Only its status command remains. |
| `--memory-scope agent` | Use the selected profile's configured store. Default. |
| `--memory-scope project` | Use a separate store under `memory/projects`, keyed by the canonical path of the nearest Git checkout or the working directory outside Git. No automatic migration. |

Profile-wide presence and idle exploration are disabled for limited or project-specific memory. The optional memory commands require the current memory package and enabled extensions. Explicit tool permission profiles disable extensions. If an older installed memory package lacks these controls, limited sessions skip the package.

- `/memory` shows the mode and scope. `/memory explain` reports the last prompt's selected IDs and ranking or explicit recall reasons, excluding the saved text.
- `/memory pause` pauses NanoMem recall and learning in the current process. Existing jobs may finish. `/memory resume` keeps the startup policy. After a pause, automatic extraction uses only the latest user exchange and historical `/flush` is blocked in this instance.
- `/memory forget <id>` requires idle writable memory and local confirmation. This removes the record and exact dual-written mirrors in the same project, including matching archive records. Other related facts, independent summaries, old transcripts and backups may remain. They can lead to a future re-extraction.

Memory controls apply to NanoMem. They do not erase text already in a prompt or prevent session history, team assignments, shell logs, provider calls or independent extensions. Use `--no-session` separately when you want an ephemeral conversation.

### How recall and learning work

Each prompt starts a new ranking. A file path, a code identifier or an error
such as `EACCES` can bring a relevant record forward. If a tool later reveals
the clue, NanoMem can add a short hint to that tool result in the model's
context. The original tool output and session journal stay unchanged. Check
`/memory explain` for task and tool matches. The model can see recalled text.

NanoMem reserves up to 5% of the estimated memory character budget for these
hints, with at most three per request, 480 characters each and 1,200 total.
The new lookup runs locally without an extra model call. In writable mode
eligible memories may retain up to eight workspace paths with file metadata,
six error codes and eight identifiers. A changed or missing stamped file
causes NanoMem to withhold the old advice for revalidation. The check uses
size and modification time, so it cannot detect every edit.

Displaying a memory gives it no automatic credit. A matching edit or write
followed by a recognized foreground check such as `npm test` can adjust its
rank after a normal finish. A failing check lowers the rank. Ambiguous
matches, interrupted runs and runs with permission denials receive no credit.
These signals estimate usefulness. A passing build alone cannot prove which
advice caused a fix.

### Repair advice and local experiments

NanoMem matches English and Chinese descriptions against local software
concepts and diagnostic classes. It can suggest a likely cause, the next
step and the check that passed on a previous repair. A saved sequence needs
a failed foreground check, attributable edits, a passing rerun of that
same command and clean completion. The diagnosis is a hypothesis. The
adapter shows warnings before exact reversals, repeated failed changes or
some unchanged reruns. A warning leaves the decision to you.

Use `/memory learning` for the current workspace's weights and recent repair
IDs. `/memory learning <id>` shows its evidence. `/memory explain` identifies
the ranking signal and, for explicit matches, the next candidate by score.
That comparison says which record would rank next. It cannot tell you
whether the task would have succeeded without the first record.

Two options are off by default. Set them before starting Catui.

- `NANOMEM_TRANSFER=1` lets two opted-in workspaces in one profile reuse
  a diagnostic class after two successful local repairs of the same kind.
  Only a reviewed class code and timestamp enter this shared file. The
  receiving workspace renders a fixed local suggestion. Project scope
  disables this path. Turning the flag off stops reading shared guidance.
  Previously shared evidence remains available to opted-in workspaces
  until it expires or the source record is forgotten.
- `NANOMEM_EXPERIMENT=1` enables a randomized comparison in writable mode.
  One eligible memory may be withheld. It leaves preferences, explicit
  continuity requests and pre-action warnings alone. A subsequent recognized
  check supplies the observed result on a clean finish. Other outcomes
  remain ungraded. `/memory learning <id>` shows both arms and the observed
  difference in percentage points. Other recalled records can contain
  similar information. Small samples are inconclusive.

The workspace retains up to 96 repair records for reuse for 90 days and
128 comparison counters. Repair metadata includes relative paths, file
stamps, diagnostic IDs, identifiers, ordered operations and fingerprints
of commands or changes. It excludes source snippets, raw arguments and
tool output. Normal chat history and standard memory extraction have their
own retention rules. Forgetting a record also removes its comparison and
rebuilds the shared projection. Aggregate task weights remain.

To correct a lasting preference or decision, give it a specific name and
state both values. For example, “For this project's package manager, switch
from npm to pnpm.” NanoMem can retire the old version when extraction finds
a clear withdrawal, or when a new explicit save replaces the same named
rule. Unclear or temporary exceptions can be skipped. A retired version is
kept as history. Use `/memory forget <id>` to remove a stored record.

## Configure trusted model routes and file rules

Put overrides in the active agent's own `settings.json`, usually under `~/.catui/agents/<id>/`. Project-local overrides are ignored for these two settings. Replace the example IDs and absolute workspace with your own. Use `catui --list-models` to find provider and model IDs.

```json
{
  "routing": {
    "coding": "primary",
    "planning": "provider/planner",
    "classification": "provider/small",
    "review": "provider/reviewer",
    "memory": "provider/extractor"
  },
  "fileApprovalRules": [
    { "workspace": "/home/me/project", "operation": "edit", "path": "docs/", "decision": "allow" },
    { "workspace": "/home/me/project", "operation": "edit", "path": "docs/private.md", "decision": "deny" }
  ]
}
```

Routes are optional. `primary` and omitted roles use normal model selection. Coding supplies a new session default after explicit choices and model scope. Existing saved sessions retain their model. Review applies to `/review`, memory to NanoMem's text and structured completions. See [workflow roles](workflows.md) for team classification, planning and delegated work. Routing does not add a classifier call to ordinary turns. Each configured provider may receive the corresponding data, including patch text or conversation excerpts. Check credentials and costs before using a new provider.

File rules operate only with an explicit [permission profile](agent-cli.md). Match an absolute canonical workspace and one operation, `edit` or `write`. Use a relative file path or end a directory prefix with `/`. No wildcards. Deny wins. In `ask`, matching allow rules grant the operation even without interactive input. Other writes and shell commands still require approval. Rules cannot lift a read-only limit, expand the tool list or bypass protected path checks. A shell command can work around application-level file limits, so inspect every command before granting it.
