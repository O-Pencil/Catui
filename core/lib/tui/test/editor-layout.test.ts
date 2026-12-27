/**
 * [WHO]: Regression tests for cursor navigation and retained editor layout
 * [FROM]: Private editor and TUI test themes
 * [TO]: TUI component suite
 * [HERE]: core/lib/tui/test/editor-layout.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { Editor } from "../src/components/editor.js";
import type { TUI } from "../src/tui.js";
import { defaultEditorTheme } from "./test-themes.js";

function editor(): Editor {
	return new Editor({ terminal: { rows: 40 }, requestRender() {} } as unknown as TUI, defaultEditorTheme);
}

test("edits, scrolling, history, undo and resize match a fresh wrap on every frame", () => {
	const cached = editor();
	const uncached = editor();
	const text = Array.from({ length: 64 }, (_, i) => i + " a \u6751\u96e8 \u{1f347}  test ".repeat(4)).join("\n");
	for (const e of [cached, uncached]) {
		e.focused = true;
		e.setText(text);
	}
	for (const width of [45, 22, 100, 8]) {
		for (const key of ["\x1b[A", "\x1b[A", "z", "\x1b[D", "\x7f", "\x1f", "\x1b[B", "\x1b[5~"]) {
			uncached.invalidate();
			for (const e of [cached, uncached]) e.handleInput(key);
			assert.deepEqual(cached.getCursor(), uncached.getCursor());
			uncached.invalidate();
			assert.deepEqual(cached.render(width), uncached.render(width));
		}
	}
	cached.setText("");
	cached.addToHistory("old line");
	cached.handleInput("\x1b[A");
	assert.equal(cached.getText(), "old line");
	cached.setText("");
	cached.placeholder = "first";
	const original = cached.render(60);
	cached.placeholder = "second";
	assert.notDeepEqual(cached.render(60), original);
});
