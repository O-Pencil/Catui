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

## Phase 2

2027-01-02 · `feat/enduring-bot-r3r4` from ed4c9a34 after #45. Local implementation and synthetic comparisons only. See [EB03](findings/EB03-live.md) and [EB04](findings/EB04-embedded.md).

### R3 decision

Close the SDK question with **no new export**. The [executable host example](../../../docs/in-flight.mts) uses dispatch ownership, confirmed results, live resource holds and an abort signal from the host. The host passes its current mailbox to a request source. Authorization precedes aggregation and the observer receives detached frozen data. Host ownership and the settlement of the prompt promise determine lifetime. The host must signal abort, disposal, replacement and loss. Local supervision and loop end cannot establish terminal dispatch state.

Matched scripted trials on one authorized private session per run gave the following sample. Counts are per run, identical with and without observation. The first control includes cold startup. Times varied between runs.

| Input during response | Requests | Journal rows | Additional tail bytes | Control ms | Observed ms |
|---|---:|---:|---:|---:|---:|
| Steer | 2 | 6 | 147 | 134.1 | 19.0 |
| Follow-up | 2 | 6 | 147 | 13.8 | 13.5 |
| Deferred mailbox only | 1 | 4 | 0 | 9.3 | 12.0 |

The first request never included the arrival. The second request counted one visible undelivered item. A delivered item and an unrelated channel item added zero. Rejected prompts, failed handoff, revoked sharing, lost dispatches, stale tool events and independent sessions were exercised separately. The projection issues no prompts, commands or writes. No host concurrency or resource policy change.

### R4 decision

The R2 engine selects eligible rows. The facade adds deterministic configuration, strict failures, request-time reauthorization, plain text and exclusive learning. The same active semantic ID appeared once in both read-only results. Direct injection included extension instructions. Embedded recall omitted those and rendered a saved outcome once when both episode and facet matched. The initial duplicate regression fixture found four copies.

| Protected synthetic store | Text bytes | Revival calls | Semantic candidate queries | Sample ms |
|---|---:|---:|---:|---:|
| Direct read-only | 947 | 0 | 0 | 6.8 |
| Embedded read-only | 147 | 0 | 0 | 7.8 |
| Ordinary engine | 1068 | 1 | 1 | Unknown |

Ordinary recall revived two records for one archived preference and included it. Read-only missed that preference and left the directory unchanged. Directory checks cost additional reads. Times varied and do not establish a speed advantage. No disclosure observed in paired fixtures. No automatic or background calls. With valid scripted responses a consented exchange used one extraction call. Explicit work summaries added one work call each and enabled episode saving. Ten such exchanges and one requested consolidation made 21 calls. Existing JSON repair can retry invalid output. Provider tokens, cache usage, answer quality, cost and actual host-store parity remain unknown.

Each operation acquires an exclusive marker before learning. All sibling writes settle before errors propagate. Failure before mutation releases ownership. An interrupted write blocks reads and further learning until offline restoration. A revision check rejects mixed reads. The marker coordinates participating writers only. The host must ensure private ownership, approved visible text, dispatch cancellation and access revocation. No automatic repair, migration, production adoption or claim of crash-atomic storage.

### Phase 2 checks and workflow §6

Commands below omit PowerShell output filters. Node 20.20.0 on Windows, PowerShell 7.6.11.

```powershell
node --test --import tsx test/in-flight.test.ts test/session-supervision.test.ts test/session-runtime-owners.test.ts test/sdk-turn-tail.test.ts test/session-audience.test.ts
node --import tsx test/session-supervision.test.ts
node --test --import tsx test/in-flight.test.ts test/session-runtime-owners.test.ts test/sdk-turn-tail.test.ts test/session-audience.test.ts test/interactive-startup-rendering.test.ts test/interactive-memory-notify.test.ts
node --test --import tsx packages/mem-core/test/embedded.test.ts
node --test --import tsx packages/mem-core/test/embedded.test.ts packages/mem-core/test/event-memory.test.ts packages/mem-core/test/memory-correction.test.ts packages/mem-core/test/memory-policy.test.ts packages/mem-core/test/extraction-v2-dual-write.test.ts packages/mem-core/test/audience.test.ts
npm run build:deps
npm test --workspace catui-mem
$env:NODE_OPTIONS = "--test-reporter=spec"; npm test --workspace catui-mem
```

The reporter override ran in a separate PowerShell process.

* The first combined run passed 32 of 39 before the final embedded integration case was added. All seven supervision fixtures failed in the existing session bridge's POSIX-only registry check. The direct diagnostic reproduced the failures. Both left listeners open, so the stuck test processes were stopped. WSL distribution enumeration returned access denied. Rerun the supervision file on POSIX.
* The runtime, request-tail, audience and interactive smoke run passed 37 of 37 including extension-free memory delivery. Embedded passed 7 of 7. The named memory comparison passed 40 of 40 including R2. Counts overlap.
* Dependency build passed. Default TAP passed 95 of 96. The same existing Windows foreground assertion in adaptive-trace failed as in phase 1. The spec reporter passed all 96 unchanged tests. No skips.

```powershell
npm run verify:dip
npm run verify:quality
npm run verify:package-boundary
npm run build
npx tsc --noEmit
npm run verify:package-boundary:dist
npm run verify:structure
npx tsc --noEmit --strict --skipLibCheck --target es2022 --module nodenext test/reserves-consumer.mts test/embedded-consumer.mts
node dist/cli.js --help
git diff --check
```

All commands in the second block passed. DIP checked 816 headers and 45 modules. Structure retained 33 known oversize files. Reviewed entry points against ed4c9a34 because the historical symbol baseline is absent. Only catui-mem adds a public barrel symbol, `openEmbeddedMemory`. The embedded write capability stays internal. No new protocol, dependency, SDK entry point, extension or release change. Owner maps, source headers, package docs and SDK example describe the changed paths. Production package imports use protocol types and package-local code.

For standalone resolution, copied only catui-mem and catui-protocol manifests and built dist trees into a temporary consumer's node_modules outside the checkout, along with test/embedded-consumer.mts. Both commands passed using the checkout's Node type definitions. The runtime probe left the requested directory absent.

```powershell
npx tsc --strict --skipLibCheck --target es2022 --module nodenext --typeRoots node_modules/@types --types node (Join-Path $probe "embedded-consumer.mts")
node (Join-Path $probe "embedded-consumer.mjs") (Join-Path $probe "empty")
```

Deferred items include actual host integration, event-driven recall pending evidence, comparison against the authoritative host store, verified offline recovery, live quality and cost evaluation, PR and release. Catnip was untouched. Keep learning off in production until compatibility, ownership and recovery have been proven. O1 and O2 remain outside scope.
