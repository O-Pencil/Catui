# Reduction acceptance

Design decisions are in the [review](README.md). Record P0 before changing production code and P1 after replay. Reopen on a public surface change, different output or side effect, or a previously undocumented supported consumer of a removed helper.

## P0 accepted

- `node scripts/benchmarks/source-size.mjs 372ea99` and the P0 tree both report 725 production files, 172,518 physical lines and 134,006 code lines. Production delta is zero. Tests add 275 physical JS/TS lines net and the measurement tool adds 59.
- `npm run verify:full` passed including build, DIP, quality, both package checks, type checking, 37 existing size exceptions and 1,158 passing test invocations. Separate `npx tsc --noEmit` passed. The harness passed 16 scenarios with no policy violations, unpaired calls or replay divergence. All nine public entry points have 220 entry/name pairs in total.
- `npm run eval:models` passed 30 offline scenarios with 109 requests, 734,753 schema bytes and 204,667 prompt bytes in this checkout. Absolute fixture path length can change totals.
- Focused Node checks passed 88 tests. `npm run test --workspace @catui/ai -- test/google-` passed 28 tests. The original read-file cassette incorrectly replayed a 401 and expected an obsolete Soul warning. Before any production edit, replace that duplicate error fixture with an offline two-response tool call and assert the actual tool result. Keep the hello 401 case. Both print cases now pass via `npx vitest run --config tests/characterization/vitest.config.ts`. Freeze these fixtures for P1.
