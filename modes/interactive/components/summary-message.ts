/**
 * [WHO]: SummaryMessageComponent, expandable transcript summaries with width-clamped Markdown
 * [FROM]: Session message types, @catui/tui, the interactive theme and editor keybindings
 * [TO]: BranchSummaryMessageComponent and CompactionSummaryMessageComponent
 * [HERE]: modes/interactive/components/summary-message.ts
 */
import { Box, createNextComponent, Markdown, type MarkdownTheme, NextLegacy, Spacer, Text } from "@catui/tui";
import type { BranchSummaryMessage, CompactionSummaryMessage } from "../../../core/messages.js";
import { theme } from "../theme/theme.js";
import { editorKey } from "./keybinding-hints.js";

export abstract class SummaryMessageComponent extends Box {
	private expanded = false;
	private readonly nextContent = createNextComponent(
		NextLegacy({
			component: {
				render: (width) => super.render(width),
				invalidate: () => super.invalidate(),
			},
		}),
	);

	protected constructor(
		private readonly message: BranchSummaryMessage | CompactionSummaryMessage,
		private readonly markdownTheme: MarkdownTheme,
	) {
		super(1, 1, (text) => theme.bg("customMessageBg", text));
		this.updateDisplay();
	}

	override render(width: number): string[] {
		return this.nextContent.render(width);
	}

	setExpanded(expanded: boolean): void {
		this.expanded = expanded;
		this.updateDisplay();
	}

	override invalidate(): void {
		super.invalidate();
		this.updateDisplay();
	}

	private updateDisplay(): void {
		this.clear();
		const { message } = this;
		const compacted = message.role === "compactionSummary";
		const label = compacted ? "compaction" : "branch";
		const caption = compacted ? `Compacted from ${message.tokensBefore.toLocaleString()} tokens` : "Branch summary";
		this.addChild(new Text(theme.fg("customMessageLabel", `\x1b[1m[${label}]\x1b[22m`), 0, 0));
		this.addChild(new Spacer(1));

		if (this.expanded) {
			const heading = compacted ? caption : "Branch Summary";
			this.addChild(
				new Markdown(`**${heading}**\n\n${message.summary}`, 0, 0, this.markdownTheme, {
					color: (text) => theme.fg("customMessageText", text),
				}),
			);
		} else {
			const hint = theme.fg("customMessageText", `${caption} (`) +
				theme.fg("dim", editorKey("expandTools")) +
				theme.fg("customMessageText", " to expand)");
			this.addChild(new Text(hint, 0, 0));
		}
	}
}
