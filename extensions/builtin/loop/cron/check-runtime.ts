/**
 * [WHO]: Feed guards, frozen version identifiers and bounded QuickJS batches
 * [FROM]: Node crypto, filesystem and child process APIs, quickjs-child.mjs
 * [TO]: Loop approval and offline scoring
 * [HERE]: extensions/builtin/loop/cron/check-runtime.ts
 */

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const childFile = fileURLToPath(new URL("./quickjs-child.mjs", import.meta.url));
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const schema = "feed-v1";
export const runner = "quickjs-v2";
export const childDigest = (text = readFileSync(childFile, "utf8")) => digest(text.replaceAll("\r\n", "\n"));
export const validRunId = (id: string) => /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}-[a-f0-9]{64}$/u.test(id);
export class Stop extends Error {}

function isDynamicRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === "object" && !Array.isArray(value);
}

export type Item = Readonly<{ source: string; id: string; rev: number }>;
export type Snapshot = Readonly<{ seen: readonly Item[]; items: readonly Item[] }>;

function validItem(value: unknown): value is Item {
	return (
		isDynamicRecord(value) &&
		Object.keys(value).length === 3 &&
		typeof value.source === "string" &&
		value.source.length > 0 &&
		typeof value.id === "string" &&
		value.id.length > 0 &&
		typeof value.rev === "number" &&
		Number.isSafeInteger(value.rev) &&
		value.rev >= 0
	);
}

export function validSnapshot(value: unknown): value is Snapshot {
	return (
		isDynamicRecord(value) &&
		Object.keys(value).length === 2 &&
		Array.isArray(value.seen) &&
		value.seen.every(validItem) &&
		Array.isArray(value.items) &&
		value.items.every(validItem)
	);
}

export function acceptInput(value: unknown) {
	return validSnapshot(value) ? { input: value } : ({ kind: "invalid_input", wakeAgent: true } as const);
}

const errors = new Set(["timeout", "invalid_source", "invalid_output", "runtime_error", "output_limit"]);

export function decode(output: string) {
	if (errors.has(output)) return output;
	if (output === '{"wakeAgent":true}') return true;
	if (output === '{"wakeAgent":false}') return false;
	return "invalid_output";
}

function parseResults(output: string, count: number): string[] {
	const results: unknown = JSON.parse(output);
	if (Array.isArray(results) && results.length === count &&
		results.every((value) => typeof value === "string" && Buffer.byteLength(value) <= 1024)) return results;
	throw new Stop("child_output");
}

// One active batch per pipe. The process owns the WASM module, never a shared
// QuickJS runtime. On protocol failure or abort discard the entire pipe.
function launch(version?: string) {
	const child = spawn(process.execPath, [childFile], {
		env: {}, windowsHide: true, stdio: ["pipe", "pipe", "ignore"],
	});
	let closed = false;
	let rejectActive: ((error: Stop) => void) | undefined;
	const exited = new Promise<void>((resolve) => child.once("close", () => {
		closed = true;
		rejectActive?.(new Stop("child_exit"));
		resolve();
	}));
	function close(reason = "cancelled") {
		if (closed) return exited;
		closed = true;
		child.kill("SIGKILL");
		rejectActive?.(new Stop(reason));
		return exited;
	}
	child.on("error", () => close("child_error"));
	child.stdin.on("error", () => close("child_input"));
	child.stdout.on("error", () => close("child_output"));
	child.stdout.setEncoding("utf8");

	async function run(source: string, inputs: readonly Snapshot[], signal: AbortSignal) {
		let output = "";
		const cancel = () => close();
		const timer = setTimeout(() => close("batch_timeout"), 5000);
		signal.addEventListener("abort", cancel, { once: true });
		try {
			return await new Promise<string[]>((resolveBatch, reject) => {
				rejectActive = reject;
				child.stdout.on("data", (part: string) => {
					output += part;
					if (Buffer.byteLength(output) > inputs.length * 2048 + 3) return close("child_output");
					if (!output.endsWith("\n")) return;
					try {
						resolveBatch(parseResults(output, inputs.length));
					} catch {
						close("child_output");
					}
				});
				child.stdin.write(JSON.stringify({ source, inputs }) + "\n");
			});
		} finally {
			rejectActive = undefined;
			child.stdout.removeAllListeners("data");
			clearTimeout(timer);
			signal.removeEventListener("abort", cancel);
		}
	}
	return { run, close, version, get closed() { return closed; } };
}

export function createCheckRunner() {
	let worker: ReturnType<typeof launch> | undefined;
	let tail = Promise.resolve();
	function run(source: string, inputs: readonly Snapshot[], signal: AbortSignal, version?: string) {
		const result = tail.then(() => {
			if (signal.aborted) throw new Stop("cancelled");
			if (worker && worker.version !== version) void worker.close();
			if (!worker || worker.closed) worker = launch(version);
			return worker.run(source, inputs, signal);
		});
		tail = result.then(() => {}, () => {});
		return result;
	}
	return { run, close: () => worker?.close() };
}

export async function runBatch(source: string, inputs: readonly Snapshot[], signal: AbortSignal) {
	const batch = createCheckRunner();
	try {
		return await batch.run(source, inputs, signal);
	} finally {
		await batch.close();
	}
}
