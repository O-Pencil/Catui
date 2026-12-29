import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

test("release builds use the committed model catalog without remote regeneration", async () => {
	const rawManifest: unknown = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
	assert.ok(typeof rawManifest === "object" && rawManifest !== null && "scripts" in rawManifest);
	const scripts = rawManifest.scripts;
	assert.ok(typeof scripts === "object" && scripts !== null && "build:release" in scripts);
	assert.equal(scripts["build:release"], "npm run build");
});

test("release workflow attaches the packed tarball and stable alias to a GitHub Release without npm credentials", async () => {
	const workflow = await readFile(new URL("../.github/workflows/release.yml", import.meta.url), "utf8");
	assert.ok(/npm pack/.test(workflow), "workflow should pack the release tarball");
	assert.ok(/action-gh-release/.test(workflow), "workflow should create a GitHub Release");
	assert.ok(
		/files:\s*\|\s*\n\s*\$\{\{\s*steps\.pack\.outputs\.tarball\s*\}\}\s*\n\s*catui-agent\.tgz/.test(workflow),
		"release should attach the versioned tarball and the stable catui-agent.tgz alias",
	);
	assert.ok(!workflow.includes("NPM_TOKEN"), "workflow should not depend on npm credentials");
	assert.ok(!/npm publish/.test(workflow), "workflow should not publish to npm");
});
