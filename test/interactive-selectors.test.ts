/**
 * [WHO]: Checks interactive picker focus, search, key ordering, first frames and update prompts
 * [FROM]: Real interactive selectors, SelfUpdateController, TUI and stubbed registries
 * [TO]: Consumed by node:test
 * [HERE]: test/interactive-selectors.test.ts, interactive selection regressions
 */
import assert from "node:assert/strict";
import test from "node:test";
import { stripVTControlCharacters } from "node:util";
import { Container, type TUI } from "@catui/tui";
import type { ModelRegistry } from "../core/model-registry.js";
import { ModelSelectorComponent } from "../modes/interactive/components/model-selector.js";
import { PersonaSelectorComponent } from "../modes/interactive/components/persona-selector.js";
import { ProviderSelectorComponent } from "../modes/interactive/components/provider-selector.js";
import { LATEST_RELEASE_URL } from "../modes/interactive/controllers/release-channel.js";
import { SelfUpdateController } from "../modes/interactive/controllers/self-update-controller.js";
import { initTheme } from "../modes/interactive/theme/theme.js";

initTheme("dark");
const lines = (view: Container) => view.render(100).map(line => stripVTControlCharacters(line).trimEnd());
const down = "\x1b[B", up = "\x1b[A", enter = "\r", escape = "\x1b";

test("providers wrap, reset on search and ignore confirmation on empty results", () => {
	const events: string[] = [];
	const ids = Array.from({ length: 11 }, (_, i) => `test-${String(i).padStart(2, "0")}`);
	const picker = new ProviderSelectorComponent(ids, "test-10", id => events.push(id), () => events.push("cancel"));
	picker.focused = true;
	assert.equal(picker.getSearchInput().focused, true);
	assert.ok(lines(picker).includes("->test-10 [current]"));
	assert.ok(lines(picker).includes("  (11/11)"));
	for (const key of [down, enter, up, enter, "t", enter, "!", down, enter, escape]) picker.handleInput(key);
	assert.deepEqual(events, ["test-00", "test-10", "test-00", "cancel"]);
	assert.ok(lines(picker).includes("  No matching providers"));
});

test("personas sort active first and retain the selected index while filtering", () => {
	const events: string[] = [];
	const picker = new PersonaSelectorComponent({} as TUI, ["cab", "caa", "cac"], "cac",
		() => "description", id => events.push(id), () => events.push("cancel"));
	assert.ok(lines(picker).includes("-> cac [active] — description"));
	for (const key of [enter, down, "c", enter, "a", "b", enter, escape]) picker.handleInput(key);
	assert.deepEqual(events, ["cac", "caa", "cab", "cancel"]);
});

test("model rows follow discovery hints after loading and scope precedes selection", async () => {
	const events: string[] = [];
	const tui = { requestRender: () => events.push("render") } as unknown as TUI;
	const models = ["a", "b"].map(id => ({ id, name: id, provider: "p" }));
	const registry = {
		refresh: () => events.push("refresh"), getError: () => undefined, getAll: () => models,
		authStorage: { hasAuth: () => true }, find: () => undefined,
	} as unknown as ModelRegistry;
	const picker = new ModelSelectorComponent(tui, undefined, registry,
		[{ model: registry.getAll()[1], thinkingLevel: "low" }],
		model => events.push(model.id), () => events.push("cancel"), undefined, undefined,
		() => events.push("add"), () => events.push("config"));
	assert.deepEqual(events, ["refresh"]);
	assert.ok(!lines(picker).includes("->b [p]"));
	await Promise.resolve();
	const frame = lines(picker);
	assert.equal(frame[frame.indexOf("Ctrl+R: refresh remote models (discovery)") + 1], "->b [p]");
	for (const key of [enter, "\t", enter, "\x0e", "\x0b", escape]) picker.handleInput(key);
	assert.deepEqual(events, ["refresh", "render", "b", "a", "add", "config", "cancel"]);
});

test("manual update skip and subsequent cancellation keep separate prompts and render order", async (t) => {
	t.mock.method(globalThis, "fetch", async (url: string) => {
		assert.equal(url, LATEST_RELEASE_URL);
		return Response.json({ tag_name: "v9999.0.0" });
	});
	const chat = new Container();
	const events: string[] = [];
	let skipped: string | undefined;
	const update = new SelfUpdateController({
		getChatContainer: () => chat, requestRender: () => events.push("render"),
		getAutoUpdate: () => "prompt", setAutoUpdate: () => assert.fail(),
		getSkippedVersion: () => skipped, setSkippedVersion: value => { skipped = value; },
		showSelector: async (_, options) => {
			events.push(options[0]);
			return options.find(option => option.includes("Skip this version"));
		},
	});
	await update.handleUpdateCommand();
	await update.handleUpdateCommand();
	assert.equal(skipped, "9999.0.0");
	assert.deepEqual(events, [
		"render", "render", "1. Update now and restart", "render",
		"render", "render", "1. Update now", "render",
	]);
	assert.equal(lines(chat).at(-1)?.trim(), "Returning to chat...");
});
