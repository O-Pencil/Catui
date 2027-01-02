/**
 * [WHO]: Seals and verifies frozen candidates
 * [FROM]: Loop check runtime, Node file APIs, feed cases and redaction
 * [TO]: Scoring, generation, comparison and the experiment entry point
 * [HERE]: scripts/heuristic-learning/runner.ts
 */

import { childDigest, digest, runner, schema, Stop, validRunId } from "../../extensions/builtin/loop/cron/check-runtime.js";
export { digest, runBatch, Stop } from "../../extensions/builtin/loop/cron/check-runtime.js";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { containsSecret } from "./redaction.js";
import { publicCases } from "./feed-cases.js";

export { containsSecret, redactText } from "./redaction.js";

export const runs = resolve(import.meta.dirname, "../../.catui-build/heuristic-learning");
export const versions = {
	schema,
	runner,
	childDigest: childDigest(),
	publicDigest: digest(JSON.stringify(publicCases)),
};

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
	if (!validRunId(id)) throw new Stop("invalid_run");
	const directory = join(runs, id);
	const source = readFileSync(join(directory, "candidate.js"), "utf8");
	verify(id, source, readFileSync(join(directory, "manifest.json"), "utf8"));
	return source;
}
