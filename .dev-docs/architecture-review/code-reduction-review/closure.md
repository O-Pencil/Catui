# Reduction acceptance

Design decisions are in the [review](README.md). Reopen on a public surface change, different output or side effect, or a previously undocumented supported consumer of a removed helper.

## P0 accepted

- `node scripts/benchmarks/source-size.mjs 372ea99` and the P0 tree both report 725 production files, 172,518 physical lines and 134,006 code lines. Production delta is zero. Tests add 275 physical JS/TS lines net and the measurement tool adds 59.
- `npm run verify:full` passed including build, DIP, quality, both package checks, type checking, 37 existing size exceptions and 1,158 passing test invocations. Separate `npx tsc --noEmit` passed. The harness passed 16 scenarios with no policy violations, unpaired calls or replay divergence. All nine public entry points have 220 entry/name pairs in total.
- `npm run eval:models` passed 30 offline scenarios with 109 requests, 734,753 schema bytes and 204,667 prompt bytes in this checkout. Absolute fixture path length can change totals.
- Focused Node checks passed 88 tests. `npm run test --workspace @catui/ai -- test/google-` passed 28 tests. The original read-file cassette incorrectly replayed a 401 and expected an obsolete Soul warning. P0 replaced that duplicate error fixture with an offline two-response tool call and an assertion on the actual file contents. The hello 401 case remains. Both print cases passed via `npx vitest run --config tests/characterization/vitest.config.ts`. The cassettes and goldens stayed fixed through P1.

## P1 accepted

Run `node scripts/benchmarks/source-size.mjs b8ff81fd` and repeat with the P1 commit from the repository root. Use Node with the workspace dependencies and Git supporting `cat-file --batch -Z`. Counts reflect the isolated revision and exclude other work in progress.

| Area | Net code lines removed | Net physical lines removed |
| --- | ---: | ---: |
| Gemini and Vertex SDK paths | 480 | 516 |
| Plan, Security Audit, Recap and Teach | 479 | 721 |
| Interactive components and tips | 412 | 605 |
| HTML export | 220 | 296 |
| Resource discovery | 212 | 264 |
| Private settings, prompt and SDK helpers | 102 | 131 |
| Total | 1,905 | 2,533 |

The production tree has 720 files, 132,101 code lines and 169,985 physical lines. Eight private files were removed and three shared implementations added. The 1.42% code reduction falls short of the 5% planning estimate. Test-only cleanup removed four physical lines net in P1. Across both stages tests grew by 271 lines and tooling grew by 59. All JS/TS categories combined fell from 342,758 to 340,555 physical lines.

### Verification and PR checks

- Both stages passed `npm run verify:full` and `npx tsc --noEmit`. DIP, quality, static and built package boundaries, build, types and the structural ratchet passed. The 37 recorded size exceptions remain. The final full run had 1,158 passes and no skips or failures. The supplementary suites overlap with this total.
- The nine public declaration entry files and 220 exported entry/name pairs matched. No newly exposed host API or provider loader, dependency, flag, command or default activation. The optional exporter retains its existing dependency on the core exporter. Extensions still own command dispatch. Module maps and source headers were checked alongside the changes.
- Both 30-case model reports matched after removing elapsed and first-tool timings. The 16 harness scenarios again passed with zero divergences, unpaired tool calls or policy violations. An additional local comparison matched 512 prompts and eight discovery trees, including nested ignore rules, links and missing targets. Queued settings snapshots matched after flush.
- Focused comparisons covered 200 offline Google SDK cases, 1,728 rendered summary frames and 80 Teach formatting inputs. Interactive smoke covered settings visibility, theme previews, thinking selection, API-key input and loader tips. HTML output, errors, plan recovery, permissions, recap prompt text and resource discovery passed with the same test cases on both implementations. A supplemental compiler check found eight pre-existing diagnostics in touched test files outside the root build. These were resolved and the 88 focused tests and both print replays passed again against both source versions.
- The results cover fixtures and simulated clients. Live provider calls, Windows and out-of-contract absolute imports of removed private files were not tested. Retain Evolution V1 compatibility files. Configuration redesign, task scheduling and consolidation of execution policies remain outside this phase.

Reproduce the focused Node suite with the following command.

```sh
node --test --import tsx test/extension-smoke.test.ts test/export-html-branch-navigation.test.ts \
  test/extension-command-completions.test.ts test/system-message-rendering.test.ts \
  test/plan-mode.test.ts test/security-audit.test.ts test/builtin-extension-registry.test.ts \
  test/recap-renderer.test.ts test/system-prompt.test.ts test/resource-discovery-contract.test.ts
```
