/**
 * [WHO]: CheckRecorder, CheckReceipt, currentReceipt and workspaceRevision
 * [FROM]: Node crypto, Git file enumeration and filesystem reads
 * [TO]: Team and Grub verification gates
 * [HERE]: extensions/shared/check-receipt.ts - bind observed checks to code without launching model-proposed commands
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { dirname, join, relative } from "node:path";

export interface CheckReceipt {
	kind: "test" | "manual";
	revision: string;
	checkedAt: number;
	toolCallId?: string;
	check?: string;
	exitCode?: number;
}

const ignored = /^(?:\.git|\.grub|\.catui-harness|\.catui\/(?:traces|subagent-runs|tasks))(?:\/|$)/;
const maxFiles = 30_000;
const maxBytes = 256 * 1024 * 1024;

function gitRoot(cwd: string): string | undefined {
	let root = cwd;
	while (!existsSync(join(root, ".git"))) {
		if (dirname(root) === root) return;
		root = dirname(root);
	}
	return root;
}

function sourcePaths(root: string, git: boolean): string[] {
	if (git) {
		return execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], {
			cwd: root, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8", timeout: 3000, maxBuffer: 4 * 1024 * 1024,
		}).split("\0").filter(Boolean);
	}
	const paths: string[] = [];
	const scan = (dir: string): void => {
		for (const entry of readdirSync(dir, { withFileTypes: true })) {
			const path = join(dir, entry.name);
			const name = relative(root, path).replaceAll("\\", "/");
			if (ignored.test(name) || entry.name === "node_modules") continue;
			if (entry.isDirectory()) scan(path);
			else paths.push(name);
			if (paths.length > maxFiles) throw new Error("Workspace exceeds the verification limit.");
		}
	};
	scan(root);
	return paths;
}

/** Bounded digest of the worktree, including dirty, staged and newly created source files. */
export function workspaceRevision(cwd: string): string | undefined {
	try {
		const base = realpathSync(cwd);
		const git = gitRoot(base);
		const root = git ?? base;
		const hash = createHash("sha256").update(root);
		const paths = sourcePaths(root, !!git);
		if (paths.length > maxFiles) return;
		let bytes = 0;
		const parents = new Set<string>();
		for (const name of paths.sort()) {
			if (ignored.test(name)) continue;
			const path = join(root, name);
			const stat = lstatSync(path, { throwIfNoEntry: false });
			if (!stat) continue;
			const parent = dirname(path);
			if (!parents.has(parent)) {
				if (realpathSync(parent) !== parent) return;
				parents.add(parent);
			}
			if (!stat.isSymbolicLink() && !stat.isFile()) return;
			bytes += stat.size;
			if (bytes > maxBytes) return;
			const content = stat.isSymbolicLink() ? readlinkSync(path) : readFileSync(path);
			hash.update(JSON.stringify([name, stat.mode, createHash("sha256").update(content).digest("hex")]));
		}
		return hash.digest("hex");
	} catch {
		// Unreadable paths and unavailable Git cannot be counted as a passed verification.
		return;
	}
}

export function currentReceipt(receipt: CheckReceipt | undefined, cwd: string): boolean {
	return !!receipt?.revision && (receipt.kind === "manual" || receipt.exitCode === 0)
		&& receipt.revision === workspaceRevision(cwd);
}

// Only a standalone foreground test command qualifies. Never infer success from terminal text.
const checkPattern = /^(?:(?:npm|pnpm|yarn|bun) (?:run )?(?:test|verify|check)(?::[\w-]+)*|(?:npx )?(?:jest|vitest|playwright test|pytest)|(?:python3? -m )?pytest|node --test|cargo test|go test|dotnet test|make (?:test|check)|mvn test|(?:\.\/)?gradlew? test)(?: [A-Za-z0-9_.:/@*=,-]+)*$/;

export class CheckRecorder {
	private pending = new Map<string, { revision?: string; check: string }>();
	private failures = new Set<string>();
	receipt?: CheckReceipt;
	constructor(private readonly cwd: string) {}

	start(id: string, args: unknown): void {
		const { command, run_in_background, task_id } = (args ?? {}) as Record<string, unknown>;
		if (typeof command !== "string" || run_in_background || task_id || !checkPattern.test(command.trim())) return;
		const check = command.trim();
		if (/ (?:--(?:help|version|if-present|dry-run|list|collect-only|no-run|passWithNoTests|ignore-scripts|skip-tests?)|-[hvV]|-DskipTests)(?: |$|=)/i.test(check)) return;
		this.receipt = undefined;
		this.pending.set(id, { revision: workspaceRevision(this.cwd), check });
	}

	finish(id: string, result: unknown, isError: boolean): void {
		const pending = this.pending.get(id);
		if (!pending) return;
		this.pending.delete(id);
		const output = result as { details?: { exitCode?: number }; isError?: boolean } | undefined;
		if (!pending.revision || isError || output?.isError || output?.details?.exitCode !== 0 ||
			pending.revision !== workspaceRevision(this.cwd)) {
			this.failures.add(pending.check);
			this.receipt = undefined;
			return;
		}
		this.failures.delete(pending.check);
		if (this.pending.size || this.failures.size) return;
		this.receipt = { kind: "test", revision: pending.revision, checkedAt: Date.now(), toolCallId: id,
			check: pending.check.split(" ").slice(0, 2).join(" "), exitCode: 0 };
	}
}
