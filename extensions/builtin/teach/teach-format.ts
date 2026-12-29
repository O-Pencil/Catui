/**
 * [WHO]: formatTeachResult() converts teaching results into command and tool text
 * [FROM]: Depends on TeachResult from ./teach-types
 * [TO]: Consumed by the /teach command and teach tool in index.ts
 * [HERE]: extensions/builtin/teach/teach-format.ts - output formatting for teach results
 */
import type { TeachResult } from "./teach-types.js";

export function formatTeachResult(result: TeachResult): string {
	switch (result.type) {
		case "lesson": {
			const lines: string[] = [];
			if (result.content) lines.push(result.content);
			if (result.message) lines.push("", result.message);
			return lines.join("\n");
		}
		case "complete":
			return ["---", "", result.message, "", result.content ?? "", "---"].join("\n");
		case "error":
			return `❌ **Error**: ${result.message}`;
		default:
			return result.message;
	}
}
