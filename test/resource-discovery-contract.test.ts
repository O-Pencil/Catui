/**
 * [WHO]: Verifies extension resources and local package and skill path discovery
 * [FROM]: Depends on Node, package and skill loaders, settings and default resource-discovery extensions
 * [TO]: Guards built-in extension metadata resource-discovery contracts for browser, link-world, mcp, and discipline
 * [HERE]: test/resource-discovery-contract.test.ts - focused resources_discover contract coverage
 */
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { DefaultPackageManager } from "../core/package-manager.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { loadSkillsFromDir } from "../core/skills.js";
import type { ExtensionAPI, ResourcesDiscoverEvent, ResourcesDiscoverResult } from "../core/extensions-host/types.js";
import browserExtension from "../extensions/builtin/browser/index.js";
import disciplineExtension from "../extensions/builtin/discipline/index.js";
import linkWorldExtension from "../extensions/builtin/link-world/index.js";
import mcpExtension from "../extensions/builtin/mcp/index.js";

function createApiHarness(agentDir: string) {
	const handlers = new Map<string, Array<(event: ResourcesDiscoverEvent) => ResourcesDiscoverResult | Promise<ResourcesDiscoverResult> | undefined>>();
	const api = {
		cwd: process.cwd(),
		agentDir,
		events: { on: () => {} },
		registerTool: () => {},
		registerMessageRenderer: () => {},
		registerCommand: () => {},
		on: (event: string, handler: (event: ResourcesDiscoverEvent) => ResourcesDiscoverResult | Promise<ResourcesDiscoverResult> | undefined) => {
			const list = handlers.get(event) ?? [];
			list.push(handler);
			handlers.set(event, list);
		},
	} as unknown as ExtensionAPI;
	return { api, handlers };
}

async function discoverSkillPaths(extension: (api: ExtensionAPI) => void | Promise<void>, agentDir: string): Promise<string[]> {
	const { api, handlers } = createApiHarness(agentDir);
	await extension(api);
	const discover = handlers.get("resources_discover")?.[0];
	assert.ok(discover, "Expected resources_discover handler.");

	const result = await discover({ type: "resources_discover", cwd: process.cwd(), reason: "startup" });
	return result?.skillPaths ?? [];
}

test("local discovery respects nested ignore rules, negation and resource suffixes", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "catui-discovery-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const agentDir = join(root, "profile");
	const skills = join(agentDir, "skills");
	for (const name of ["skip", "keep"]) {
		const dir = join(skills, "nested", name);
		mkdirSync(dir, { recursive: true });
		writeFileSync(join(dir, "SKILL.md"), "---\nname: " + name + "\ndescription: demo\n---\n");
	}
	writeFileSync(join(skills, "nested", ".gitignore"), "# comment\n*/SKILL.md\n!keep/SKILL.md\n");
	for (const name of ["themes", "prompts"]) {
		const dir = join(agentDir, name);
		mkdirSync(dir);
		for (const file of ["keep.md", "skip.md", "keep.json", "skip.json"]) writeFileSync(join(dir, file), "");
		writeFileSync(join(dir, ".ignore"), "/skip.md\n");
		writeFileSync(join(dir, ".fdignore"), "skip.json\n");
	}
	const manager = new DefaultPackageManager({ agentDir, cwd: root, settingsManager: SettingsManager.inMemory() });
	const found = await manager.resolve();
	assert.deepEqual(found.prompts.map(item => item.path), [join(agentDir, "prompts", "keep.md")]);
	assert.deepEqual(found.themes.map(item => item.path), [join(agentDir, "themes", "keep.json")]);
	assert.deepEqual(loadSkillsFromDir({ dir: skills, source: "test" }).skills.map(skill => skill.name), ["keep"]);
});

test("resource-discovery extensions return existing skill paths", async () => {
	const previousAgentDir = process.env.CATUI_CODING_AGENT_DIR;
	const root = mkdtempSync(join(tmpdir(), "catui-resource-contract-"));
	const agentDir = join(root, "agent");
	process.env.CATUI_CODING_AGENT_DIR = agentDir;

	try {
		for (const [id, extension] of [
			["browser", browserExtension],
			["link-world", linkWorldExtension],
			["mcp", mcpExtension],
			["discipline", disciplineExtension],
		] as const) {
			const skillPaths = await discoverSkillPaths(extension, agentDir);
			assert.ok(skillPaths.length > 0, `${id} should expose at least one skill path.`);
			for (const skillPath of skillPaths) {
				assert.ok(existsSync(skillPath), `${id} returned missing skill path: ${skillPath}`);
			}
		}
	} finally {
		if (previousAgentDir === undefined) {
			delete process.env.CATUI_CODING_AGENT_DIR;
		} else {
			process.env.CATUI_CODING_AGENT_DIR = previousAgentDir;
		}
		rmSync(root, { recursive: true, force: true });
	}
});
