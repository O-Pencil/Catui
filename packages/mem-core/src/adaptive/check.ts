/**
 * [WHO]: verificationName, checkIdentity, verifiedCheck and matchesTarget for foreground verification
 * [FROM]: Node command fingerprints and test file names
 * [TO]: RepairTrace and verified memory feedback
 * [HERE]: packages/mem-core/src/adaptive/check.ts
 */
import { createHash } from "node:crypto";
import { basename } from "node:path";

// Only standalone foreground checks have attributable exit status. Neither the command
// nor any part of its output is copied into durable memory.
const checkCommand = /^(?:(?:npm|pnpm|yarn|bun)(?: run)? (?:test|build|typecheck)(?::[\w.-]+)?|node --test|(?:npx )?(?:vitest run|jest|tsc --noEmit)|(?:python3? -m )?pytest|(?:cargo|go|make|dotnet) (?:test|build))(?: |$)/;
const nonCheck = /(?:^| )(?:--?(?:help|version|dry-run|listTests|list-tests|listFilesOnly|collect-only|co|setup-plan|if-present|passWithNoTests|showConfig|watch|h|V)|list|help)(?:[= ]|$)/i;
const makePreview = /^make .* (?:-[nqt]|--(?:just-print|recon|question|touch))(?: |$)/;
const noTests = /\b(?:no tests?(?: files?)? (?:found|to run|collected)|no test files|tests?\s*[:=]?\s*0\b|0 (?:tests?|items?)\b|1\.\.0\b)/i;
const noPass = /\b(?:0 (?:passing|passed)|pass\s*[:=]?\s*0)\b/i;
const incomplete = /\b(?:timed out|timeout exceeded|permission denied|command not found|missing script|(?:command|process) (?:aborted|cancell?ed|killed))\b/i;
const placeholderScript = /^\s*>\s*(?:true|echo|exit 0)(?:\s|$)/m;

export function verificationName(value: unknown): string | undefined {
	if (typeof value !== "string" || value.length > 512) return;
	const command = value.trim();
	if (!/^[\w@ .:/=-]+$/.test(command) || nonCheck.test(command) || makePreview.test(command)) return;
	return checkCommand.exec(command)?.[0].split(":")[0]?.trim();
}

export const testBase = (path: string) => basename(path).replace(/\.(?:test|spec)\./, ".");

export interface CheckResult {
	id: string;
	name: string;
	passed: boolean;
	targets: string[];
}

export function matchesTarget(check: CheckResult, path: string) {
	return !check.targets.length || check.targets.includes(testBase(path));
}

export function checkIdentity(args: Record<string, unknown>) {
	if (args.run_in_background || args.task_id || typeof args.command !== "string") return;
	const command = args.command.trim();
	const name = verificationName(command);
	if (!name) return;
	const tests = command.match(/[\w./-]+\.(?:test|spec)\.[a-z]+/gi);
	const id = createHash("sha256").update(command).digest("hex");
	return { id, name, targets: tests?.map(testBase) ?? [] };
}

export function verifiedCheck(
	args: Record<string, unknown>, isError: boolean, resultText: string, exitCode?: number,
): CheckResult | undefined {
	const identity = checkIdentity(args);
	if (!identity) return;
	const text = resultText.slice(-8192).replace(/\x1b\[[0-9;]*m/g, "");
	if (noTests.test(text) || incomplete.test(text) || placeholderScript.test(text)) return;
	// Catui throws on foreground failure and includes the exit code in its final line.
	const code = exitCode ?? (isError ? Number(text.match(/Command exited with code (\d+)\s*$/)?.[1]) : NaN);
	if (!Number.isInteger(code) || code < 0 || code >= 124 || (code === 0 && (isError || noPass.test(text)))) return;
	return { ...identity, passed: code === 0 };
}
