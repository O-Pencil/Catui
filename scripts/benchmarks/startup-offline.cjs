/**
 * [WHO]: Offline transport and first-completion request timestamp for CLI startup probes
 * [FROM]: Node globals
 * [TO]: Preloaded only into the isolated benchmark subprocess
 * [HERE]: scripts/benchmarks/startup-offline.cjs - benchmark fixture
 */
globalThis.fetch = async (input, init) => {
	const url = typeof input === "string" ? input : input.url ?? String(input);
	if (url !== "https://benchmark.invalid/v1/chat/completions") {
		throw new Error("Network unavailable in startup benchmark");
	}
	const dispatch = performance.now();
	const payload = JSON.parse(init?.body ?? await input.clone().text());
	const user = payload.messages?.findLast((m) => m.role === "user");
	const text = Array.isArray(user?.content) ? user.content.find((part) => part.type === "text")?.text : user?.content;
	if (text?.startsWith("Return benchmark-ok")) {
		process.stderr.write(`[profile] offline_request_ready: ${dispatch.toFixed(2)}ms\n`);
	}
	const chunks = [
		{ index: 0, delta: { role: "assistant", content: '"benchmark-ok"' }, finish_reason: null },
		{ index: 0, delta: {}, finish_reason: "stop" },
	].map((choice) => `data: ${JSON.stringify({ id: "fixture", choices: [choice] })}\n\n`);
	return new Response(chunks.join("") + "data: [DONE]\n\n", {
		headers: { "content-type": "text/event-stream" },
	});
};
