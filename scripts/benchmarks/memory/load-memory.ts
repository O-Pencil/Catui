/**
 * [WHO]: Load the frozen NanoMem baseline or current source using the same installed dependencies
 * [FROM]: Node child processes, filesystem and the local Git object database
 * [TO]: history.ts and memory-ab.ts
 * [HERE]: scripts/benchmarks/memory/load-memory.ts - caller owns its disposable directory
 */
import { execFileSync } from "node:child_process";
import { symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionFactory } from "../../../core/extensions-host/types.js";

export const baselineRevision = "372ea9997133c3ed554d0d3690a934165e8abef7";

export async function loadMemory(dir: string, variant: "A" | "B"): Promise<ExtensionFactory> {
	if (variant === "A") {
		const archive = join(dir, "baseline.tar");
		execFileSync("git", ["archive", "-o", archive, baselineRevision, "packages/mem-core/src", "packages/mem-core/package.json"]);
		execFileSync("tar", ["xf", archive, "-C", dir]);
		symlinkSync(resolve("node_modules"), join(dir, "node_modules"), "junction");
	}
	const root = variant === "A" ? dir : process.cwd();
	return (await import(pathToFileURL(join(root, "packages/mem-core/src/extension.ts")).href)).default;
}
