# Memory evaluation

> P2 | Parent: [benchmark fixtures](../AGENT.md)

Member List
history.ts: runs the two actual NanoMem adapters over frozen historical tasks and a shared SAL snapshot. No provider credentials or personal memories are used.
load-memory.ts: loads NanoMem from a pinned Git revision or current source for both evaluations.
memory-ab.ts: offline prompt and hidden-path tool probes and opt-in live regression tasks on baseline or working-tree NanoMem.
memory-cases.ts: historical source snapshots, shared prior lessons and independent assertions for memory-ab.ts.
