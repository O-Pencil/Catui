# Executable behavior examples

> P2 | Parent [benchmark fixtures](../AGENT.md)

Member List

tool-limits.mjs: feature table for read, grep and find limits, including a missing API.
grub-options.mjs: feature table for quoted goals, preserved flags and option termination.
structural-boost.mjs: sampled file overlap scores for a memory scoring refactor.
event-stream.mjs: async completion and result observations with a waiting stream consumer.

## Run locally

From the Catui root, the first two examples check expected behavior on the
current source. The last two capture behavior for later comparison.

```sh
npm run verify:behavior -- scripts/benchmarks/behavior/tool-limits.mjs
npm run verify:behavior -- scripts/benchmarks/behavior/grub-options.mjs
npm run verify:behavior -- --snapshot scripts/benchmarks/behavior/structural-boost.mjs
npm run verify:behavior -- --snapshot scripts/benchmarks/behavior/event-stream.mjs
```

Save the `corpus` value from the relevant snapshot. After editing, replace
`--snapshot` with `--compare "$digest"` using the saved value.
For an interactive task, use the same path with `/grub --refactor --spec`.
A feature table that already passes is a regression check. A new feature task
requires at least one unmet expectation.

Use `node --test --import tsx test/grub-contract-history.test.ts` to run
the [retrospective replay](../../../.dev-docs/architecture-review/grub-contract-review/closure.md)
on available local Git revisions. No model or external source is required.
