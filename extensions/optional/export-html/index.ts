/**
 * [WHO]: Registers /export and keeps the extension's HTML export entry points
 * [FROM]: Existing session export API and extension command types
 * [TO]: Optional extension loader and programmatic export callers
 * [HERE]: extensions/optional/export-html/index.ts - command adapter
 */
import type { AgentState } from "@catui/agent-core";
import { exportFromFile, exportSessionToHtml, type ExportOptions } from "../../../core/export-html/index.js";
import type { ExtensionAPI, ExtensionCommandContext } from "../../../core/extensions-host/types.js";
import type { SessionManager } from "../../../core/session/session-manager.js";

export { exportFromFile, exportSessionToHtml, type ExportOptions };
export type { ToolHtmlRenderer } from "../../../core/export-html/index.js";

export interface ExtExportOptions extends ExportOptions {}

export async function extExportSessionToHtml(
	sm: SessionManager,
	state?: AgentState,
	options?: ExtExportOptions | string,
): Promise<string> {
	return exportSessionToHtml(sm, state, options);
}

export async function extExportFromFile(inputPath: string, options?: ExtExportOptions | string): Promise<string> {
	return exportFromFile(inputPath, options);
}

const EXPORT_COMMAND_COMPLETIONS = [
	{
		value: "./catui-session.html",
		label: "./catui-session.html",
		description: "Choose the output file for this session export",
	},
];

export default async function exportHtmlExtension(api: ExtensionAPI) {
	api.registerCommand("export", {
		description: "Save this session as a shareable HTML file",
		getArgumentCompletions: (argumentPrefix, context) => {
			if (context && context.tokenIndex > 0) return null;
			const prefix = argumentPrefix.trim().toLowerCase();
			const values = EXPORT_COMMAND_COMPLETIONS.filter((item) => item.value.startsWith(prefix));
			return values.length > 0 ? values : null;
		},
		handler: async (args: string, ctx: ExtensionCommandContext) => {
			const sessionManager = ctx.sessionManager;
			if (!sessionManager) {
				throw new Error("Session manager not available");
			}
			const outputPath = args.trim() || undefined;

			// Pass undefined for state since we don't have access to it here.
			const filePath = await extExportSessionToHtml(
				sessionManager as unknown as SessionManager,
				undefined,
				outputPath,
			);

			console.error(`Session exported to: ${filePath}`);
		},
	});
}
