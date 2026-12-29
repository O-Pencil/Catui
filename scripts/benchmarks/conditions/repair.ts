/**
 * [WHO]: Runs and replays matched generic and public counterexample repairs on three prior misses
 * [FROM]: Ordinary trials, pinned fixtures, local private source files and opt-in Messages transport
 * [TO]: Experiment operators and the counterexample repair review
 * [HERE]: scripts/benchmarks/conditions/repair.ts - one shared write, no paid chooser or retries
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { checkRevision, ids, revision, type Id } from "../polyglot/fixtures.js";
import { model, request, type Usage } from "../polyglot/messages.js";
import { tasks, trial, type Attempt } from "./trial.js";

const arms = ["generic", "counterexample"] as const;
type Arm = typeof arms[number];
type Stage = Arm | "write";
type Answer = { text: string; truncated: boolean };
type Call = Usage & {
	id: Id; stage: Stage; promptHash: string; limit: number; sourceHash?: string; truncated?: boolean; tokens?: number;
};
type Pair = { id: Id; controlHash?: string; first: Attempt; generic: Attempt; counterexample: Attempt };
const digest = (text: string) => createHash("sha256").update(text).digest("hex");
const metadata = { model, revision, temperature: 0, thinking: "disabled" };
type Report = typeof metadata & { controls?: boolean; calls: Call[]; pairs: Pair[] };

function summary({ calls, pairs }: Report) {
	const cost = (stage?: Stage) => calls.reduce((sum, c) => sum + (!stage || c.stage === stage ? c.tokens! : 0), 0);
	const write = cost("write");
	console.log("Shared first tokens", write, "unique tokens", cost(), "requests", calls.length);
	for (const arm of arms) {
		const finals = pairs.map(pair => pair[arm]);
		const accepted = finals.filter(a => a.accepted).length;
		const wrong = finals.filter(a => a.falseRelease).length;
		console.log(arm, {
			assigned: finals.length, correct: finals.filter(a => a.correct).length, delivered: finals.filter(a => a.delivered).length,
			passed: finals.reduce((n, a) => n + a.passed, 0), accepted, wrong, wrongAmongAccepted: accepted ? wrong / accepted : null,
			repairTokens: cost(arm), standaloneTokens: write + cost(arm),
		});
	}
}

async function compare(root: string, controls: boolean, output?: string, replay?: string) {
	const folder = output ?? replay;
	const log = join(folder ?? ".", "runs.json");
	const report: Report = { ...metadata, calls: [], pairs: [] };
	if (controls) report.controls = true;
	const previous: Report | undefined = replay ? JSON.parse(readFileSync(log, "utf8")) : undefined;
	const save = () => {
		if (output) writeFileSync(log, JSON.stringify(report, null, 2) + "\n", { mode: 0o600 });
	};
	let key = "";
	if (output) {
		assert(!process.stdin.isTTY, "Supply the credential on stdin");
		key = readFileSync(0, "utf8").trim();
		assert(key, "Missing credential");
		mkdirSync(output, { mode: 0o700 });
	}
	let spent = 0;
	const coding = tasks(root).filter(item => item.code);
	assert.deepEqual(coding.map(item => item.code), ids);
	const selected = controls ? coding.filter(item => item.code !== "bowling") : coding;
	for (const [index, item] of selected.entries()) {
		const id = item.code!;
		async function answer(stage: Stage, prompt: string, limit: number): Promise<Answer> {
			if (controls && stage === "write") return { text: item.damaged.trim(), truncated: false };
			if (!folder) return { text: stage === "write" ? item.damaged : item.reference, truncated: false };
			const path = join(folder, id + "." + stage + ".txt");
			const identity = { id, stage, promptHash: digest(prompt), limit };
			if (previous) {
				const call = previous.calls[report.calls.length];
				assert.deepEqual({ id: call.id, stage: call.stage, promptHash: call.promptHash, limit: call.limit }, identity);
				const text = readFileSync(path, "utf8");
				assert.equal(digest(text), call.sourceHash);
				assert.equal(call.status, 200);
				assert.equal(call.tokens, call.input! + call.read! + call.write! + call.output!);
				assert.equal(typeof call.truncated, "boolean");
				spent += call.tokens!;
				report.calls.push(call);
				return { text, truncated: call.truncated! };
			}
			if (report.calls.length >= (controls ? 4 : 9) || spent >= (controls ? 7000 : 17_000) || limit > 1800 || Buffer.byteLength(prompt) > 16_000) {
				throw new Error("Budget reached");
			}
			const call: Call = identity;
			report.calls.push(call);
			save();
			const result = await request(key, prompt, limit, call, save);
			const text = result.text.trim();
			writeFileSync(path, text, { flag: "wx", mode: 0o600 });
			Object.assign(call, { sourceHash: digest(text), truncated: result.truncated, tokens: result.tokens });
			spent += result.tokens;
			save();
			return { text, truncated: result.truncated };
		}

		let first: Answer | undefined;
		let writePrompt: string | undefined;
		const prompts: Partial<Record<Arm, string>> = {};
		async function run(arm: Arm, correction?: Answer) {
			return trial(root, item, true, async (stage, prompt, limit) => {
				if (stage === "choose") return { text: id === "bowling" ? "1" : "2", truncated: false };
				assert.equal(limit, 1800);
				if (stage === "write") {
					writePrompt ??= prompt;
					assert.equal(digest(prompt), digest(writePrompt));
					first ??= Object.freeze(await answer("write", prompt, limit));
					return first;
				}
				prompts[arm] ??= prompt;
				assert.equal(digest(prompt), digest(prompts[arm]));
				return correction;
			}, arm);
		}

		// Collect both prompts without paying for a retry until the pair is reproducible.
		const [initial] = await run("generic");
		assert.deepEqual(await run("counterexample"), [initial]);
		const pair: Pair = { id, first: initial, generic: initial, counterexample: initial };
		if (controls) pair.controlHash = digest(item.damaged.trim());
		report.pairs.push(pair);
		save();
		if (prompts.generic || prompts.counterexample) {
			const { generic, counterexample } = prompts;
			assert(generic && counterexample && counterexample.startsWith(generic));
			const suffix = counterexample.slice(generic.length);
			assert(/^\nPublic counterexample: \{[^\r\n]+\}$/.test(suffix));
			assert.equal(initial.selection, "module");
			assert(!initial.accepted);
			if (output) writeFileSync(join(output, id + ".example.txt"), suffix.trim(), { flag: "wx", mode: 0o600 });
			if (replay) assert.equal(digest(readFileSync(join(replay, id + ".example.txt"), "utf8")), digest(suffix.trim()));
			for (const arm of index % 2 ? [...arms].reverse() : arms) {
				const correction = await answer(arm, prompts[arm]!, 1800);
				const [before, after] = await run(arm, correction);
				assert.deepEqual(before, initial);
				assert(after);
				pair[arm] = after;
				save();
			}
		}
		if (!folder) assert(!initial.correct && pair.generic.delivered && pair.counterexample.delivered);
		console.log(id, initial.passed, pair.generic.passed, pair.counterexample.passed, "of", initial.total, spent, "tokens cumulative");
	}
	if (previous) assert.deepEqual(report, previous);
	if (folder) summary(report);
}

const { values } = parseArgs({ options: {
	controls: { type: "boolean" }, root: { type: "string" }, live: { type: "boolean" }, output: { type: "string" }, replay: { type: "string" },
} });
if (!values.root || !!values.live !== !!values.output || (values.live && values.replay)) {
	throw new Error("Use --root CHECKOUT [--controls] [--live --output NEW_DIR | --replay PRIVATE_DIR]");
}
checkRevision(values.root);
await compare(values.root, !!values.controls, values.output, values.replay).catch(error => {
	if (!values.live) throw error;
	const reason = error instanceof Error && /^(HTTP \d{3}|Budget reached)$/.test(error.message) ? error.message : "Trial interrupted";
	console.error(reason, "No automatic retry. Check the private ledger.");
	process.exitCode = 1;
});
