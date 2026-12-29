/**
 * [WHO]: Load original or hash-pinned event-driven NanoMem, or current source with the same dependencies
 * [FROM]: Node child processes, filesystem and the local Git object database
 * [TO]: Historical replay, SDK probes and paired repair benchmarks
 * [HERE]: scripts/benchmarks/memory/load-memory.ts - caller owns its disposable directory
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";

export const baselineRevision = "372ea9997133c3ed554d0d3690a934165e8abef7";
export const eventPatchDigest = "85729f5886ec51add1a4e4b4899cf4a91bc9664399f2192089d217f72b6c181b";

export async function loadMemory(dir: string, variant: "A" | "B"): Promise<ExtensionFactory> {
	if (variant === "A") {
		const archive = join(dir, "baseline.tar");
		execFileSync("git", ["archive", "-o", archive, baselineRevision, "packages/mem-core/src", "packages/mem-core/package.json"]);
		execFileSync("tar", ["xf", archive, "-C", dir]);
		const patch = process.env.CATUI_MEMORY_BASELINE_PATCH;
		if (patch) {
			const input = readFileSync(patch);
			if (createHash("sha256").update(input).digest("hex") !== eventPatchDigest) throw new Error("Unexpected event baseline");
			execFileSync("git", ["apply", "--include=packages/mem-core/src/*", "-"], {cwd: dir, input});
			readFileSync(join(dir, "packages/mem-core/src/event-recall.ts"));
		}
		symlinkSync(resolve("node_modules"), join(dir, "node_modules"), "junction");
	}
	const root = variant === "A" ? dir : process.cwd();
	return (await import(pathToFileURL(join(root, "packages/mem-core/src/extension.ts")).href)).default;
}
