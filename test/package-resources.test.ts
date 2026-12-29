/**
 * [WHO]: Verifies discovery order, filters, metadata and restricted resource loading
 * [FROM]: Temporary local resources, package manager, settings and resource loader
 * [TO]: Offline package and resource tests
 * [HERE]: test/package-resources.test.ts
 */
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import test, { type TestContext } from "node:test";
import { CONFIG_DIR_NAME } from "../config.js";
import { DefaultPackageManager } from "../core/package-manager.js";
import { DefaultResourceLoader } from "../core/platform/config/resource-loader.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";

function fixture(t: TestContext) {
	const cwd = mkdtempSync(join(tmpdir(), "catui-resources-"));
	t.after(() => rmSync(cwd, { recursive: true, force: true }));
	const agentDir = join(cwd, "profile");
	const settingsManager = SettingsManager.inMemory();
	const options = { cwd, agentDir, settingsManager };
	const write = (path: string, text = "") => {
		mkdirSync(dirname(path), { recursive: true });
		writeFileSync(path, text);
		return path;
	};
	mkdirSync(join(cwd, ".git"));
	return { options, manager: new DefaultPackageManager(options), write };
}

test("package filters preserve manifest order and distinguish empty from absent categories", async t => {
	const { options, manager, write } = fixture(t);
	const pkg = join(options.cwd, "pkg");
	write(join(pkg, "package.json"), JSON.stringify({
		catui: { prompts: ["b.md", "a.md", "!b.md", "+b.md"], themes: [] },
	}));
	for (const file of ["a.md", "b.md", "themes/a.json", "extensions/index.ts"]) write(join(pkg, file));
	const plain = await manager.resolveExtensionSources([pkg]);
	assert.deepEqual(plain.prompts.map(r => basename(r.path)), ["b.md", "a.md"]);
	assert.deepEqual(plain.extensions, []);
	options.settingsManager.setPackages([{ source: pkg, prompts: ["a.md"], themes: [] }]);
	const filtered = await manager.resolve();
	assert.deepEqual(filtered.prompts.map(r => [basename(r.path), r.enabled]), [["a.md", true], ["b.md", false]]);
	assert.deepEqual(filtered.themes.map(r => [basename(r.path), r.enabled]), [["a.json", false]]);
	assert.equal(filtered.extensions[0]?.path, join(pkg, "extensions/index.ts"));
});

test("project package wins against the same user package and explicit local entries", async t => {
	const { options, manager, write } = fixture(t);
	const pkg = join(options.cwd, "pkg");
	const file = write(join(pkg, "prompts", "task.md"));
	options.settingsManager.setPackages([pkg]);
	options.settingsManager.setProjectPackages([{ source: "../pkg", prompts: [] }]);
	options.settingsManager.setPromptTemplatePaths([file]);
	const { prompts } = await manager.resolve();
	assert.deepEqual(prompts, [{
		path: file, enabled: false, metadata: { source: "../pkg", scope: "project", origin: "package", baseDir: pkg },
	}]);
});

test("prompt collisions and system instructions preserve project precedence across reload and extension", async t => {
	const { options, write } = fixture(t);
	const project = join(options.cwd, CONFIG_DIR_NAME);
	const winnerPath = write(join(project, "prompts", "same.md"), "local");
	const loserPath = write(join(options.agentDir, "prompts", "same.md"), "global");
	write(join(project, "SYSTEM.md"), "project");
	write(join(options.agentDir, "SYSTEM.md"), "profile");
	write(join(options.agentDir, "APPEND_SYSTEM.md"), "append");
	const loader = new DefaultResourceLoader({ ...options, noSkills: true });
	await loader.reload();
	assert.equal(loader.getSystemPrompt(), "project");
	assert.deepEqual(loader.getAppendSystemPrompt(), ["append"]);
	assert.deepEqual(loader.getPrompts().diagnostics[0]?.collision, { resourceType: "prompt", name: "same", winnerPath, loserPath });
	const extra = write(join(options.cwd, "extra", "other.md"), "other");
	const metadata = { source: "fixture", scope: "temporary", origin: "package" } as const;
	loader.extendResources({ promptPaths: [{ path: dirname(extra), metadata }] });
	assert.deepEqual(loader.getPrompts().prompts.map(p => p.name), ["same", "other"]);
	assert.equal(loader.getPathMetadata().get(extra), metadata);
});
