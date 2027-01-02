# Branch acceptance

2027-01-02 · `feat/enduring-bot-reserves` from `e35a01d6`. R1 and R2 implemented locally. [Review](README.md) and [plan](../../plans/enduring-bot/2027-01-02-plan-020.md). Landing, live evaluation and release are pending. R3, R4, O1 and O2 remain deferred.

## Matched offline requests

Two prompts per run, one synthetic image, the same model and tools within each pair, two synthetic persona overrides and an AGENTS.md fixture. The inline extension adds a context message and one probe tool call. The other fixture has no runner or tool calls. Each pair made identical numbers of model and tool requests. No background, memory or history model calls occurred.

| Loop | Inline | Requests per run | Control ms | Two contributions ms |
|---|---|---:|---:|---:|
| Standard | Off | 2 | 33.1 | 23.8 |
| Standard | On | 3 | 50.7 | 21.9 |
| Weak-model-compatible | Off | 2 | 19.5 | 19.9 |
| Weak-model-compatible | On | 3 | 23.9 | 23.2 |

These are one sample from repeated scripted checks. Timings include local work and vary with load. The serialized SDK stream input matched the control after removing the final record and normalizing timestamps and temporary roots. The sample record added 146 JSON bytes excluding the array separator per request. Empty inputs contributed zero. No tail appeared in message events, the journal or replay. A moved tail can reduce cache reuse after the first difference. Provider serialization, peak and total input tokens, injected tokens, output tokens, cache reads and writes, cost and live answer quality are unknown. No speedup or cache savings claimed.

## Isolation decisions

* Require a host-verified parent audience for side threads and a separate journal per exact origin. Host callbacks enforce current grants, including dependencies of previous replies. The host owns active dispatch state and cancellation on revocation.
* Default new protected records to the originating audience. Only explicit host grants for named non-isolated audiences allow sharing. Recipients cannot edit shared facts. Isolated learning is disabled. Unlabeled data remains local. Missing, mismatched and unknown protected labels deny access.
* The paired fixtures check replay, off-branch contamination, metadata, ranking, format selection, event hints, embedding inputs, references, links, extraction, corrections, deletion, revival and consolidation. No denied disclosure observed in these fixtures. Unbound startup maintenance checks for protected rows before backup. Existing eviction allowances apply per protected project.
* Full journal checks for recent counts and preflight scans before maintenance add reads. Protected writes preserve other partitions and still require one writer. Private host paths must exclude older binaries. No migration, new store or format bump.

## Workflow §6 and reproducible checks

* Updated the root map, owner maps, file contracts, SDK and package docs. Production memory code consumes protocol types only. Removed the memory package's shadow protocol declaration. Reviewed entry point diffs against e35a01d6. The historical public-symbol baseline file was absent.
* Public additions include root `TurnTailSource` and optional `turnTail`, session `createAudienceAccess`, optional manager access arguments and journal labels, five protocol types, memory `canRecall`, optional access and scope fields. The legacy consumer and the opt-in consumer compiled together. Rejected operations on protected data are intentional.
* R1 passed 29 tests in the SDK, context-window and runtime-owner suites. Both phases passed the five workflow gates, the dist boundary check and the consumer compile below. Structure passed with 33 existing oversize files. CLI help and the interactive startup and memory notification tests passed.
* The combined new suites passed 23 tests. The broader runtime, journal, extension and TUI run passed 78 tests including the new root tests. The agent loop suite passed 91 tests. Counts overlap.
* The default Windows TAP run of the memory package passed 88 of 89. The existing adaptive-trace foreground assertion fixture receives doubled Windows path separators. The spec reporter ran the same 89 tests successfully. The CLI runtime suite passed 15 of 17. Windows denied symlink creation for AGENTS.md and project/link with EPERM. Rerun on a symlink-capable host. No tests were disabled.

```powershell
node --test --import tsx test/sdk-turn-tail.test.ts test/session-audience.test.ts packages/mem-core/test/audience.test.ts
node --test --import tsx test/session-audience.test.ts test/sdk-turn-tail.test.ts test/context-window.test.ts test/session-runtime-owners.test.ts test/session-listing-memory.test.ts test/session-manager-header.test.ts test/session-tag.test.ts test/agent-session-abort-listener-cleanup.test.ts test/agent-session-recovery-tail.test.ts test/interactive-startup-rendering.test.ts test/interactive-memory-notify.test.ts test/extension-agent-result.test.ts test/extension-command-completions.test.ts
npm test --workspace @catui/agent-core -- test/agent-loop.test.ts
node --test --import tsx test/cli-runtime.test.ts
npm run build:deps
npm test --workspace catui-mem
pwsh -NoProfile -Command '$env:NODE_OPTIONS="--test-reporter=spec"; npm test --workspace catui-mem'
npm run verify:dip
npm run verify:quality
npm run verify:package-boundary
npm run build
npx tsc --noEmit
npm run verify:package-boundary:dist
npm run verify:structure
npx tsc --noEmit --strict --skipLibCheck --target es2022 --module nodenext test/reserves-consumer.mts
node dist/cli.js --help
```

Copied manifests and built dist trees into an offline consumer's node_modules. Verified resolution for catui-agent, its session subpath, catui-protocol and catui-mem outside workspace links. The consumer compiled and exercised the bound manager and memory reader. External dependencies remained available from the parent checkout.

## Before rollout

Retain the PR and release gates. Verify actual host identity and storage ownership, authenticated inheritance and revocation, real provider ordering and usage, and the broader live host scenarios with separate authorization. Decide on cost with measured provider data. Release compatible protocol declarations first, memory second and agent last with matching ranges. No versions changed or registry installation attempted. Roll back by disabling the integration and keeping protected data under its original access controls.
