/**
 * [WHO]: visibleEntries() yields regular files and directories in filesystem order
 * [FROM]: Node filesystem and path utilities, ignore
 * [TO]: Package and skill discovery share traversal filters and ignore precedence
 * [HERE]: core/platform/utils/visible-entries.ts - one directory per call
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ignore from "ignore";

const IGNORE_FILE_NAMES = [".gitignore", ".ignore", ".fdignore"];

type IgnoreMatcher = ReturnType<typeof ignore>;

function toPosixPath(p: string): string {
	return p.split(sep).join("/");
}

function prefixIgnorePattern(line: string, prefix: string): string | null {
	const trimmed = line.trim();
	if (!trimmed) return null;
	if (trimmed.startsWith("#")) return null;

	let pattern = line;
	let negated = false;

	if (pattern.startsWith("!")) {
		negated = true;
		pattern = pattern.slice(1);
	} else if (pattern.startsWith("\\!")) {
		pattern = pattern.slice(1);
	}

	if (pattern.startsWith("/")) {
		pattern = pattern.slice(1);
	}

	const prefixed = prefix ? `${prefix}${pattern}` : pattern;
	return negated ? `!${prefixed}` : prefixed;
}

function addIgnoreRules(ig: IgnoreMatcher, dir: string, rootDir: string): void {
	const relativeDir = relative(rootDir, dir);
	const prefix = relativeDir ? `${toPosixPath(relativeDir)}/` : "";

	for (const filename of IGNORE_FILE_NAMES) {
		const ignorePath = join(dir, filename);
		if (!existsSync(ignorePath)) continue;
		try {
			const content = readFileSync(ignorePath, "utf-8");
			const patterns = content
				.split(/\r?\n/)
				.map((line) => prefixIgnorePattern(line, prefix))
				.filter((line): line is string => Boolean(line));
			if (patterns.length > 0) {
				ig.add(patterns);
			}
		} catch (e) { console.warn("Warning: Failed to read ignore file:", e instanceof Error ? e.message : e); }
	}
}

// Recursive callers reuse the same matcher so nested rules are scoped to the original root.
export function* visibleEntries(dir: string, root = dir, matcher = ignore()) {
	if (!existsSync(dir)) return;
	addIgnoreRules(matcher, dir, root);
	for (const entry of readdirSync(dir, { withFileTypes: true })) {
		const name = entry.name;
		if (name.startsWith(".") || name === "node_modules") continue;
		const fullPath = join(dir, name);
		let info;
		try {
			info = entry.isSymbolicLink() ? statSync(fullPath) : entry;
		} catch {
			continue;
		}
		const isDirectory = info.isDirectory();
		if (!isDirectory && !info.isFile()) continue;
		const path = toPosixPath(relative(root, fullPath));
		if (!matcher.ignores(isDirectory ? path + "/" : path)) {
			yield { name, fullPath, isDirectory };
		}
	}
}
