# CLI automation and measurement

Run `catui --help` for the static CLI reference. The help path skips session and tool startup. Extensions may register additional flags when the application starts.

## Review a diff in one prompt

Save a trusted local JSON Schema as `review.json` in the working directory.

```json
{
  "type": "object",
  "required": ["findings"],
  "additionalProperties": false,
  "properties": {
    "findings": { "type": "array", "items": { "type": "string" } }
  }
}
```

```sh
git diff | catui -p --stdin-context --permission read-only \
  --output-schema review.json --fail-on-agent-error --fail-on-tool-denial \
  "Review this diff for correctness. Return one finding per issue."
```

`--stdin-context` attaches the piped UTF-8 text to the first instruction as a JSON string. It preserves whitespace and avoids a separate user turn. Empty input or a missing instruction fails. Without this option, nonempty stdin remains a separate prompt before any positional messages. Additional positional messages always run in order. A single prompt may still require several model calls for tools, retries or extension work such as memory extraction.

`--output-schema` implies print mode and resolves its path under the effective working directory, including `--cwd`. Catui sends the schema with the last instruction, then validates the final answer locally. Use a self-contained synchronous JSON Schema. Draft 7 is the default and a declared 2019-09 or 2020-12 dialect is supported. Remote references, implicit type conversion, Markdown fences and extra text are rejected. Schema content goes to the selected provider, so keep secrets out of it.

In text mode, a successful run prints one validated JSON value. A malformed schema or invalid response exits nonzero. In `--mode json`, the existing JSON-lines stream remains intact. Consume the final `structured_output` event's `value` after checking the exit status. Invalid responses append a `structured_output_error` event. A schema that fails to compile stops the run before the first prompt.

`--fail-on-agent-error` and `--fail-on-tool-denial` count failures across the entire invocation, including an initial prompt with attachments. A later successful prompt cannot clear an earlier failure. For additional diagnostics use `--print-loop-result` or `--print-transcript` in text mode. Diagnostics go to stderr.

`--tools` selects base tools. Use `--permission read-only` for workspace inspection or `--permission workspace-write` for bounded file edits. The explicit profiles disable executable extensions and MCP. `--permission ask` requires interactive approval for writes and shell commands. An approved shell runs with the user's OS privileges. See `catui --help` for the related flags.

## Measure CLI startup

From the repository root, build first to measure the shipped CLI.

```sh
npm run build
npm run benchmark -- --runs 5 --output .benchmarks/startup.json
npm run benchmark:save -- --runs 5
npm run benchmark:compare -- --runs 5
```

Each cold sample starts a new process with a fresh temporary home, project and agent profile. The warm process reuses that profile. The benchmark leaves operating system caches alone. It uses a local streaming fixture and a one-tool stdio MCP server. No provider key is needed.

| Metric | End point |
| --- | --- |
| `help` | Wall time from spawn to successful exit with the full static help |
| `firstInput` | Node process time when the interactive editor has input handlers and the UI is running |
| `firstRequest` | Node process time when the offline print prompt reaches the completion transport |
| `mcp` | Node process time when the TUI receives the successful MCP tool count after persona binding |

Reports contain nearest-rank P50 and P95 milliseconds. Use `--runs 1` for a smoke test and increase the count for distribution estimates. A missing checkpoint, empty MCP catalog, timeout or nonzero exit fails the benchmark. Failed probes stay out of the timing samples. Use `--timeout 60000` to set a per-process deadline in milliseconds. `--source` selects TypeScript through tsx. Reports distinguish source and dist and only compare matching successful v2 baselines. The comparison marks P95 increases exceeding both 10 ms and 10 percent.

## Compare model tool use

The developer evaluation defaults to a scripted provider and uses the real SDK, file tools, ToolSearch and schema projection. It checks a TypeScript boundary fix and a tracker-directed version bump that must preserve dependency versions. Each task uses a separate temporary workspace with access limited to its fixture file and synthetic tracker tools. The offline matrix compares 8K and 32K context windows, 0, 20 and 100 extra schemas, and `eager`, `auto` and `deferred` loading. The tracker task requires at least one extra tool.

```sh
npm run eval:models -- --output .benchmarks/cli-models-offline.json
```

Scripted results test execution and payload size. They cannot establish how a real model chooses tools or how long its provider takes. `usage` is null for scripted runs. Each row records file verification, completion, tool order, first non-search tool correctness, errors, rounds beyond the shortest workflow, time to the first tool, total elapsed time and the serialized prompt and schema bytes at each provider call. Bytes are measured before provider-specific encoding. Live usage comes from provider reports.

For a keyless OpenAI-compatible server, first list the available local model IDs. Substitute the IDs returned by the check before running the second command.

```sh
npm run eval:models -- --check --local-url http://127.0.0.1:11434
npm run eval:models -- --live --local-url http://127.0.0.1:11434 \
  --models first-id,second-id --tools 20 --loading eager,auto \
  --output .benchmarks/local-models.json
```

For configured models, use provider-qualified IDs. A configured check resolves credentials without sending inference prompts. Live evaluation sends fixture data to the selected providers and may incur charges.

```sh
npm run eval:models -- --check --models provider/model-a,provider/model-b
npm run eval:models -- --live --models provider/model-a,provider/model-b \
  --tools 20 --loading auto --output .benchmarks/live-models.json
```

Each model and loading mode runs one task at zero extra tools and two tasks at positive counts. Each task allows up to seven assistant turns and eight tool calls. A two-minute timer requests cancellation. Unavailable models, missing credentials and unverified tasks exit nonzero. `--check` performs no tasks and contributes no passing samples.
