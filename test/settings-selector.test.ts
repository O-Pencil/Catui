/**
 * [WHO]: Exercises settings visibility, keyboard dispatch, previews and app/editor bindings
 * [FROM]: Interactive settings selector, TUI, app keybindings and a temporary agent directory
 * [TO]: Consumed by node:test
 * [HERE]: test/settings-selector.test.ts - interactive settings regression coverage
 */
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { getCapabilities, getEditorKeybindings, setEditorKeybindings } from "@catui/tui";
import { KeybindingsManager } from "../core/platform/keybindings.js";
import {
	type SettingsCallbacks, type SettingsConfig, SettingsSelectorComponent,
} from "../modes/interactive/components/settings-selector.js";
import { initTheme } from "../modes/interactive/theme/theme.js";

initTheme("dark");
const enter = "\r", down = "\x1b[B", escape = "\x1b";
const config: SettingsConfig = {
	autoCompact: false, showImages: false, autoResizeImages: true, blockImages: false, enableSkillCommands: true,
	steeringMode: "all", followUpMode: "all", transport: "auto", agentLoopFramework: "model-default",
	thinkingLevel: "low", availableThinkingLevels: ["low", "high"], currentTheme: "dark", availableThemes: ["dark", "light"],
	hideThinkingBlock: false, collapseChangelog: false, doubleEscapeAction: "fork", showHardwareCursor: false,
	editorPaddingX: 3, autocompleteMaxVisible: 5, quietStartup: false, clearOnShrink: true, showTokenStats: true,
	buddyEnabled: true, buddySpecies: 0, showWorkingTrace: true, showMemoryTrace: true,
	presenceEnabled: true, nextStepEnabled: true,
};

function select(settings: SettingsConfig, ...keys: string[]) {
	const events: unknown[][] = [];
	const callbacks = new Proxy({} as SettingsCallbacks, {
		get: (_, name) => (...args: unknown[]) => events.push([name, ...args]),
	});
	const list = new SettingsSelectorComponent(settings, callbacks).getSettingsList();
	for (const key of keys) list.handleInput(key);
	return events;
}

test("optional controls retain their positions and distinguish false from unconfigured", (t) => {
	const capabilities = getCapabilities();
	const previous = capabilities.images;
	t.after(() => { capabilities.images = previous; });
	capabilities.images = null;
	assert.deepEqual(select(config, down, enter), [["onAutoResizeImagesChange", false]]);
	assert.deepEqual(select(config, ..."evolution", enter), []);
	capabilities.images = "kitty";
	assert.deepEqual(select(config, down, enter, down, enter), [
		["onShowImagesChange", true], ["onAutoResizeImagesChange", false],
	]);
	assert.deepEqual(select({ ...config, evolutionRemotePush: false }, ..."evolution", enter),
		[["onEvolutionRemotePushChange", true]]);
});

test("search and cycling preserve numeric and enumerated values", () => {
	assert.deepEqual(select(config, ..."padding", enter), [["onEditorPaddingXChange", 0]]);
	assert.deepEqual(select(config, ..."autocomplete", enter), [["onAutocompleteMaxVisibleChange", 7]]);
	assert.deepEqual(select(config, ..."escape", enter), [["onDoubleEscapeActionChange", "none"]]);
	assert.deepEqual(select(config, ..."transport", enter), [["onTransportChange", "sse"]]);
});

test("submenus preserve preview rollback, selection and cancellation order", () => {
	assert.deepEqual(select(config, ..."theme", enter, down, escape, enter, down, enter, escape), [
		["onThemePreview", "light"], ["onThemePreview", "dark"],
		["onThemePreview", "light"], ["onThemeChange", "light"], ["onCancel"],
	]);
	assert.deepEqual(select(config, ..."thinkinglevel", enter, down, enter), [["onThinkingLevelChange", "high"]]);
	assert.deepEqual(select(config, ..."catstyle", enter, down, enter), [
		["onBuddySpeciesChange", 1], ["onBuddySpeciesChange", 1],
	]);
});

test("file overrides reach the correct keybinding managers and share expandTools", (t) => {
	const previous = getEditorKeybindings();
	const path = mkdtempSync(join(tmpdir(), "catui-keys-"));
	t.after(() => {
		setEditorKeybindings(previous);
		rmSync(path, { recursive: true, force: true });
	});
	const bindings = { interrupt: [], selectDown: "ctrl+n", expandTools: ["ctrl+a", "ctrl+o"] };
	writeFileSync(join(path, "keybindings.json"), JSON.stringify(bindings));
	const app = KeybindingsManager.create({ id: "test", path });
	const editor = getEditorKeybindings();
	assert.deepEqual(app.getKeys("interrupt"), []);
	assert.deepEqual(editor.getKeys("selectDown"), ["ctrl+n"]);
	assert.deepEqual(app.getKeys("expandTools"), bindings.expandTools);
	assert.deepEqual(editor.getKeys("expandTools"), bindings.expandTools);
	assert.deepEqual(app.getKeys("selectModel"), ["ctrl+l"]);
});
