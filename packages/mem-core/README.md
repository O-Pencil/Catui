# catui-mem

> Persistent memory engine for AI coding agents with consolidation, scoring, and insights.

## Features

- **Dual-path extraction**: LLM-based or heuristic regex fallback
- **Seven memory types**: Knowledge, Lessons, Preferences, Decisions, Entities, Patterns, Struggles
- **Stanford-style scoring**: Recency, importance, and relevance weighting
- **Utility-based eviction**: Access frequency vs base impact
- **A-MEM style linking**: Automatic memory association
- **Mem0-style updates**: Add, update, delete, retract operations
- **Event-driven recall** uses the task, workspace paths, identifiers and error codes to retrieve relevant experience.
- **Verified learning** uses matching edits, subsequent checks and clean completion to adjust memory strength.
- **Privacy protection**: PII filtering and TTL expiration
- **Bilingual prompts**: Chinese and English support
- **Insights reports**: Pattern/struggle analysis with recommendations

## Installation

```bash
npm install catui-mem
```

### Audience-bound engine

The R2 branch accepts `new NanoMemEngine({ memoryDir, access, defaultScope })`. Use a live `AudienceAccess` from the host and bind the applicable project, user, workspace and branch in `defaultScope`. Keep the directory private and serialize all writers. Use a fresh directory separate from older readers and the ordinary local extension. There is no import or backfill.

The engine derives the Bot and default visibility from the bound origin. A protected reader ignores unlabeled records and incomplete labels. Local callers continue using unlabeled records. Named shared facts require a prior host grant and remain read-only to recipients. Writes require exact origin, ownership and visibility. Isolated audiences have no learning or shared access. A query cannot change the bound reader.

Protected recall computes embeddings over authorized candidates in memory and skips the global recall snapshot. Use a fresh event reader per request. Persistent embedding sync returns zero. Directory-wide maintenance, deduplication, archiving and link rebuilding are disabled. Consolidation needs a single project. Unbound V2 table helpers reject labeled rows. The store still writes multiple files separately. The host must supervise errors and avoid concurrent writers.

### Embedded memory

Use the package root with extensions disabled. Supply a private absolute directory dedicated to this format, a project and a live, authenticated `AudienceAccess`. The engine derives the Bot and audience from that binding. Keep other writers and legacy readers out of this directory. Leave an unverified host store under its original owner.

```ts
import { openEmbeddedMemory } from "catui-mem";
import type { AudienceAccess } from "catui-protocol";

async function start(enabled: boolean, memoryDir: string, project: string,
  access: AudienceAccess, prompt: string) {
  const memory = openEmbeddedMemory(enabled && { memoryDir, project, access });
  return memory?.begin(prompt);
}
```

Disabled returns undefined. Register no source in that case. Otherwise use `turn.context` as an async request-tail source. It reads current authorized memories each time, with no archive revival, semantic candidate query, global scoring hints, tool instructions or system prompt changes. There is no tool-event adapter. Call `turn.discard()` on cancellation. Read-only is the default. Its `finish()` releases the turn and `consolidate()` rejects.

For learning supply `mode: "learn"` and an explicit `llm` with the exported `LlmFn` signature. Isolated audiences cannot learn. Require separate approval for every completed exchange before calling the following operation.

```ts
await turn.finish({
  approved: true, completed: true,
  messages: [{ role: "user", text: visibleRequest }, { role: "assistant", text: visibleReply }],
});
```

Pass alternating pairs of approved visible text only. The host must exclude derived context, tool logs and hidden reasoning before flattening. The library rejects extra message fields, unexpected roles and request-tail envelopes, and masks credentials. Supplying an approved `workSummary` also requests work extraction and saves that summary as an episode. No raw exchange is used as an episode. Await `memory.consolidate(signal)` separately when wanted. The existing engine threshold still applies.

Every learning operation acquires an exclusive file in the dedicated directory. Overlapping readers reject if a write is active or the revision changes during recall. On success the owner renames `.embedded-writing` to `.embedded-revision`. A failure before any table write releases the marker. An interrupted or failed mutation leaves it in place and blocks further use. Never expire or delete that marker to resume. Stop all owners and restore a verified, consistent backup offline. This detects interrupted participating writers and does not guarantee atomic multi-file persistence against power loss or outside writes.

### Using the Catui extension

The extension builds a fresh local index on each request. When a tool reveals
a relevant file, symbol or error, the next model request can include a short
hint on the matching tool result. The session journal keeps the original
result. Use `/memory explain` to see which records contributed.

The adapter stores bounded event metadata with applicable V2 memories.
Older records still load. A change in file size or modification time calls
for revalidation. In writable mode, a successful edit followed by an
attributable foreground check can reinforce an exposed memory. A failed check
lowers its rank. A new procedure starts as a draft and needs two more
verified successes than failures, with a passing latest result, for promotion.
Direct engine callers can still supply their own context tags. Calling
`getMemoryInjection` alone no longer counts as a successful use.

### Adaptive advice

English and Chinese task descriptions can match local diagnostic classes
and software concepts. NanoMem stores a repair after a supported foreground
check fails, an attributable edit succeeds and the same check passes.
The next similar request can receive a possible cause and an ordered list
of steps. A matching read or edit advances the suggested step. Reversing
a known fix may produce a nonblocking warning. No stored command runs.

Use `/memory learning` to inspect the workspace's verified cases and signal
weights, or `/memory learning <id>` to inspect one record. Use
`/memory forget <id>` to remove its local case and comparison. Weights
aggregate multiple tasks and remain independent of individual records.
The local files live under `adaptive/` in the configured memory directory.
Automatic matching, learning and comparisons add no model calls.

## Quick Start

```typescript
import { NanoMemEngine, getConfig } from 'catui-mem';

// Create engine with defaults
const engine = new NanoMemEngine();

// Extract memories from conversation
const items = await engine.extractAndStore(
  "User: The API endpoint is /api/v1/users\nAssistant: Got it, I'll remember.",
  "my-project"
);

// Get memory injection for system prompt
const injection = await engine.getMemoryInjection(
  "my-project",
  ["api", "rest", "typescript"]
);

console.log(injection);
// ## Memory Injection
//
// ### Knowledge
// - The API endpoint is /api/v1/users
//
// ---
// This memory injection is based on your conversation history...
```

## Memory Types

| Type | Purpose | Half-Life |
|------|---------|-----------|
| `knowledge` | Project facts, API info | 60 days |
| `lessons` | Errors, solutions, learnings | 90 days |
| `preferences` | User preferences, style habits | 120 days |
| `decisions` | Architectural choices | 45 days |
| `entities` | Named entities (people, projects) | 30 days |
| `patterns` | Behavioral patterns (trigger→behavior) | 180 days |
| `struggles` | Struggle experiences (problem→attempts→solution) | 120 days |
| `work` | Work summaries (goal + summary) | 45 days |

## Configuration

```typescript
import { NanoMemEngine, getConfig } from 'catui-mem';

const config = getConfig({
  memoryDir: './my-memory',
  tokenBudget: 8000,
  budget: {
    lessons: 0.25,
    knowledge: 0.25,
    episodes: 0.15,
    preferences: 0.1,
    work: 0.15,
    facets: 0.1
  },
  halfLife: {
    lesson: 90,
    fact: 60,
    pattern: 180
  },
  locale: 'zh' // or 'en'
});

const engine = new NanoMemEngine(config);
```

## API Reference

### Constructor

```typescript
constructor(overrides?: Partial<NanomemConfig>, llmFn?: LlmFn)
```

### Methods

- `extractAndStore(conversation, project)` - Extract and store memories
- `getMemoryInjection(project, contextTags, scope?)` - Get memory for system prompt
- `saveEpisode(episode)` - Save a conversation episode
- `consolidate()` - Consolidate episodes into long-term memory
- `searchEntries(query, scope?)` - Search memories
- `forgetEntry(id)` - Delete a memory
- `getStats()` - Get memory statistics
- `generateInsights()` - Generate insights report

### Extension Integration

For Catui integration:

```typescript
import nanomemExtension from 'catui-mem/extension';

// In Catui
api.registerExtension(() => nanomemExtension);
```

## Storage Structure

```
~/.nanomem/memory/
├── knowledge.json
├── lessons.json
├── preferences.json
├── facets.json
├── work.json
├── meta.json
└── episodes/
    ├── *.jsonl
```

## Environment Variables

- `NANOMEM_MEMORY_DIR` - Override memory directory (default: `~/.nanomem/memory`)
- `NANOMEM_TOKEN_BUDGET` - Token budget for injections (default: 6000)
- `NANOMEM_LOCALE` - Locale for prompts (`en` or `zh`, default: `en`)
- `NANOMEM_TRANSFER=1` allows sharing a reviewed diagnostic class with another opted-in workspace in the same profile after two verified successes. Project scope disables transfer.
- `NANOMEM_EXPERIMENT=1` randomly shows or withholds one eligible suggestion for a comparison in writable mode. Preferences, explicit continuity questions and pre-action warnings are excluded.

## License

MIT
