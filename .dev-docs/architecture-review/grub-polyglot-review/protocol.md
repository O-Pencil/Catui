# Prespecified comparison

The unit is one JavaScript exercise in one condition. Use the clean Aider-AI
polyglot-benchmark checkout at 7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f.
Select exercises that require state across calls, nonlocal edge cases and
an independent runnable suite. No selection on model results. Use all 49
Forth, 30 Bowling and 13 React (spreadsheet) tests. All 89 xtest cases run.
A Node adapter implements the suites' two assertions, including exact error
messages. Missing events or timeouts earn zero. This is a custom subset.

| Exercise | 1 | 2 | 3 | 4 |
| --- | --- | --- | --- | --- |
| Forth | chat-off | grub-on | chat-on | grub-off |
| Bowling | grub-off | chat-on | grub-on | chat-off |
| React | chat-on | grub-off | chat-off | grub-on |

Run serially with fresh sessions through the built-in extension. Supply
the same goal, fifteen requirements, starter and one basic test in each
condition. The extension contributes its own instructions. With checks on,
use `/verify --checks --spec checks.mjs` or `/grub --checks --spec checks.mjs`,
including a baseline and real foreground test receipts. With checks off,
use `/verify off` or default checklist Grub. Smoke is always required.
Keep grader inputs, answers, test results and diagnostics out of prompts.
Run the same standalone verifier on each submission after the decision,
with a fixed seed, solely to quantify filtering on identical code.

Grub uses a preloaded checklist and up to three iterations including setup.
The transport applies one ES module per model response. A READY declaration
supplies the checklist evidence and completion request for the whole module.
It also signals a delivery attempt in ordinary mode. Grub must actually
complete. Ordinary verification is advisory, so this benchmark counts a
release when READY and smoke pass and, if enabled, the extension reports
Verified. It cannot suppress a streamed answer. These are bounded coding
turns with real extension events, without the full CLI, tool planning,
interactive exploration, model-written specifications or a paid initializer.

One fresh Messages call per cell. A valid READY submission failing public
checks can get one more call with its code and public failure information.
No retries for grading failures, transport faults, malformed or truncated
answers. Maximum four repairs, in run order. Stop starting repairs at
33,000 observed tokens and all calls at 42,000. These thresholds apply
between requests. Limit input to 24,000 bytes per call and output to
1,536 tokens. Use deepseek-v4.1-flash-1214 at temperature zero with
thinking disabled. Sum provider input, cache reads, cache writes and output.
Report all calls including unsuccessful submissions. No currency conversion.

Primary comparison uses first submissions. Also report last submissions
including repair costs. Completion requires both release and every external
test passing. Report raw correctness separately. A false release is an
accepted solution failing any external test. Divide by releases for the
user-facing risk and by tasks for incidence. Zero denominators are undefined.
Track correct but unreleased solutions, and distinguish offline negative
controls from paid results. No statistical generalization from three tasks.

## Calibration before live use

All starters score zero. Unmodified proof solutions pass all 92 tests.
Removing Forth case folding, a Bowling strike bonus or React callback
removal leaves 43/49, 26/30 and 11/13 respectively. Each passes smoke.
The additional checks reject each, then accept the reference on repair.
During preflight a Forth alias case disagreed with a passing proof solution.
Use a constant-derived word for that public binding case. Freeze the tables
before the live run. Never tune them against paid results.

## Reproduction

From the Catui repository root on macOS with installed dependencies, use
a clean checkout in a new directory. The default run is offline after clone.

```sh
git clone --filter=blob:none --sparse https://github.com/Aider-AI/polyglot-benchmark.git /tmp/polyglot-cases
git -C /tmp/polyglot-cases sparse-checkout set javascript
git -C /tmp/polyglot-cases checkout --detach 7e0611e77b54e2dea774cdc0aa00cf9f7ed6144f
node --import tsx scripts/benchmarks/polyglot/run.ts --root /tmp/polyglot-cases
```

Only for a separately authorized live rerun, append `--live --output NEW_FILE`
and pipe a credential on stdin. Live uses the fixed Alibaba Token Plan
Beijing Messages endpoint. Results are incremental, sanitized and local.
Service changes, task IDs and sampling can affect repeatability.
