/**
 * [WHO]: Offline calibration and bounded paired trials sharing identical model requests
 * [FROM]: Pinned public tasks, automatic conditions, isolated grader and opt-in Messages transport
 * [TO]: Local experiment operators and the sanitized comparison report
 * [HERE]: scripts/benchmarks/conditions/run.ts - explicit live flag, no provider retries or saved model text
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkRevision, revision } from "../polyglot/fixtures.js";
import { model, request, type Usage } from "../polyglot/messages.js";
import { tasks, trial, type Attempt, type Stage } from "./trial.js";

async function calibrate(root: string) {
	for (const item of tasks(root)) {
		assert(item.grade(item.reference).correct && !item.grade(item.damaged).correct);
		for (const enabled of [false, true]) {
			for (const moduleTest of item.code ? [false, true] : [false]) {
				const attempts = await trial(root, item, enabled, async (stage, prompt) => {
					if (stage === "choose") assert.equal(prompt.includes("Relevant test file:"), enabled);
					const choice = (item.code === "bowling") === moduleTest ? "1" : "2";
					const text = stage === "write" ? item.damaged : stage === "repair" ? item.reference : choice;
					return { text, truncated: false };
				});
				const [initial, repair] = attempts;
				const rejected = item.code ? moduleTest : enabled;
				assert.equal(initial.recognized, enabled);
				assert.equal(initial.falseRelease, !rejected);
				assert.equal(!!repair?.delivered, rejected);
			}
		}
		console.log(item.id, "calibrated");
	}
}

type Arm = "baseline" | "automatic";
type Call = Usage & { stage: Stage; arms: Arm[]; limit: number; tokens?: number; truncated?: boolean };
type Pair = { id: string; category: "ordinary" | "coding"; calls: Call[]; baseline?: Attempt[]; automatic?: Attempt[] };

async function live(root: string, output: string) {
	if (process.stdin.isTTY) throw new Error("Pipe a credential on stdin.");
	const key = readFileSync(0, "utf8").trim();
	if (!key) throw new Error("Missing credential");
	const pairs: Pair[] = [];
	const report = { model, revision, temperature: 0, thinking: "disabled", pairs };
	const save = (flag = "w") => writeFileSync(output, JSON.stringify(report, null, 2) + "\n", { mode: 0o600, flag });
	save("wx");
	let spent = 0, repairs = 0, calls = 0;
	for (const [i, item] of tasks(root).entries()) {
		const pair: Pair = { id: item.id, category: item.code ? "coding" : "ordinary", calls: [] };
		pairs.push(pair);
		const cache = new Map<string, { call: Call; text: string; truncated: boolean }>();
		const arms: Arm[] = i % 2 ? ["automatic", "baseline"] : ["baseline", "automatic"];
		for (const arm of arms) {
			pair[arm] = await trial(root, item, arm === "automatic", async (stage, prompt, limit) => {
				const id = JSON.stringify([stage, limit, prompt]);
				const previous = cache.get(id);
				if (previous) {
					previous.call.arms.push(arm);
					save();
					return previous;
				}
				if (stage === "repair" && (repairs >= 4 || spent >= 10_000)) return;
				if (spent >= 13_000 || calls >= 19 || Buffer.byteLength(prompt) > 14_000) throw new Error("Budget reached");
				if (stage === "repair") repairs++;
				calls++;
				const call: Call = { stage, arms: [arm], limit };
				pair.calls.push(call);
				save();
				const answer = await request(key, prompt, limit, call, save);
				call.tokens = answer.tokens;
				call.truncated = answer.truncated;
				spent += answer.tokens;
				save();
				cache.set(id, { call, ...answer });
				return answer;
			});
			save();
		}
		console.log(item.id, calls, "calls,", spent, "tokens cumulative");
	}
}

const { values } = parseArgs({ options: {
	root: { type: "string" }, live: { type: "boolean" }, output: { type: "string" },
} });
if (!values.root || !!values.live !== !!values.output) throw new Error("Use --root CHECKOUT [--live --output NEW_FILE]");
checkRevision(values.root);
if (values.live && values.output) {
	await live(values.root, values.output).catch(error => {
		const message = error instanceof Error && /^(HTTP \d{3}|Budget reached)$/.test(error.message) ? error.message : "Trial interrupted";
		console.error(message, "No automatic retry. Inspect the sanitized result file.");
		process.exitCode = 1;
	});
} else await calibrate(values.root);
