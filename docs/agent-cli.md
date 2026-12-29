# Tool permissions and task controls

## Choose the execution boundary

```sh
catui --permission read-only -p "Inspect the error paths in src/"
catui --permission workspace-write -p "Update the comments in src/"
catui --permission ask
```

| Profile | Tools available to the model |
| --- | --- |
| `read-only` | `read`, `grep`, `find`, `ls` and `time` |
| `workspace-write` | The inspection tools plus workspace `edit` and `write` |
| `ask` | The same tools plus `bash`. Writes require approval or a matching profile grant. Shell commands require individual approval. |

These profiles are opt-in. `--tools` selects base tools and can narrow a profile. By itself it leaves extensions, delegation and configured MCP available. The SDK accepts `toolPermission` and `toolLoading` in `createAgentSession`.

An explicit profile limits startup, reload and the tools installed in the session. It disables executable extensions (including the built-in commands below), package discovery, custom tool overrides, delegation and MCP. Explicit `-e` paths are rejected. Search uses already installed `rg` and `fd`. Plain, single-link project-root instructions and trusted agent instructions can still enter the prompt. Automatic project system-prompt overrides are disabled. Review any instructions and files you explicitly supply.

Tool paths must stay under the chosen working directory. Paths through symlinks are rejected. Edits also exclude hard-linked and special files and the `.git`, `.catui` and `.codex` directories. The session checks the write target again after approval. In `ask`, print mode and unattended ACP cannot grant interactive approval. Interactive RPC clients can supply decisions. Approved commands use a system shell, bypassing project shell configuration. On Windows this requires Git Bash in a standard Program Files location.

See [session controls](session-controls.md) for automatic file approval, explicit denial, saved permission limits and the local reset command.

**An approved shell can run with all your operating-system privileges.** These are application-level controls. They assume a trusted Catui installation, user configuration, executable search path and host. Use an OS sandbox for hostile programs or concurrent filesystem manipulation. The selected provider receives the prompt and the data returned to the model. A read-only run can still initialize user configuration, save credentials you provide and write session files under the agent profile. Use `--no-session` for ephemeral conversations. Explicit session paths, exports and other user-requested outputs are separate from model tool permissions. Run traces stay in memory under explicit profiles.

See [CLI automation](cli-automation.md) for piped input, JSON Schema validation, exit codes and benchmark commands.

## Control request size

```sh
catui --tool-loading auto
catui --tool-loading deferred
```

- `eager` is the default. It sends all active, permitted definitions, advertising the built-in `Agent` once. Old `Task` calls remain executable when permitted.
- `auto` estimates the serialized schema size. It defers extra definitions above the smaller of 48 KiB or 15% of the current window at four bytes per token. The local FreeToken check uses the discovered capacity before projecting and counting the request.
- `deferred` keeps active base tools and `ToolSearch` up front. A successful keyword lookup or `select:ToolName` exposes matching definitions on subsequent requests within the prompt. Each request rechecks the active catalog. Without an active search tool the session uses eager loading.

Selecting tools may add a model round trip. Search cannot grant execution rights. To compare the payload and number of requests on isolated coding tasks, run `npm run eval:models`. Live measurements require an explicit target and `--live`.

In a normal interactive session, `/context` shows the system and project instructions, estimated contributions from append-only hooks, tools, history, reserved output and remaining capacity. Rows use approximate token counts. A valid provider total already includes fixed input costs, so Catui adds only newer messages to it. After compaction, the breakdown waits for fresh usage. The preflight compaction check includes the next expanded user message and estimated image cost. The fixed prompt includes a local date. The `time` tool provides current time when available.

Use `/context sources` to inspect instruction paths, scope, prompt order and skipped candidates without printing the contents. Counts exclude headings. The persona contribution is included in the system total. Extension additions are estimates grouped by the owning hook.

## Supervise work

Open `/tasks` and choose a row, or run `/tasks list`. Use the exact identifier from the list with `/tasks owner/id` or `/tasks owner/id action`. Each owner supplies current state and supported actions. The picker rechecks the selected row before dispatch.

| Source | Available operations depend on state |
| --- | --- |
| Task and Plan | Inspect the session list or current plan |
| Goal | Inspect, pause or resume |
| Grub | Inspect, stop, resume or confirm a pending manual review |
| Team | Inspect teammates and shared tasks, stop a running teammate or cancel a pending task |
| Loop | Inspect a schedule or confirm its removal |
| SubAgent | Inspect a run, stop a worker or view the pending patch |

A completed worker turn can still have a patch awaiting application. See [turn changes and isolated work](turn-changes.md) for `/changes`, `/diff`, `/checkpoint`, `/undo`, `/review` and selective patch acceptance. These actions are scoped to the local task owners. The task picker adds no remote bridge permissions.

### Checkout isolation

Team state belongs to a canonical checkout identified by its root, device and inode. A subdirectory in the same Git checkout reuses that team. Another Git worktree, a replaced directory or a moved repository gets a separate team. Outside Git the exact selected directory is the project. A worker can use its own isolated directory without changing the initiating project's identity.

Use `/team:legacy` to inspect older unbound identities. `/team:legacy rebuild <id>` asks for local confirmation, then creates a fresh member from the name and role. The old file is retained. The new identity starts without the old directory, grants, messages or history.

### Verification

The Team coordinator checks dependencies, remaining assignments and handoffs before reporting completion. A harness member must finish its checklist and verification phase. A normal research member can finish by delivering its result.

Ordinary requests can check explicit record counts, keys, order, uniqueness, bullets and text limits. Catui can suggest a nearby test file and check whether an explicitly requested foreground test passed on the final edits. Use `/verify status` to inspect detected conditions and `/verify off` or `/verify on` to control local feedback. For a frozen baseline, run `/verify --refactor`, `/verify --feature`, `/verify --bugfix` or `/verify --checks`, then send the next coding request normally. Add `--spec checks/name.mjs` to reuse a project module. See [examples and limits](../extensions/builtin/grub/README.md#ordinary-coding-requests).

For automated Grub tasks, record specific evidence for each item. Every iteration that marks new items passing and the final iteration must run a supported foreground check, such as `npm test`, `node --test` or `pytest`. Catui records the tool call, exit status and a digest of the workspace before and after the check. A later edit invalidates the evidence. The checks exclude harness bookkeeping and ignored files. A digest requires at most 30,000 paths and 256 MiB. An unreadable or oversized workspace cannot receive automatic credit. A passing command alone cannot establish test coverage.

To freeze acceptance criteria across a whole Grub checklist, use `/grub --checks <goal>` or `/grub --spec checks/name.mjs <goal>`. The baseline may already pass. The candidate must pass on the final edited revision. For one focused change, choose the relevant behavior before editing.

```text
/grub --bugfix Fix the missing tool result at the end of a transcript
/grub --feature Add a default result limit to grep
/grub --refactor --spec checks/commands.mjs Simplify the argument parser
```

Repairs require a failing example and a passing control. Features may start with every example unmet. Refactors must preserve sampled inputs and outputs from the original implementation. All three modes accept a reusable project `.mjs` spec. Without one the agent writes the spec during setup. Use `/grub status --json` to inspect the counts. See [behavior checks and standalone usage](../extensions/builtin/grub/README.md#behavior-checks).

For work requiring human judgment, start with `/grub Draft the release notes --manual`. Review the checklist and files, then use `/grub verify` in a local interactive session to accept the current revision. A remote supervisor cannot grant this approval.

## Monitor configured MCP tools

Catui starts up to four configured servers at a time. Each server publishes
its tools as soon as discovery finishes. Use `--mcp-startup lazy` to wait
until the model requests a specific server with `mcp_connect`, or connect it
yourself from `/tasks`. The model can reuse a connection or retry a failed
startup. It cannot force a running server to restart.

In an idle interactive session, inspect `/tasks list` and choose **Resume**
on a server, for example `/tasks mcp/server-filesystem resume`. This connects
or restarts that server alone. A server with an active operation must finish
first. Reconnection removes the old tools until discovery succeeds. Use
`/reload` when editing the server configuration.

The working line shows server-reported progress while tool traces are hidden. JSON mode includes `tool_execution_update` events. In text mode, `--print-transcript` emits `tool_progress` records on stderr. Progress depends on the server. Interrupting a call requests cancellation where supported. Verify remote state before trying a write again, even if cancellation succeeded.

File-configured servers can specify `toolTimeout` per request (default 20,000 ms) and `taskTimeout` for the overall operation (default 1,800,000 ms). When both server and tool advertise task support, Catui reports the task ID and polls for its result. Keep that ID. Ask Catui to check it with the server's `mcp_<server>_resume_task` tool if the connection is interrupted. Recovery requires the original server to retain the task and allow access. This checks an existing ID without reissuing the original operation. Catui never automatically replays a failed `tools/call` on an expired HTTP session.

Choose **Resume** on an MCP task in `/tasks` to check it locally. Stopping a
resumed check ends the local wait and leaves the remote task running. Catui
keeps up to 100 task references per project and session in the agent's
`mcp-tasks` directory. Entries include the server, tool, task ID, status and
a configuration and credential fingerprint. Keep these files private.
Arguments, progress messages, results and credentials are excluded. An
in-memory session keeps references only while the MCP manager is active.

Recovery requires the original session and configured server, matching
credentials and permission for the source and recovery tools. Rotated tokens
or shell-resolved credentials can make a task unavailable. Use the server's
own interface to inspect it in that case. Local MCP controls are unavailable
under SDK plan mode or custom tool authorization callbacks.
