/**
 * [WHO]: Bounded Messages API worker for checklist, handwritten and table-based historical repairs
 * [FROM]: Explicit HTTPS endpoint, credential on stdin, isolated fixture and Grub instructions
 * [TO]: grub-paired.ts in opt-in live Messages mode
 * [HERE]: scripts/benchmarks/grub-messages.ts - no agent shell or automatic retries
 */
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { writeFeatureList } from "../../extensions/builtin/grub/grub-feature-list.js";
import type { GrubTaskState } from "../../extensions/builtin/grub/grub-types.js";

const formats = {
	baseline: "Return <items>15 separate short lines, each a different testable checkpoint covering this goal</items>. The host assigns ids and creates the checklist.",
	handwritten: "Start with <spec> and close with </spec>. Write ONLY a compact JavaScript module, under 850 tokens, no comments or fences. Compare a small projection. Exclude timestamps and random IDs. Use the supplied random() only.",
	bugfix: "Return <spec>one compact JavaScript module</spec>. Export only cases (literal rows with quoted placeholders) and actual. No generator, randomness, timestamps, comments or fences. Mirror the public smoke import using ../../ from the spec.",
	repair: "Return one exact replacement as <old>unique source substring</old><new>replacement</new>. Preserve indentation and line breaks. No diff markers. Include <evidence>brief change and predicted behavior</evidence>.",
};

export class MessagesWorker {
	private readonly endpoint: URL;
	private readonly key: string;
	readonly usage = { requests: 0, input: 0, cachedInput: 0, cacheWrite: 0, output: 0, http: [] as number[] };
	private notes = "";

	constructor(url: string, readonly model: string, private readonly arm: "baseline" | "handwritten" | "bugfix") {
		this.endpoint = new URL(url.replace(/\/+$/, "") + "/v1/messages");
		if (this.endpoint.protocol !== "https:" || this.endpoint.username || this.endpoint.password ||
			this.endpoint.search || this.endpoint.hash || process.stdin.isTTY) throw new Error("Use HTTPS and pipe a credential on stdin.");
		this.key = readFileSync(0, "utf8").trim();
		if (!this.key) throw new Error("Missing credential on stdin");
	}

	async round(cwd: string, file: string, task: GrubTaskState, request: string) {
		const setup = task.phase === "initializer";
		if (this.usage.requests >= 2) throw new Error("request limit");
		const source = readFileSync(join(cwd, file), "utf8");
		const smoke = readFileSync(join(cwd, "smoke.test.mjs"), "utf8");
		const format = formats[setup ? this.arm : "repair"];
		const prompt = [request.replaceAll(cwd, "."), "Source " + file, source, "Public smoke", smoke,
			this.notes && "Frozen initial work:\n" + this.notes,
			"Transport override: no tools. The host applies your response, records progress and runs checks after you reply. No shell commands or unrelated files. Be concise.",
			format, "End with the required loop-state. Use continue for setup and complete for a finished repair subject to host checks.",
		].filter(Boolean).join("\n\n");
		if (Buffer.byteLength(prompt) > 32000) throw new Error("input limit");
		this.usage.requests++;
		const response = await fetch(this.endpoint, {
			method: "POST", redirect: "error", signal: AbortSignal.timeout(90_000),
			headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": this.key },
			body: JSON.stringify({ model: this.model, max_tokens: 2048, temperature: 0, thinking: { type: "disabled" },
				messages: [{ role: "user", content: prompt }] }),
		});
		this.usage.http.push(response.status);
		if (!response.ok) throw new Error("provider rejected request");
		const data = await response.json() as {
			stop_reason?: string;
			content: { type: string; text?: string }[];
			usage: { input_tokens: number; output_tokens: number; cache_read_input_tokens?: number; cache_creation_input_tokens?: number };
		};
		this.usage.input += data.usage.input_tokens;
		this.usage.cachedInput += data.usage.cache_read_input_tokens ?? 0;
		this.usage.cacheWrite += data.usage.cache_creation_input_tokens ?? 0;
		this.usage.output += data.usage.output_tokens;
		if (data.stop_reason === "max_tokens") throw new Error("output limit");
		const answer = data.content.filter(b => b.type === "text").map(b => b.text).join("\n");
		const field = (name: string) => {
			const value = answer.split("<" + name + ">")[1]?.split("</" + name + ">")[0];
			if (!value || !answer.includes("</" + name + ">")) throw new Error("invalid response format");
			return value.replace(/^\r?\n|\r?\n$/g, "");
		};
		if (setup) {
			this.notes = field(task.contract ? "spec" : "items");
			if (task.contract) writeFileSync(join(task.harnessDirectory, "spec.mjs"), this.notes, { flag: "wx" });
			else writeFeatureList(task.featureListPath, {
				version: 1, goal: task.goal, features: this.notes.split(/\r?\n/).filter(line => line.trim()).map((description, i) =>
					({ id: "check-" + i, description, steps: [description], category: "functional", passes: false })),
			});
		} else {
			const old = field("old");
			if (source.split(old).length !== 2) throw new Error("ambiguous patch");
			writeFileSync(join(cwd, file), source.replace(old, () => field("new")));
			const list = task.featureListBaseline!;
			writeFeatureList(task.featureListPath, { ...list, features: list.features.map(item => ({
				...item, passes: true, evidence: field("evidence"),
			})) });
		}
		appendFileSync(task.progressLogPath, "\n" + (setup ? "Prepared verification." : field("evidence")) + "\n");
		return answer;
	}
}
