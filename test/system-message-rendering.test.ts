/**
 * [WHO]: Checks summary state transitions and system transcript width limits
 * [FROM]: Interactive message components, the dark theme and TUI width measurement
 * [TO]: Consumed by node:test
 * [HERE]: test/system-message-rendering.test.ts - terminal output regression coverage
 */
import assert from "node:assert/strict";
import test from "node:test";
import { stripVTControlCharacters } from "node:util";
import { visibleWidth, type Component } from "@catui/tui";
import { BranchSummaryMessageComponent } from "../modes/interactive/components/branch-summary-message.js";
import { CompactionSummaryMessageComponent } from "../modes/interactive/components/compaction-summary-message.js";
import { CustomMessageComponent } from "../modes/interactive/components/custom-message.js";
import { SkillInvocationMessageComponent } from "../modes/interactive/components/skill-invocation-message.js";
import { initTheme } from "../modes/interactive/theme/theme.js";

initTheme("dark");

function assertFitsWidth(name: string, component: Component, width: number): void {
	const lines = component.render(width);

	assert.ok(lines.length > 0, `${name} should render at least one line`);
	for (const line of lines) {
		assert.ok(
			visibleWidth(line) <= width,
			`Expected ${name} line to fit width ${width}, got ${visibleWidth(line)} for ${JSON.stringify(line)}`,
		);
	}
}

function checkSummary(
	component: BranchSummaryMessageComponent | CompactionSummaryMessageComponent,
	label: string,
	title: string,
	heading = title,
): void {
	const rows = () => component.render(60).map((line) => stripVTControlCharacters(line).trimEnd());
	const collapsed = component.render(60);
	assert.deepEqual(rows(), ["", ` [${label}]`, "", ` ${title} (ctrl+o to expand)`, ""]);
	component.setExpanded(true);
	const expanded = component.render(60);
	assert.deepEqual(rows(), ["", ` [${label}]`, "", ` ${heading}`, "", " Details", ""]);
	for (const open of [true, false, true, false]) {
		component.setExpanded(open);
		assertFitsWidth(label, component, 14);
		component.invalidate();
		assert.deepEqual(component.render(60), open ? expanded : collapsed);
	}
}

test("branch summaries retain their label, heading and expand hint across redraws", () => {
	const branch = new BranchSummaryMessageComponent({
		role: "branchSummary", fromId: "branch-1", summary: "**Details**", timestamp: 0,
	});
	checkSummary(branch, "branch", "Branch summary", "Branch Summary");
});

test("compaction summaries show the localized token count in both states", () => {
	const compaction = new CompactionSummaryMessageComponent({
		role: "compactionSummary", tokensBefore: 12345, summary: "**Details**", timestamp: 0,
	});
	checkSummary(compaction, "compaction", `Compacted from ${(12345).toLocaleString()} tokens`);
});

test("system transcript messages keep every rendered row within terminal width for narrow CJK content", () => {
	const skill = new SkillInvocationMessageComponent({
		name: "你好 skill",
		location: "/tmp/skill.md",
		content: "你好 world",
		userMessage: undefined,
	});
	skill.setExpanded(true);

	const compaction = new CompactionSummaryMessageComponent({
		role: "compactionSummary",
		summary: "你好 world",
		tokensBefore: 1234,
		timestamp: 0,
	});
	compaction.setExpanded(true);

	const branch = new BranchSummaryMessageComponent({
		role: "branchSummary",
		summary: "你好 world",
		fromId: "branch-1",
		timestamp: 0,
	});
	branch.setExpanded(true);

	const custom = new CustomMessageComponent({
		role: "custom",
		customType: "你好",
		content: "你好 world",
		display: true,
		timestamp: 0,
	});

	for (const [name, component] of [
		["skill invocation", skill],
		["compaction summary", compaction],
		["branch summary", branch],
		["custom message", custom],
	] as const) {
		assertFitsWidth(name, component, 2);
	}
});
