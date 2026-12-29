/**
 * [WHO]: Recognizes explicit JSON replies and checks complete document writes locally
 * [FROM]: Direct user input, final assistant text and effective edit or write arguments
 * [TO]: Ordinary request feedback in coding.ts, independent of explicit behavior contracts
 * [HERE]: extensions/builtin/grub/verification/feedback.ts - no project reads, execution or generated prompts
 */

const limit = 128 * 1024;

// Require a standalone, final instruction. Ignore fenced examples and quotations.
const english = /^(?:please\s+)?(?:return|output|respond with|reply with)\s+(?:only (?:valid |raw )?json|(?:valid |raw )?json only)[.!]?$/i;
const chinese = /^(?:\u8bf7)?(?:\u53ea|\u4ec5)(?:\u8f93\u51fa|\u8fd4\u56de|\u56de\u590d)\s*(?:\u5408\u6cd5\u7684?|\u6709\u6548\u7684?|\u7eaf)?\s*json[\u3002\uff01.!]?$/i;

export function expectsJson(prompt: string): boolean {
	if (prompt.length > 8192 || /[\r\n\x60]/.test(prompt) || /[?\uff1f]\s*$/.test(prompt)) return false;
	const last = prompt.trim().split(/[.!?]\s+|[\u3002\uff01\uff1f\uff0c]/).filter(Boolean).at(-1)?.trim() ?? "";
	return english.test(last) || chinese.test(last);
}

function validJson(text: string): boolean {
	try {
		JSON.parse(text);
		return true;
	} catch {
		// Parser diagnostics may contain sensitive data.
		return false;
	}
}

export function replyWarning(text: string | undefined): string | undefined {
	if (text === undefined || text.length > limit || validJson(text)) return;
	return "The requested JSON reply did not parse. Expected a single value without Markdown or commentary.";
}

// Match top-level fenced blocks only. This is a formatting hint, not a Markdown validator.
function openFence(text: string): number | undefined {
	let open: { marker: string; line: number } | undefined;
	for (const [index, line] of text.split(/\r?\n/).entries()) {
		const match = /^ {0,3}(\x60{3,}|~{3,})(.*)$/.exec(line);
		if (!match) continue;
		const [, marker, tail] = match;
		if (open) {
			if (marker.startsWith(open.marker) && !tail.trim()) open = undefined;
		} else if (marker.startsWith("~") || !tail.includes("\x60")) {
			open = { marker, line: index + 1 };
		}
	}
	return open?.line;
}

type DocumentEdit = { path: string; warning?: string };

export function documentEdit(input: Record<string, unknown>, whole: boolean): DocumentEdit | undefined {
	const path = input.path ?? input.file_path;
	const { content } = input;
	if (typeof path !== "string" || path.length > 4096) return;
	// Keep manifests, compiler settings and editor configuration on the code path.
	if (/(?:^|[\\/])(?:CMakeLists|requirements[^\\/]*)\.txt$/i.test(path)) return;
	if (/(?:^|[\\/])(?:package(?:-lock)?|(?:ts|js)config(?:\.[^\\/]*)?|deno|composer)\.json$|(?:^|[\\/])\.vscode[\\/]/i.test(path)) return;
	if (!/\.(?:md|markdown|txt|rst|adoc|json|jsonl|ndjson|csv|tsv)$/i.test(path)) return;
	const edit: DocumentEdit = { path };
	if (!whole || typeof content !== "string" || content.length > limit) return edit;
	if (/\.json$/i.test(path) && !validJson(content)) {
		edit.warning = "Saved content is invalid as strict JSON. Check format.";
	} else if (/\.(?:jsonl|ndjson)$/i.test(path)) {
		const lines = content.split(/\r?\n/);
		if (lines.at(-1) === "") lines.pop();
		const bad = lines.findIndex(line => !validJson(line));
		if (bad !== -1) edit.warning = "Line " + (bad + 1) + " did not parse as JSON.";
	} else if (/\.(?:md|markdown)$/i.test(path)) {
		const line = openFence(content);
		if (line) edit.warning = "Check for an unclosed Markdown fence on line " + line + ".";
	}
	return edit;
}
