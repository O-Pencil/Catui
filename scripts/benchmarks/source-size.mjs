/**
 * [WHO]: Reports maintained TS/JS physical and code lines for a Git revision
 * [FROM]: Git tree and blob plumbing, TypeScript syntax tokens
 * [TO]: Reproducible P0/P1 comparisons from the repository root
 * [HERE]: scripts/benchmarks/source-size.mjs
 */
import { execFileSync } from "node:child_process";
import ts from "typescript";

function category(file) {
	if (/(^|\/)tests?\/|\.test\.|^packages\/mem-core\/test-dream\.ts$/.test(file)) return "tests";
	if (file.startsWith("extensions/builtin/catpaw/scripts/") || file.includes("/vendor/")) return "vendor";
	if (file.endsWith(".generated.ts")) return "generated";
	if (file.startsWith("packages/soul-core/")) return "suspended";
	if (/^scripts\/|^core\/lib\/ai\/scripts\/|\.config\.ts$|^packages\/mem-core\/check-line\.cjs$/.test(file)) return "tooling";
	return "production";
}

function codeLines(file, text) {
	const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest);
	if (source.parseDiagnostics.length) throw new Error("Cannot parse " + file);
	const starts = source.getLineStarts();
	const marked = new Set();
	function visit(node) {
		if (ts.isJSDoc(node) || node.kind === ts.SyntaxKind.EndOfFileToken) return;
		if (!ts.isToken(node)) return node.getChildren(source).forEach(visit);
		const start = node.getStart(source);
		for (let i = source.getLineAndCharacterOfPosition(start).line; starts[i] < node.end; i++) {
			if (marked.has(i)) continue;
			const line = text.slice(Math.max(start, starts[i]), Math.min(node.end, starts[i + 1] ?? text.length));
			if (line.trim()) marked.add(i);
		}
	}
	visit(source);
	return marked.size;
}

const revision = execFileSync("git", ["rev-parse", "--verify", "--end-of-options", (process.argv[2] ?? "HEAD") + "^{tree}"], { encoding: "utf8" }).trim();
const files = execFileSync("git", ["ls-tree", "-rz", "--name-only", revision], { encoding: "utf8" })
	.split("\0").filter(file => /\.(ts|tsx|js|mjs|cjs)$/.test(file));
const blobs = execFileSync("git", ["cat-file", "--batch", "-Z"], {
	input: files.map(file => revision + ":" + file + "\0").join(""),
	maxBuffer: 128 * 1024 * 1024,
});
const counts = {};
let cursor = 0;
for (const file of files) {
	const header = blobs.indexOf(0, cursor);
	const size = Number(blobs.toString("utf8", cursor, header).split(" ")[2]);
	if (!Number.isInteger(size)) throw new Error("Missing blob for " + file);
	const text = blobs.toString("utf8", header + 1, header + 1 + size);
	cursor = header + size + 2;
	const group = category(file);
	const count = counts[group] ??= { files: 0, physical: 0 };
	count.files++;
	count.physical += text.split("\n").length - Number(text.endsWith("\n"));
	if (group === "production") count.code = (count.code ?? 0) + codeLines(file, text);
}
console.log(JSON.stringify({ revision, counts }, null, 2));
