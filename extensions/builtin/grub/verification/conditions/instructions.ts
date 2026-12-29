/**
 * [WHO]: Iterates short, direct instruction lines up to a quoted or data section
 * [FROM]: User prompt only, before tool results or automatic reminders
 * [TO]: Output and test condition recognition
 * [HERE]: extensions/builtin/grub/verification/conditions/instructions.ts
 */

export function* instructions(prompt: string): Generator<string> {
	if (prompt.length > 8192 || /\x60{3}|~~~/.test(prompt)) return;
	for (const line of prompt.split(/\r?\n/)) {
		if (/^(?:\s*>|\s*(?:example|sample|input|data|\u793a\u4f8b|\u4f8b\u5b50|\u6570\u636e|\u8f93\u5165)\s*[:\uff1a])/i.test(line)) break;
		if (/^(?: {4}|\t)/.test(line) || /["\u201c\u201d\u2018\u2019]|(?:^|\s)'/.test(line)) continue;
		// Keep questions distinguishable and preserve the ellipsis in Go package paths.
		for (const part of line.trim().split(/(?<!\.)[.!]\s+|[\u3002\uff01]/)) {
			if (part && !/[?\uff1f]/.test(part)) yield part.trim().replace(/(?<!\.)[.!]$/, "");
		}
	}
}
