#!/usr/bin/env node
/**
 * [WHO]: CLI entry point, version/help and recovery fast paths, source evolution dispatch and adopted-version launch
 * [FROM]: Depends on main.ts, cli/help.ts, session-file.ts and lazy source evolution CLI
 * [TO]: Consumed by the catui npm binary
 * [HERE]: Entry point; orchestrates argument parsing and mode selection
 */
process.title = "catui";

import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { installOutputDisconnectHandlers } from "./cli/output-disconnect.js";

installOutputDisconnectHandlers();

const args = process.argv.slice(2);

if (args[0] === "--recover-session") {
	try {
		if (args.length !== 3) throw new Error("Usage: catui --recover-session <source> <new.jsonl>");
		const { recoverSessionCopy } = await import("./core/session/session-file.js");
		const result = recoverSessionCopy(args[1], args[2]);
		if (result.damage) console.error(result.damage);
		console.log(`Copied ${result.count} entries to ${args[2]}. Use --session with the new file to resume.`);
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	}
	await Promise.all([process.stdout, process.stderr].map(stream => new Promise<void>(done => stream.write("", () => done()))));
	process.exit(process.exitCode ?? 0);
}

if (args[0] === "evolve") {
	try {
		const { sourceEvolutionCli } = await import("./extensions/optional/evolution/source/cli.js");
		await sourceEvolutionCli(args.slice(1));
	} catch (error) {
		console.error(error instanceof Error ? error.message : String(error));
		process.exitCode = 1;
	}
	process.exit(process.exitCode ?? 0);
}

const { launchAdoptedVersion } = await import("./extensions/optional/evolution/source/cli.js");
if (await launchAdoptedVersion(args)) process.exit(process.exitCode ?? 0);

// Fast path: --version, --help don't need full application loading
if (args.includes("--version") || args.includes("-v")) {
	const __filename = fileURLToPath(import.meta.url);
	const __dirname = dirname(__filename);
	// In dev, package.json is in project root; in bundle, it's two levels up from dist/cli.js
	const pkgPath = __dirname.endsWith("dist") ? join(__dirname, "..", "package.json") : join(__dirname, "package.json");
	const pkg = JSON.parse(await readFile(pkgPath, "utf-8"));
	console.log(pkg.version);
	process.exit(0);
}

if (args.includes("--help") || args.includes("-h")) {
	const { printHelp } = await import("./cli/help.js");
	printHelp();
	await new Promise<void>((done) => process.stdout.write("", () => done()));
	process.exit(0);
}

// Dynamic import: ESM static imports are hoisted to the top of the module, so
// `import { main } from "./main.js"` would pull main.js's entire dependency
// graph (≈2.4k modules, including TUI, AI SDKs, highlight.js) before the
// fast-path short-circuits above could run. With dynamic import, --version /
// --help finish in <200 ms instead of paying the full 9-15 s boot cost.
const { main } = await import("./main.js");
try {
	await main(args);
} catch (error) {
	console.error(error instanceof Error ? error.message : String(error));
	process.exit(1);
}
