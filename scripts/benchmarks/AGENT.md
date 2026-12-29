# Benchmark fixtures

> P2 | Parent: ../../AGENTS.md

Member List
memory/: paired historical retrieval and live repair benchmarks. See [module map](memory/AGENT.md).
source-size.mjs: count maintained JS/TS code lines and physical lines by category at a Git revision.
grub-repairs.ts: six historical repair workspaces, public compatibility tests and independent grading.
grub-isolation.ts: read-only macOS subprocess confinement and Bash checks shared by the verification benchmarks.
polyglot/: paired coding and checklist behavior trials on upstream JavaScript exercises. See [module map](polyglot/AGENT.md).
conditions/: shared-first-response comparisons for automatic request conditions and public counterexamples. See [module map](conditions/AGENT.md).
grub-paired.ts: one ordinary, handwritten or table-based Grub trial with isolated grading and post-failure reference checks.
grub-messages.ts: optional Messages adapter with a two-request cap, format-specific instructions and one source replacement.
behavior/: reusable project specifications and offline Grub history controls. See [module map](behavior/AGENT.md).
editor.mjs: offline 1,000-line cursor and viewport benchmark with a 16 ms P95 budget.
startup-offline.cjs: preloaded only in the benchmark subprocess, blocks HTTP and supplies a scripted streaming response.
startup-mcp.cjs: local stdio server that exercises MCP startup, initialization and tool discovery without provider access.
model-fixture.ts: real file-edit and tracker tasks with controlled tool catalogs, isolated SDK sessions and measured provider requests.
../model-eval.ts: offline deterministic matrix, optional configured-model and keyless loopback execution.
