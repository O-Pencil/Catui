/**
 * [WHO]: Fixed Messages model, per-call Usage and a single request without retries
 * [FROM]: Caller-provided in-memory credential, prompt, output limit and measurement callback
 * [TO]: Explicit live runs of the Polyglot and automatic conditions comparisons
 * [HERE]: scripts/benchmarks/polyglot/messages.ts - callers own budgets, parsing and storage
 */

export const model = "deepseek-v4.1-flash-1214";
const endpoint = "https://token-plan.cn-beijing.maas.aliyuncs.com/apps/anthropic/v1/messages";
export type Usage = { status?: number; input?: number; read?: number; write?: number; output?: number };
type ResponseBody = {
	content: { type: string; text?: string }[];
	stop_reason: string;
	usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
};

export async function request(key: string, prompt: string, maxTokens: number, usage: Usage, save: () => void) {
	const response = await fetch(endpoint, {
		method: "POST", redirect: "error", signal: AbortSignal.timeout(90_000),
		headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
		body: JSON.stringify({ model, max_tokens: maxTokens, temperature: 0, thinking: { type: "disabled" },
			messages: [{ role: "user", content: prompt }] }),
	}).catch(() => { throw new Error("Messages request failed"); });
	usage.status = response.status;
	save();
	if (!response.ok) throw new Error("HTTP " + response.status);
	const body = await response.json().catch(() => { throw new Error("Invalid Messages response"); }) as ResponseBody;
	const { input_tokens: input, output_tokens: output, cache_read_input_tokens: read = 0, cache_creation_input_tokens: write = 0 } = body.usage;
	const counts = [input, read, write, output];
	if (!counts.every(n => Number.isSafeInteger(n) && n >= 0)) throw new Error("Invalid token accounting");
	Object.assign(usage, { input, read, write, output });
	save();
	const text = body.content.filter(part => part.type === "text").map(part => part.text).join("\n");
	return { text, truncated: body.stop_reason === "max_tokens", tokens: counts.reduce((a, b) => a + b, 0) };
}
