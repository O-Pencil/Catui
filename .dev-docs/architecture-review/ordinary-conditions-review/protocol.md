# Prespecified paired comparison

Compare bundled ordinary coding and document feedback before and after
automatic condition inference. Keep the same CodingVerification lifecycle,
foreground checks, format warnings and one transient edit hint. Toggle only
the local inference constructor argument. The production default is on.
Both use a fresh disposable workspace. No slash command or manual spec
is needed in either arm. Compare ordinary sessions, outside Grub task mode.

Use the public JavaScript exercises in Aider Polyglot at
7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f. The six ordinary tasks are
adaptations of tournament, meetup, book-store, ledger, rest-api and
resistor-color-trio. Grade the first four by complete independent answers.
For the short API reference and label, use fixed content patterns and
length rubrics. These measure specified content and structure only.
The three programming tasks use Forth, Bowling and React from the prior
comparison. Reuse all 92 upstream tests with skipped cases enabled.

## Frozen policy

1. Ask for the complete file contents once per task. Strip surrounding
   whitespace. Both arms receive identical output as a successful write.
   Truncation and empty responses cannot be released. Alternate arm order.
2. For each code submission let the model choose between the same two
   public tests in both arms. Use the goal, actual transient reminder
   and filenames only in the brief selection call. The module test
   includes smoke plus one concrete input from each hand-authored
   project case. The other option runs smoke alone. Run the chosen
   foreground command in the isolated Bash sandbox and feed real events
   through the recorder. Invalid selections are withheld. Never force
   the model to select the suggested test. Both menus and all project
   checks exist before inference in either arm.
3. Treat the engine's warning or a failed public test as a refusal to
   release under the benchmark policy. Allow one corrected file after
   a public warning or failed test. Rerun the same selected checks.
   Use only public feedback and the submitted file in a repair. Do not
   issue a repair for truncation, missing output or invalid selection.
   The driver enforces these rules. In a normal session checks are
   advisory, tool execution requires the usual approvals and the
   extension schedules no additional model calls.
4. Grade each file independently, including withheld responses. A
   completion requires both release and full independent correctness.
   False releases are released answers failing the independent grader.
   Report false releases per release and per assigned task. Undefined
   denominators stay undefined. Include first and final submission counts.
5. Count all input, cache reads, writes and output from Messages usage.
   Attribute each shared call in full to both standalone arm costs.
   Count it once in actual usage. Share only identical requests within
   a task, including stage and output limit. Save aggregate counts and
   decisions without raw generations or secrets.

## Budget

Use deepseek-v4.1-flash-1214, temperature zero, thinking disabled. Limit
ordinary output to 384 tokens, code to 1,800 and test selection to eight.
Allow nine generation calls, six short selections and up to four distinct
repair calls. Stop starting repairs at 10,000 observed tokens and starting
any requests at 13,000. Check thresholds between requests. No transport
retry or reroll. Calibrate on known good and damaged outputs offline.
Public checks must have identical results across code arms given the same
selected test. Never pool calibration controls with model results.

## Reproduction

Use the clean checkout and macOS prerequisites in the [earlier protocol](../grub-polyglot-review/protocol.md).
From the Catui root run the following for offline controls.

```sh
node --import tsx scripts/benchmarks/conditions/run.ts --root /tmp/polyglot-cases
```

A separately authorized live run requires a credential piped on stdin
and both `--live` and `--output NEW_FILE`. It uses the same fixed
Alibaba Token Plan endpoint as the prior comparison.
