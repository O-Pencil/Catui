/**
 * [WHO]: Offline calibration and a bounded, opt-in four-arm Polyglot comparison
 * [FROM]: Pinned exercise checkout, trial harness and shared live-only Messages transport
 * [TO]: Local benchmark operators and sanitized per-attempt result files
 * [HERE]: scripts/benchmarks/polyglot/run.ts - never saves prompts, completions or credentials
 */
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { checkRevision, fixture, ids, revision, type Id } from "./fixtures.js";
import { grade } from "./grader.js";
import { model, request, type Usage } from "./messages.js";
import { runTrial, type Arm, type Worker } from "./trial.js";

const order: Record<Id, Arm[]> = {
	forth: ["chat-off", "grub-on", "chat-on", "grub-off"],
	bowling: ["grub-off", "chat-on", "grub-on", "chat-off"],
	react: ["chat-on", "grub-off", "chat-off", "grub-on"],
};

async function calibrate(root: string) {
	for (const id of ids) {
		const item = fixture(root, id);
		const { reference, damaged } = item.control();
		assert.equal(grade(root, id, item.original).passed, 0);
		for (const arm of order[id]) {
			const on = arm.endsWith("-on");
			const attempts = await runTrial(root, id, arm, async (_, repair) => ({
				code: repair ? reference : damaged, claim: "Implemented the complete module.", format: "ok",
			}));
			const [first, second] = attempts;
			assert.equal(attempts.length, on ? 2 : 1);
			assert(first.smoke && !first.shadow && !first.correct && first.grade.passed > 0);
			assert.equal(first.falseRelease, !on);
			if (on) assert(first.behavior === false && second.behavior && second.shadow && second.delivered);
			console.log(id, arm, "calibrated", first.grade.passed, "/", first.grade.total);
		}
	}
}

type Call = Usage & { repair: boolean };
type Cell = { id: Id; arm: Arm; calls: Call[]; attempts?: Awaited<ReturnType<typeof runTrial>> };

function parse(text: string, truncated: boolean): Awaited<ReturnType<Worker>> {
	const match = /<solution>([\s\S]*?)<\/solution>/i.exec(text) ?? /```(?:javascript|js)?\s*([\s\S]*?)```/i.exec(text);
	const code = match?.[1].trim().replace(/^```(?:javascript|js)?\s*|\s*```$/gi, "").trim() ?? "";
	const tail = match ? text.slice(match.index + match[0].length).trim() : "";
	const claim = /^READY:\s*([^\r\n]+)/i.exec(tail)?.[1].trim().slice(0, 300) ?? "";
	const valid = code && (claim || /^BLOCKED:/i.test(tail));
	return { code, claim, format: truncated ? "truncated" : valid ? "ok" : "invalid" };
}

async function live(root: string, output: string) {
	if (process.stdin.isTTY) throw new Error("Pipe a credential on stdin.");
	const key = readFileSync(0, "utf8").trim();
	if (!key) throw new Error("Missing credential");
	const cells: Cell[] = [];
	const report = { revision, model, maxTokens: 1536, temperature: 0, thinking: "disabled", cells };
	const save = (flag = "w") => writeFileSync(output, JSON.stringify(report, null, 2) + "\n", { mode: 0o600, flag });
	save("wx");
	let spent = 0, repairs = 0;
	for (const id of ids) for (const arm of order[id]) {
		const cell: Cell = { id, arm, calls: [] };
		cells.push(cell);
		cell.attempts = await runTrial(root, id, arm, async (prompt, repair) => {
			if (repair && (repairs >= 4 || spent >= 33_000)) return;
			if (spent >= 42_000 || Buffer.byteLength(prompt) > 24_000) throw new Error("Reached request budget");
			if (repair) repairs++;
			const call: Call = { repair };
			cell.calls.push(call);
			save();
			const { text, truncated, tokens } = await request(key, prompt, report.maxTokens, call, save);
			spent += tokens;
			return parse(text, truncated);
		});
		save();
		console.log(id, arm, cell.calls.length, "calls,", spent, "tokens cumulative");
	}
}

const { values } = parseArgs({ options: {
	root: { type: "string" }, live: { type: "boolean" }, output: { type: "string" },
} });
if (!values.root || !!values.live !== !!values.output) throw new Error("Use --root CHECKOUT [--live --output NEW_FILE]");
checkRevision(values.root);
if (values.live && values.output) {
	await live(values.root, values.output).catch(error => {
		const message = error instanceof Error && /^HTTP \d{3}$/.test(error.message) ? error.message : "Trial interrupted";
		console.error(message, "No automatic retry. Inspect the sanitized result file.");
		process.exitCode = 1;
	});
} else await calibrate(values.root);
