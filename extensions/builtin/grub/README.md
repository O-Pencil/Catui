# Grub Extension

`/grub` runs one autonomous long-running task until the agent reports it
complete, reports it is blocked, the user stops it, or a safety limit is
reached. The harness design follows the pattern described in Anthropic's
[Effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents):
a structured on-disk state lets coding agents pick up where they left off
even across fresh context windows and full process restarts.

## Commands

- `/grub <goal> [--max-iter N] [--max-fail N] [--checks | --bugfix | --feature | --refactor | --manual] [--spec <file.mjs>]` — start one autonomous task
- `/grub verify` — inspect and explicitly accept a pending manual review in the local interactive session
- `/grub status [--json]` — show the active or last finished grub task
- `/grub resume` — resume dispatch for an adopted/persisted task
- `/grub stop` — stop the active grub task

- `/verify [status]` — inspect ordinary format and code feedback
- `/verify on` or `/verify off` — change automatic feedback and clear pending checks
- `/verify --checks | --bugfix | --feature | --refactor [--spec <file.mjs>]` — arm the next direct coding request

## Ordinary coding requests

Ordinary feedback is on by default. It adds no instructions to the first
request, starts no project commands and queues no new model turns. Use
`/verify off` to disable it in the session. Feedback following tools appears
only in an existing request. Saved tool results stay unchanged.

Catui infers conditions from short, direct English or Chinese instructions.
Use `/verify status` after the request to inspect what it detected.
Try ordinary requests such as these.

```text
Write a JSON array of exactly 4 objects to results.json. Each object must have exactly these keys: name, points. Sort by points descending. Use unique name values.
Give me exactly 3 bullet points in at most 40 words.
Fix the parser. Run `node --test test/parser.test.mjs`.
```

An output condition checks the final answer or a named relative file
written with the write tool. Supported conditions include JSON object or
array shape, JSON Lines counts, required or exact fields, an explicit
unique field, one ordered field, bullet count, a word cap and a character
cap. Words are whitespace-separated. Bullet markers are excluded for
bullet lists. Character limits count Unicode code points. Ordering uses
numbers or plain string comparison, suitable for ISO dates. A structural
match cannot establish correct calculations or factually accurate prose.
Ambiguous phrasing, examples and long prompts may be skipped. The input
limit is 8,192 UTF-16 units. Named outputs require a complete write for
verification. Shell-only and partial edits cannot confirm their content.

After eligible edits, Catui looks for a matching local test by filename.
It probes a bounded set of paths beside JavaScript, TypeScript, Python
or Go code and in common test directories. It reads no test contents.
A suggested test is optional. A direct request to run a specific supported
foreground test requires its own matching pass on the final edits. Up to
four such commands can be tracked. A passing unrelated check cannot
stand in for a requested one. Explicit instructions to skip tests
suppress test suggestions. A new user instruction during an active
request clears inferred requirements. Explicit verification policies
continue to use their own contracts.

- **Documents.** Plain text, Markdown, data files and similar documents skip
  the usual test reminder. Common build manifests and compiler settings
  retain it. On full writes up to 131,072 characters, Catui checks JSON
  syntax, identifies the first invalid JSON Lines record and flags a
  possibly unclosed top-level Markdown fence. At most one document hint
  goes to the model. A later edit clears the old finding for that file.
  Partial edits and CSV receive no automatic content validation.
- **Replies.** A short, single-line instruction ending with a clear
  English or Chinese request such as `Return only JSON.` enables an
  advisory syntax check of the completed answer. Invalid output triggers
  a local warning. Valid output stays silent. The check skips long replies
  and interrupted or redirected requests. It cannot fix streamed output,
  check facts or validate a schema. For CLI automation, see
  [validated output](../../../docs/cli-automation.md).
- **Code.** After a successful code edit, write or notebook edit, one
  reminder asks for a relevant foreground test including a boundary case.
  A further reminder can flag a later edit that invalidates a pass, or
  a previous check still unresolved after an edit or another passing test.
  Rerun the same unsuccessful check. A different passing test cannot clear it.

Catui observes foreground tests even without edits. Use `/verify status`
to check the revision again. A pass reports the observed command and cannot
establish coverage. A shell-only edit without any observed test or edit
tool produces no automatic verdict.

For a stronger check, send the command and the request as **two inputs**.

```text
/verify --refactor
Simplify the event stream without changing completion behavior.
```

Use `/verify --feature` or `/verify --bugfix` to have the agent write a table
before editing. Use `/verify --spec checks/values.mjs` to reuse a project table.
A policy can also take `--spec` explicitly. The command arms one direct
request and its tool calls, without creating a Grub task or queuing a
follow-up. The original revision and optional project spec are pinned when
you arm it. The agent must run the baseline before changing code and the
candidate last. Approval rules apply to all commands. An unrelated passing
test cannot replace the candidate. The resulting verdict is independent
of the streamed assistant response, which may already have been displayed.

The task files live in `.catui-harness/<id>/` for inspection. Only explicit
behavior checks create them. Add `.catui-harness/` to the project's ignore
rules. Ordinary checks are session-local and do not support Grub resume.
Cancel an armed check with `/verify on` or `/verify off`. The separate
`/grub verify` command accepts only a pending manual Grub review.

## Repair from a public test failure

During ordinary coding or an automated Grub execution turn, Catui can
highlight one concrete discrepancy in the next model request. It uses
the shortest serialized input among eligible failures and asks the model
to trace the first wrong step, fix the general rule and rerun the test.
Grub's example runner already reports public candidate failures. A
project test can opt in by printing a single line like this on mismatch,
then failing the assertion as usual.

```text
CATUI_COUNTEREXAMPLE {"input":[4,7],"expected":"Pin count exceeds pins on the lane","actual":"Game incomplete"}
```

Use just these three JSON fields. Include only public, non-sensitive test
data. The underlying tool log can be saved in the session. The additional
hint is transient, at most once per request or Grub execution turn. It uses
the final visible output of the matching failed foreground command. Catui
skips ordinary unmarked errors, malformed or large examples, baseline
diagnostics and held-out failures. The parsed data is limited to 512
UTF-16 units. This feature starts no command or model turn and grants no
credit. A failed check still needs a matching pass on the final edits.

## Verification

Every feature needs a passing flag and an inspectable evidence note. Each automated checklist turn that marks new items as passing, plus the final execution turn, needs a successful foreground Bash test, such as `npm test`, `node --test`, `pytest`, `cargo test` or `go test ./...`. Shell pipelines, background jobs, text claiming success and older turns cannot supply this receipt. A failed test needs a successful rerun. The receipt records the tool call, check, exit code, time and workspace digest. A passing command cannot establish that every feature is covered, so review the evidence and test selection.

Grub restores the last accepted checklist when new passing claims lack
evidence or a current test. This leaves the source edits in place. One
dispatch can share its test receipt across multiple claims. Review the
evidence for each item.

Grub compares source contents before and after the check and again at completion. The digest covers tracked and non-ignored untracked Git files, including changed working files. Outside Git it walks the project excluding node_modules. Harness bookkeeping is excluded. Unreadable workspaces or scans exceeding 30,000 paths or 256 MiB cannot be certified.

For work requiring human judgment, start with `--manual`. Grub waits for local confirmation after the checklist passes. Changes to the checklist or workspace invalidate pending approval. Use `/grub resume` to continue. The task center also exposes the review when available. Remote supervision cannot confirm it.

## Behavior checks

Choose one mode for deterministic JSON inputs and outputs. Use `--checks`
to keep the normal 15–40 item checklist and freeze a table for the entire
task. A lone `--spec` selects this policy. The initializer establishes the
baseline, each execution turn verifies its progress with relevant tests,
and the last turn must pass the frozen candidate check after the final edits.
Focused repairs, features and refactors use one item. All Grub behavior
modes need at least two iterations and exclude manual approval.

```text
/grub --checks Implement a searchable activity log with pagination\n/grub --spec checks/values.mjs Improve counting and add regression tests\n/grub --bugfix Fix missing results for unanswered tool calls at the end of a transcript
/grub --feature Add default grep and read limits
/grub --refactor --spec checks/parser.mjs Simplify the argument parser
/grub status --json
```

| Mode | Required on the original revision | Required after editing |
|------|-----------------------------------|------------------------|
| `--checks` | Valid table with any number of mismatches, including zero | All expected results match |\n| `--bugfix` | A failing example and a passing control | All expected results match |
| `--feature` | At least one unmet expectation, possibly all | All expected results match |
| `--refactor` | Stable real outputs with at least two different values | Same sampled inputs and outputs |

1. Before editing, the agent writes `.grub/<id>/spec.mjs` or inspects the
   existing project spec selected with `--spec`. Grub supplies the runners.
   Inspect specs and their imports as you would other executable tests.
   They run through foreground Bash with normal Node privileges.
2. The agent runs the baseline command on the original workspace. Grub
   freezes the specification and a digest of the sampled inputs and expected
   results. For table checks, the agent sees the shortest public
   failure by serialized input size. Uncaught errors cannot establish a baseline.
3. After editing, the agent runs relevant project tests and the candidate
   check on the changed revision. Each task uses a stable seed for its
   additional inputs across retries and restarts. A stale result or changed
   verifier cannot complete the task.
4. Inspect `active.contract` or `lastTerminal.contract` in the JSON status.
   The `kind` field identifies the policy. The baseline and candidate records
   include counts, digests and tool call IDs. Repairs retain the `bugfix`
   alias in status output. Use `/grub resume` after a restart and run the
   candidate again. If the rule was wrong, return to the original source
   and establish a new baseline in a new task.

### Reproducible bug repairs

Project checks, repairs and new features share an example table. Specify two plausible
mistakes and check that their outputs differ from the expected results
and from one another across the public sample. For an API that does not
exist yet, map its absence to an explicit value such as `null` in the adapter.
For example, use a namespace import and check for the missing export before
calling it. Let unexpected import and execution errors surface.

### Verifier template

Write a table of examples and one adapter to call production code in
`spec.mjs`. A function that should count unique values might have these cases.

```js
import { countUnique } from "../../src/count.js";

export const actual = values => countUnique(values);
// Each row contains the input, expected result, raw length and number of runs.
export const cases = [
  [["$id", "$id"],       1, 2, 1],
  [["$id", "b", "$id"],  2, 3, 3],
  [["$id", "b"],         2, 2, 2],
];
```

The runner cycles through the rows. It replaces `$id` inside string values
with a seeded identifier, and the exact string `"$n"` with a positive integer.
Every occurrence shares the same substitution within the row. Object keys
stay literal. Vary a real argument of the function. A random field ignored
by the function adds no meaningful coverage.

Use 2 to `count` distinct rows of `[input, expected, wrongA, wrongB]`. The
last two columns simulate consistent mistakes across examples. Each may
match the correct answer on some rows. Across the public sample all three
output columns must be distinct. The runner builds the generator, expected
value lookup and two simulated implementations. It rejects duplicate input
patterns, contradictory results and insufficient distinct inputs. Each row
must fit within 16 KiB. Only `actual` should depend on the real implementation.

For more complex generators the original function interface remains available.
Omit `cases` and export `generate(index, random)`, `expected(input)`,
`actual(input)` and `mutants` (two to five functions). Use the supplied
random function after fixed edge cases. Keep all functions deterministic.
Both interfaces support an optional `count` that ranges from 8 to 1,000 and
defaults to 1,000. The candidate also checks a separate 25% sample, rounded up.
The runner limits each JSON value to 16 KiB and uses a 30-second worker timeout.
Only one public failure is shown. Holdout values stay out of normal output.
Both samples use the same author-supplied rule. An incorrect rule can reject
valid work or miss a defect, so keep independent regression tests. If an
upgrade changes the packaged runner, finish existing frozen tasks with
their original version or establish a new baseline before editing.

### Behavior-preserving refactors

Use `inputs` and `actual` to sample the original implementation. The example
below lives at `checks/count.mjs` in a project with a `src/count.js` module.

```js
import { countUnique } from "../src/count.js";

export const inputs = [["$id", "$id"], ["$id", "b"], ["$id", "b", "$id"]];
export const actual = values => countUnique(values);
```

Alternatively, supply `generate(index, random)` in place of `inputs`.
Omit expected results and mutants. Grub samples both sets on both revisions
and repeats each observation pass to detect unstable results. It compares
digests of canonical JSON. Object key order is ignored and array order matters.
Include boundary cases and project volatile objects to stable fields.
An identical digest only supports equivalence on the selected observations.

### Reuse in a project or CI

All behavior modes accept `--spec checks/name.mjs`. Use a project-relative
regular file of at most 128 KiB without links, outside `.git`, `.grub`,
`.catui`, `.catui-harness` and `node_modules`. Grub pins the file bytes at
task creation. The task adapter re-exports that module so relative imports
resolve from its original location. Grub checks the adapter, supplied file
and runners again before accepting evidence. Imported dependencies are
executable code. Keep the oracle independent of the implementation.

The same specs work outside Grub. In the Catui repository, try the
[runnable examples](../../../scripts/benchmarks/behavior/AGENT.md) on the current source.

```sh
npm run verify:behavior -- scripts/benchmarks/behavior/tool-limits.mjs
npm run verify:behavior -- --snapshot scripts/benchmarks/behavior/event-stream.mjs
```

For a project with `catui-agent` installed locally, run the shipped file
directly. To use TypeScript, install `tsx` locally and put `--import tsx`
after `node`.

```sh
runner=node_modules/catui-agent/dist/extensions/builtin/grub/verification/runner.mjs
node "$runner" ./checks/values.mjs
node "$runner" --snapshot ./checks/count.mjs
# Save the corpus field of the GRUB_PROOF JSON as digest before editing.
node "$runner" --compare "$digest" ./checks/count.mjs
```

The direct table command checks the current implementation. Snapshot and
compare use the same fixed seed and bind the spec bytes as well as the
observations. Preserve the digest from a trusted baseline in CI. A mismatch
exits nonzero. Standalone commands create no Grub task, grant no Grub
completion credit and make no model requests.

## Harness artifacts

Cancellation pauses the task durably and prevents automatic restart. `/grub
resume` can recover running, stopped, blocked or failed tasks, keeping their
identity, artifacts and cumulative usage. Resuming stopped work renews the
configured iteration allowance and resets consecutive failure/block counters.
Completed tasks are not resumed.

Repeated resume commands do not duplicate an iteration. Dispatch waits for the
current run and pending user messages to finish; unrelated runs do not advance
the task or add to its usage. Each dispatched prompt has a unique identity.
Goal and Grub share a continuation lease: explicitly starting or resuming one
pauses the other, and cancellation removes only the owning task's queued prompt.

Each task owns a directory at `.grub/<task-id>/`:

| File | Purpose | Who may write |
|------|---------|---------------|
| `feature-list.json` | Structured list of end-to-end features | Initializer writes the whole file once; coding agents may only flip `passes` and set `evidence` |
| `progress-log.md` | Dated notes describing each iteration | Agent, append-only |
| `init.sh` | Get-bearings + project smoke script run at the start of every iteration | Initializer; later agents may add project-specific smoke commands |
| `spec.mjs` | Optional behavior specification or project adapter | Initializer before baseline, or Grub for a supplied spec |
| `baseline*.mjs`, `candidate*.mjs` | Verification runners with a `-checks`, `-feature` or `-refactor` suffix for those modes | Grub |
| `state.json` | Durable `GrubTaskState` snapshot for cross-session resume | Controller, atomic writes |

`feature-list.json` schema (version 1):

```json
{
  "version": 1,
  "goal": "<user goal>",
  "features": [
    {
      "id": "kebab-slug",
      "category": "functional|verification|polish",
      "description": "observable behavior",
      "steps": ["actionable", "verification", "steps"],
      "passes": false,
      "evidence": "observable result or proof required before completion"
    }
  ]
}
```

The controller validates every mutation: changing `description`, `steps`,
`category`, `id`, list length, or reordering counts as a violation. Agents
are told up front that the only permitted edits are toggling `passes` and
setting `evidence`.

## How it works

- Each grub iteration is tagged with a `[GRUB:<id>:<n>]` prompt prefix so
  the extension can recognise its own injected turns.
- On start, grub creates the harness directory and writes the initial
  artifacts without creating a git commit. The harness keeps durable state on
  disk and leaves source changes visible in the working tree, avoiding noisy
  `grub(...)` commits unless the user explicitly asks for them.
- For ordinary tasks, two phase-specialized system prompts are injected via
  `before_agent_start`:
  - **Initializer prompt** (first successful turn): expand
    `feature-list.json` into 15-40 concrete features, harden `init.sh`,
    seed `progress-log.md`. No broad implementation yet.
  - **Coding prompt** (remaining turns): run `init.sh`, pick exactly one
    pending feature, implement + verify end-to-end, flip `passes` +
    `evidence`, and append to `progress-log.md`.
- At the end of every grub turn the assistant must emit a single
  `<loop-state>{"status":"continue|complete|blocked", "summary":"...", "nextStep":"..."}</loop-state>`
  block. The extension parses it and dispatches the next iteration or
  stops with a terminal status.
- **Ordinary task initialization**: during setup, only
  genuinely unfixable structural problems (feature count out of 15-40,
  unreplaced placeholder, non-kebab ids, duplicate ids) fail the turn and
  force a retry. Recoverable hygiene issues are auto-corrected instead of
  killing the task: a wrong `goal` is restored to the authoritative task goal,
  pre-marked `passes:true` are reset to `false`, and stray `evidence` is
  dropped. The sanitized list is written back to disk and becomes the baseline,
  so the phase always advances once the structure is valid.
- **Phase-aware failure budget**: the initializer gets a more forgiving budget
  (default 5) than execution (default 3, via `--max-fail`), because standing up
  a valid harness is a distinct, retry-friendly activity from execution work.
- **Mutation guard**: after the initializer creates the first real
  `feature-list.json`, each subsequent turn is diffed against the persisted
  baseline. Rewriting feature ids, descriptions, categories, steps, count, or
  order is rejected and retried; only `passes` and `evidence` may change.
- **Completion guard**: if the decision says `complete` but
  `feature-list.json` still has `passes:false` entries, the controller
  rewrites the decision to `continue` with a synthetic `nextStep`
  pointing at the first pending feature. The harness will not allow
  premature "done".
- **Cross-session resume**: `GrubTaskState` is written atomically to
  `state.json` on every transition. On the next session, `session_start`
  calls `discoverActiveTasks()` and adopts the most recent running task
  without auto-dispatching — the user types `/grub resume` to continue.
- **Safety limits**: 99 iterations and 3 consecutive failures by default;
  override with `--max-iter` / `--max-fail`. When a limit stops the task, the
  terminal summary includes the passing count and pending feature IDs so a
  later `/grub resume` or new task has an explicit handoff point.
- **Stale harness cleanup**: on extension load, terminal harnesses older
  than 30 days are pruned from `.grub/`.

## Legacy migration

Earlier versions wrote `feature-checklist.md` (markdown checkboxes). When a
new iteration starts and `feature-list.json` is missing but the legacy file
exists, its checkbox items are migrated into the JSON format (category
defaults to `functional`; `steps` start empty so the initializer can refine
later).

## Related

See the [workflow review](../../../.dev-docs/architecture-review/grub-workflow-review/closure.md)
for ordinary coding and checklist verification.
See the [behavior contract replay](../../../.dev-docs/architecture-review/grub-contract-review/closure.md)
for the feature and refactor checks. See the [repair comparison](../../../.dev-docs/architecture-review/grub-bugfix-review/experiment.md)
for paired historical tasks, model budgets and the offline partial-repair test.
See the [template review](../../../.dev-docs/architecture-review/grub-template-review/README.md)
for the three-way trial and independent reference checks.

For the recurring scheduler that runs prompts or slash commands on an
interval, see the sibling [`loop` extension](../loop/README.md).
