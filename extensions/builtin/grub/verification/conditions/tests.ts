/**
 * [WHO]: TestConditions tracks requested commands and finds nearby tests for changed code
 * [FROM]: Direct instruction lines, shared foreground test eligibility, local path operations and bounded file metadata
 * [TO]: Ordinary verification feedback only, never schedules or executes test commands
 * [HERE]: extensions/builtin/grub/verification/conditions/tests.ts - request-scoped evidence
 */
import { lstatSync } from "node:fs";
import { join, posix, relative, resolve, sep } from "node:path";
import { foregroundTest } from "../../../../shared/check-receipt.js";
import { instructions } from "./instructions.js";

const optOut = /\b(?:(?:do not|don't|never)\s+run\s+(?:(?:any|the)\s+)?(?:tests?\b|\x60?(?:npm|pnpm|yarn|bun|node|pytest|cargo|go|vitest|jest)\b)|skip (?:running )?(?:the )?tests?\b|no tests\b)|(?:\u4e0d\u8981|\u4e0d\u7528|\u522b|\u65e0\u9700)(?:\u8fd0\u884c|\u8dd1|\u6267\u884c)?\s*(?:\u6d4b\u8bd5|\x60?(?:npm|pytest|node)\b)/i;

// Accept imperative clauses only. Skip quoted input, prose about commands and composite shells.
function requested(prompt: string): string[] {
	const commands = new Set<string>();
	for (const part of instructions(prompt)) {
		const match = /^(?:[-*]\s+)?(?:(?:please )?run\s+|(?:\u8bf7)?(?:\u8fd0\u884c|\u6267\u884c)\s*)(\x60?)([^\x60\r\n]{1,200}?)\1$/i.exec(part);
		if (!match) continue;
		const command = foregroundTest({ command: match[2] }, true);
		if (!command || /(?:^| )(?:and|then|or|if|unless|after|before|when|to|for|only|with|instead)(?: |$)/i.test(command)) continue;
		commands.add(command);
		if (commands.size > 4) return [];
	}
	return [...commands];
}

function nearby(cwd: string, source: string): string | undefined {
	const name = relative(cwd, resolve(cwd, source)).split(sep).join("/");
	if (name.length > 140 || name.split("/").length > 6 ||
		!name.split("/").every(segment => /^[a-z0-9_][a-z0-9_.-]*$/i.test(segment))) return;
	const { dir, name: stem, ext } = posix.parse(name);
	if (/(?:\.(?:test|spec)|_test)$|^test_/i.test(stem)) return;
	const names = ext === ".py" ? ["test_" + stem + ext, stem + "_test.py"]
		: ext === ".go" ? [stem + "_test.go"]
		: /^\.[cm]?[jt]sx?$/.test(ext)
			? [...new Set([ext, ext.includes("t") ? ".ts" : ".mjs"])].flatMap(suffix => [stem + ".test" + suffix, stem + ".spec" + suffix])
			: [];
	if (!names.length) return;
	// Reject symlink parents before probing children. Never enumerate project directories.
	const directories = new Set([dir, posix.join(dir, "__tests__"), "test", "tests"]);
	lookup: for (const folder of directories) {
		try {
			let parent = cwd;
			for (const part of folder.split("/").filter(Boolean)) {
				parent = join(parent, part);
				if (!lstatSync(parent, { throwIfNoEntry: false })?.isDirectory()) continue lookup;
			}
			for (const candidate of names) {
				const file = join(parent, candidate);
				if (lstatSync(file, { throwIfNoEntry: false })?.isFile()) {
					return posix.join(folder, candidate);
				}
			}
		} catch { /* An inaccessible candidate is not a test suggestion. */ }
	}
}

export class TestConditions {
	private readonly commands: string[];
	private readonly passes = new Map<string, string>();
	private probes = 0;
	private suggested?: string;
	readonly skip: boolean;

	constructor(private readonly cwd: string, prompt: string) {
		this.skip = prompt.length <= 8192 && optOut.test(prompt);
		this.commands = this.skip ? [] : requested(prompt);
	}

	edit(path: string | undefined): void {
		this.passes.clear();
		if (!this.skip && !this.commands.length && !this.suggested && path && path.length <= 4096 && this.probes++ < 3) {
			this.suggested = nearby(this.cwd, path);
		}
	}

	record(command: string, revision: string): void {
		if (this.commands.includes(command)) this.passes.set(command, revision);
	}

	missing(revision?: string): boolean {
		return this.commands.some(command => !revision || this.passes.get(command) !== revision);
	}

	hint(): string | undefined {
		if (this.commands.length) return "Run the exact foreground checks requested by the user or report which remain unchecked.";
		if (this.suggested) return "Relevant test file: " + this.suggested + ". Inspect it and test a boundary case if permitted.";
	}

	summary(): string | undefined {
		if (this.commands.length) return "Requested foreground tests: " + this.commands.length + ".";
		if (this.suggested) return "Suggested test file: " + this.suggested + ". Coverage unknown.";
	}
}
