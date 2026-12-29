/**
 * [WHO]: BranchSummaryMessageComponent, typed entry point for branch summaries
 * [FROM]: BranchSummaryMessage, the interactive Markdown theme and SummaryMessageComponent
 * [TO]: Transcript rendering in controllers/chat-renderer.ts and the component barrel
 * [HERE]: modes/interactive/components/branch-summary-message.ts
 */
import type { MarkdownTheme } from "@catui/tui";
import type { BranchSummaryMessage } from "../../../core/messages.js";
import { getMarkdownTheme } from "../theme/theme.js";
import { SummaryMessageComponent } from "./summary-message.js";

export class BranchSummaryMessageComponent extends SummaryMessageComponent {
	constructor(message: BranchSummaryMessage, markdownTheme: MarkdownTheme = getMarkdownTheme()) {
		super(message, markdownTheme);
	}
}
