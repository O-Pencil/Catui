/**
 * [WHO]: isolatedChecks for read-only Node checks without network or inherited credentials
 * [FROM]: macOS sandbox-exec, local Node and tsx dependencies, Catui Bash tool
 * [TO]: Historical Grub and Polyglot verification trials and independent graders
 * [HERE]: scripts/benchmarks/grub-isolation.ts - caller owns the disposable project
 */
import { mkdirSync, realpathSync, symlinkSync } from "node:fs";
import { dirname, join } from "node:path";
import { createBashTool } from "../../core/tools/bash.js";

const sandbox = "/usr/bin/sandbox-exec";
const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'";

// Rechecks run outside the worker's process. Confine both those checks and
// the hidden grader, even for an apparently harmless change to a source file.
export function isolatedChecks(cwd: string) {
	if (process.platform !== "darwin") throw new Error("This experiment requires macOS sandbox-exec.");
	const packages = ["tsx", "esbuild", "get-tsconfig", "resolve-pkg-maps", `@esbuild/darwin-${process.arch}`]
		.map(name => realpathSync(join("node_modules", name)));
	mkdirSync(join(cwd, "node_modules"));
	symlinkSync(packages[0], join(cwd, "node_modules/tsx"));
	const read = ["/System", "/usr", "/Library/Apple", "/private/var/db/timezone", cwd, ...packages]
		.map(path => `(subpath ${JSON.stringify(path)})`).join(" ");
	const node = `(literal ${JSON.stringify(process.execPath)})`;
	const profile = `(version 1)(deny default)
		(allow signal (target self) (target same-sandbox))
		(allow process-fork sysctl-read file-read-metadata)
		(allow process-exec ${node} (subpath ${JSON.stringify(packages.at(-1))}))
		(allow file-read* (literal "/") (literal "/dev/null") (literal "/dev/urandom") ${node} ${read})
		(allow file-write* (literal "/dev/null"))`;
	const prefix = [sandbox, "-p", profile, process.execPath];
	const bash = createBashTool(cwd, { spawnHook: ({ command }) => ({
		cwd, command: [...prefix, ...command.split(" ").slice(1)].map(quote).join(" "),
		env: { HOME: cwd, TMPDIR: cwd, TSX_DISABLE_CACHE: "1", PATH: dirname(process.execPath) + ":/usr/bin:/bin" },
	}) });
	return { bash, prefix };
}
