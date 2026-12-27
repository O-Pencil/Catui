# Local team workflow templates

Use a template for a repeatable sequence of team assignments. In a local interactive session, try the two-step planning and review example.

```text
/workflow init check
/workflow list
/workflow show check
/workflow run check Plan a migration for the settings file.
```

`init` writes a new file under the active agent profile at `workflows/check.json` and prints its location. It never overwrites a file. Edit it locally and use `show` to verify the execution order and resolved models. Catui does not discover templates in repositories or run them at startup.

`run` asks for confirmation with the workspace, goal, instructions, deadlines, models and write scope. Declining leaves the team unchanged. Review templates and the project before approving a run. Model providers receive task prompts, team context and relevant results. Local team storage retains assignments and transcripts.

## Example file

```json
{
  "version": 1,
  "maxAssignments": 2,
  "timeoutSeconds": 300,
  "steps": [
    {
      "id": "plan",
      "role": "planner",
      "prompt": "Propose a plan and identify relevant files."
    },
    {
      "id": "check",
      "role": "reviewer",
      "prompt": "Review the plan and report missing checks.",
      "dependsOn": ["plan"]
    }
  ]
}
```

Use a regular UTF-8 JSON file up to 32 KiB. Names and step IDs begin with a lowercase letter and contain at most 32 lowercase letters, digits or hyphens. Each step has a unique ID, a role and a plain-text prompt of up to 1,024 characters. The goal is separate from the file and allows up to 4,000 characters. Unknown fields, invalid roles, cycles, missing dependencies and duplicate dependency IDs block launch.

| Role | Model choice | SDK access |
| --- | --- | --- |
| `planner`, `researcher` | planning | Read-only workspace |
| `reviewer` | review | Read-only workspace |
| `implementer` | coding | Edits a separate Git worktree or local snapshot for this assignment |

Unconfigured roles use the current model. A missing configured model stops launch. Each assignment uses a new teammate. Shell tools, MCP and extension tools are disabled by the restricted SDK profiles. These controls limit the available tools and do not provide OS-level isolation. Templates contain data only. There is no script evaluator, shell interpolation, model-driven planning step or automatic handoff from a reply.

The runner sends one assignment per step in dependency order. Each direct dependency contributes up to 4,000 characters of its reply. Files are never automatically transferred or merged. A reviewer in the main checkout sees the implementer's reply and cannot inspect the separate workspace directly. Use the workspace path in the result to review files manually.

## Model routes outside templates

The ordinary `/team <task>` command uses the classification model to pick a preset and the planning model to organize work. Builder assignments use coding, reviewer and verifier assignments use review, and other specialized teammates use planning. Generic teammates keep the current model.

For the Agent tool and its Task alias, built-in `Plan` and `general-purpose` agents use planning and coding respectively when no specific model was requested. Explicit model choices and custom agent definitions retain their own selection. Unconfigured roles inherit the current model.

## Budgets and review

Set `maxAssignments` between 1 and 8 and `timeoutSeconds` between 1 and 1,800. The deadline covers the entire run. Expiry requests cancellation of the current assignment and prevents further sends. A single assignment may involve multiple model requests and retries. These limits do not cap tokens or currency.

Use `/tasks workflow/<run-id>` to inspect the current step, workspace paths and reply excerpts. Stop a run with `/tasks workflow/<run-id> stop`. A failure stops further assignments and marks the current team task blocked. A completed assignment records a successful reply. Independently verify changes before accepting them.

The last 12 completed run summaries remain available in the live host. Persistent team records are scoped to the checkout. Use `/team:task list` and `/team:status <name>` to inspect them after restart. Save any wanted changes before terminating a teammate, since termination removes its isolated workspace.
