/**
 * [WHO]: Checks SDK dependency declarations in the actual npm archive
 * [FROM]: npm pack and the completed dist build
 * [TO]: test:artifact
 * [HERE]: test/sdk-package.test.ts - external package resolution
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

test("SDK archive ships runtime and type entries for embedded dependencies", (t) => {
	const destination = mkdtempSync(join(tmpdir(), "catui-pack-"));
	t.after(() => rmSync(destination, { recursive: true, force: true }));
	const output = execFileSync("npm", ["pack", "--ignore-scripts", "--json", "--pack-destination", destination], {
		cwd: new URL("..", import.meta.url),
		encoding: "utf8",
		maxBuffer: 8 * 1024 * 1024,
		shell: process.platform === "win32",
	});
	const [archive] = JSON.parse(output);
	const paths = new Set(archive.files.map((file: { path: string }) => file.path));
	for (const name of ["@catui/agent-core", "@catui/ai", "@catui/tui", "catui-protocol"]) {
		const base = `dist/node_modules/${name}`;
		for (const entry of ["package.json", "dist/index.js", "dist/index.d.ts"]) {
			assert.ok(paths.has(`${base}/${entry}`), `missing ${name}/${entry}`);
		}
	}
	assert.ok(paths.has("dist/node_modules/@catui/ai/dist/types.d.ts"));
});
