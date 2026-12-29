# Polyglot comparison acceptance

Completed in the working tree based on 372ea999 using macOS and Node
24.21.0. See the [protocol](protocol.md), [results](experiment.md) and
[per-call measurements](runs.json). The [driver](../../../scripts/benchmarks/polyglot/AGENT.md)
uses the same isolated Bash boundary as the historical repair trials.
The older driver now selects the Grub command by name because the extension
also registers ordinary verification.

## Gates and PR self-check

- [x] Dedicated review and measurement boundary recorded before development.
  P1, P2 module maps and P3 headers cover the new development tools.
  No product configuration, default prompt, public API, runtime dependency,
  reverse import or service locator was introduced.
- [x] `npm run verify:dip` passed with 788/788 production headers, 45
  module maps and 36 extensions. `npm run verify:quality` passed on 864
  files. Static and distribution package boundary checks both passed.
  Structure reported 32 existing oversized files with no new violations.
- [x] `npm run build` and `npx tsc --noEmit` passed. Direct TypeScript
  diagnostics for the six benchmark source files passed.
- [x] The public symbol baseline file was absent. The package export map
  matched HEAD and the nine entry sources plus wildcard re-exports
  (14 files in all) matched both HEAD and origin/main.
- [x] Harness critical tests passed 416/416. The offline evaluation passed
  with no replay divergences, policy violations or unpaired calls. The
  overlapping focused Grub and ordinary SDK suite passed 120/120. The
  verification plan passed 35/35.
- [x] Offline calibration passed in all 12 cells. The live run exercised
  both slash commands, acceptance, withheld answers, truncation and public
  feedback. The 15 requests used 36,790 provider tokens. No API access
  occurs on the default path. The saved measurements match the live log.
  Recomputed totals independently and verified that an incomplete grid,
  missing usage and inconsistent delivery flags fail offline analysis.

No change to ordinary or Grub defaults is implied by three exercises.
Reopen the comparison for additional independent tasks, repeated draws
or a separate trial of checking the first answer before requesting a repair.
An interactive end-to-end trial would need to include context, checklist
generation, tools and associated provider costs.
