/**
 * [WHO]: One-tool stdio MCP startup fixture
 * [FROM]: Node readline
 * [TO]: scripts/startup-benchmark.cjs
 * [HERE]: scripts/benchmarks/startup-mcp.cjs - local handshake and tool list
 */
const { createInterface } = require("node:readline");
createInterface({ input: process.stdin }).on("line", (line) => {
	const { method, params, id } = JSON.parse(line);
	if (id === undefined) return;
	const result = method === "initialize"
		? { protocolVersion: params.protocolVersion, capabilities: { tools: {} }, serverInfo: { name: "probe", version: "1" } }
		: { tools: [{ name: "probe", description: "Benchmark fixture", inputSchema: { type: "object", properties: {} } }] };
	console.log(JSON.stringify({ jsonrpc: "2.0", id, result }));
});
