/**
 * [WHO]: CompactionSummaryMessageComponent, typed entry point for compaction summaries
 * [FROM]: CompactionSummaryMessage, the interactive Markdown theme and SummaryMessageComponent
 * [TO]: Transcript rendering in controllers/chat-renderer.ts and the component barrel
 * [HERE]: modes/interactive/components/compaction-summary-message.ts
 */
import type { MarkdownTheme } from "@catui/tui";
import type { CompactionSummaryMessage } from "../../../core/messages.js";
import { getMarkdownTheme } from "../theme/theme.js";
import { SummaryMessageComponent } from "./summary-message.js";

export class CompactionSummaryMessageComponent extends SummaryMessageComponent {
	constructor(message: CompactionSummaryMessage, markdownTheme: MarkdownTheme = getMarkdownTheme()) {
		super(message, markdownTheme);
	}
}
