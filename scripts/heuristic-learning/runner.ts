/**
 * [WHO]: Runs bounded child processes and verifies frozen candidates
 * [FROM]: Node process, crypto and file APIs, feed cases, guards and redaction
 * [TO]: Scoring, generation, comparison and the experiment entry point
 * [HERE]: scripts/heuristic-learning/runner.ts
 */

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { isValueArray } from "./values.js";
import { containsSecret } from "./redaction.js";
import { publicCases, type Snapshot } from "./feed-cases.js";

export { containsSecret, redactText } from "./redaction.js";

const childFile = join(import.meta.dirname, "quickjs-child.ts");
export const runs = resolve(import.meta.dirname, "../../.catui-build/heuristic-learning");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export const versions = {
	schema: "feed-v1",
	runner: "quickjs-v1",
	childDigest: digest(readFileSync(childFile, "utf8").replaceAll("\r\n", "\n")),
	publicDigest: digest(JSON.stringify(publicCases)),
};

export class Stop extends Error {}

function manifest(source: string) {
	return JSON.stringify({ ...versions, sourceDigest: digest(source) });
}

export function frozenId(id: string, source: string) {
	return `${id}-${digest(manifest(source))}`;
}

export function saveSource(directory: string, name: "draft" | "candidate", source: string) {
	if (containsSecret(source)) throw new Stop("secret_detected");
	const path = join(directory, `${name}.js`);
	writeFileSync(path, source, { flag: "wx" });
	chmodSync(path, 0o444);
	if (name === "candidate") {
		const metadata = join(directory, "manifest.json");
		writeFileSync(metadata, manifest(source), { flag: "wx" });
		chmodSync(metadata, 0o444);
	}
}

export function verify(id: string, source: string, metadata: string) {
	if (metadata !== manifest(source) || !id.endsWith(`-${digest(metadata)}`)) throw new Stop("version_mismatch");
	if (containsSecret(source)) throw new Stop("secret_detected");
}

export function loadCandidate(id: string) {
	if (!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}-[a-f0-9]{64}$/u.test(id)) throw new Stop("invalid_run");
	const directory = join(runs, id);
	const source = readFileSync(join(directory, "candidate.js"), "utf8");
	verify(id, source, readFileSync(join(directory, "manifest.json"), "utf8"));
	return source;
}

export function runBatch(source: string, inputs: readonly Snapshot[], signal: AbortSignal): Promise<string[]> {
	if (signal.aborted) throw new Stop("cancelled");
	return new Promise((resolveBatch, reject) => {
		const child = spawn(process.execPath, ["--import", import.meta.resolve("tsx"), childFile], {
			env: {},
			windowsHide: true,
			stdio: ["pipe", "pipe", "ignore"],
		});
		let output = "";
		let failure: string | undefined;
		function terminate(reason: string) {
			failure ??= reason;
			child.kill("SIGKILL");
		}
		const cancel = () => terminate("cancelled");
		signal.addEventListener("abort", cancel, { once: true });
		const timer = setTimeout(() => terminate("batch_timeout"), 5000);
		child.on("error", () => {
			failure ??= "child_error";
		});
		child.stdin.on("error", () => terminate("child_input"));
		child.stdout.on("error", () => terminate("child_output"));
		child.stdout.setEncoding("utf8");
		child.stdout.on("data", (part: string) => {
			if (failure) return;
			output += part;
			if (Buffer.byteLength(output) > inputs.length * 2048 + 2) terminate("child_output");
		});
		child.on("close", (code) => {
			clearTimeout(timer);
			signal.removeEventListener("abort", cancel);
			if (failure || code !== 0) {
				reject(new Stop(failure ?? "child_exit"));
				return;
			}
			try {
				const results = JSON.parse(output);
				if (
					isValueArray(results) &&
					results.length === inputs.length &&
					results.every((value): value is string => typeof value === "string" && Buffer.byteLength(value) <= 1024)
				) {
					resolveBatch(results);
					return;
				}
			} catch {
				reject(new Stop("child_output"));
				return;
			}
			reject(new Stop("child_output"));
		});
		child.stdin.end(JSON.stringify({ source, inputs }));
	});
}
