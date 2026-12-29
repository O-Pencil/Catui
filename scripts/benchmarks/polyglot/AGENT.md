# Polyglot verification comparison

> P2 | Parent [benchmark fixtures](../AGENT.md)

Member List

fixtures.ts: public task contracts, smoke checks and step descriptions.
checks/: frozen project tables and adapters, see [specs](checks/AGENT.md).
grader.ts: isolated independent exercise tests with all skipped tests enabled.
trial.ts: real extension events, bounded coding attempts and delivery decisions.
messages.ts: one fixed-provider Messages call with incremental, sanitized status and usage for both live benchmarks.
run.ts: offline calibration or capped live schedule with sanitized measurements.
summarize.mjs: offline validation, aggregate counts, token totals and fixed-submission comparison.
