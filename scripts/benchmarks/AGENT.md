# Benchmark fixtures

> P2 | Parent: ../../AGENTS.md

Member List
startup-offline.cjs: preloaded only in the benchmark subprocess, blocks HTTP and supplies a scripted streaming response.
startup-mcp.cjs: local stdio server that exercises MCP startup, initialization and tool discovery without provider access.
model-fixture.ts: real file-edit and tracker tasks with controlled tool catalogs, isolated SDK sessions and measured provider requests.
../model-eval.ts: offline deterministic matrix, optional configured-model and keyless loopback execution.
