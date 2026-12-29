/**
 * [WHO]: foregroundTest, CheckRecorder including unresolved check status, CheckReceipt, currentReceipt and workspaceRevision
 * [FROM]: Node crypto, Git file enumeration and filesystem reads
 * [TO]: Team, Grub and ordinary coding verification with optional effective-command matching
 * [HERE]: extensions/shared/check-receipt.ts - bind checks to worktree content excluding root and active directory metadata
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, lstatSync, readdirSync, readFileSync, readlinkSync, realpathSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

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
		const prefix = base === root ? "" : relative(root, base).split(sep).join("/") + "/";
		const paths = sourcePaths(root, !!git).filter(name =>
			!ignored.test(name) && !(prefix && name.startsWith(prefix) && ignored.test(name.slice(prefix.length))));
		if (paths.length > maxFiles) return;
		let bytes = 0;
		const parents = new Set<string>();
		for (const name of paths.sort()) {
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

export function foregroundTest(args: unknown, requireObserved = false): string | undefined {
	const { command, run_in_background, task_id } = (args ?? {}) as Record<string, unknown>;
	if (typeof command !== "string" || run_in_background || task_id || !checkPattern.test(command.trim())) return;
	const check = command.trim();
	// Recording an original behavior is not a successful check on the implementation.
	if (check.includes(" --snapshot") || (requireObserved &&
		/(?:^| )(?:\.\/)?\.(?:grub|catui-harness)\/[^/ ]+\/baseline(?:-[a-z]+)?\.mjs(?: |$)/.test(check))) return;
	if (/ (?:--(?:help|version|if-present|dry-run|list|collect-only|no-run|passWithNoTests|ignore-scripts|skip-tests?)|-[hvV]|-DskipTests)(?: |$|=)/i.test(check)) return;
	return check;
}

export class CheckRecorder {
	private pending = new Map<string, { revision?: string; check: string; observed?: boolean }>();
	private failures = new Set<string>();
	receipt?: CheckReceipt;
	constructor(private readonly cwd: string, private readonly requireObserved = false,
		private readonly onPass?: (check: string, revision: string) => void) {}

	get attempted(): boolean {
		return !!this.receipt || this.pending.size > 0 || this.failures.size > 0;
	}

	get hasUnresolvedChecks(): boolean {
		return this.failures.size > 0;
	}

	start(id: string, args: unknown): void {
		const check = foregroundTest(args, this.requireObserved);
		if (!check) return;
		this.receipt = undefined;
		this.pending.set(id, { revision: workspaceRevision(this.cwd), check });
	}

	observe(id: string, input: Record<string, unknown>, isError: boolean): void {
		const pending = this.pending.get(id);
		if (pending) pending.observed = !isError && !input.run_in_background && !input.task_id &&
			typeof input.command === "string" && input.command.trim() === pending.check;
	}

	/** Signal a successful check blocked by an earlier failure. Only receipt proves acceptance. */
	finish(id: string, result: unknown, isError: boolean): "unresolved" | undefined {
		const pending = this.pending.get(id);
		if (!pending) return;
		this.pending.delete(id);
		const output = result as { details?: { exitCode?: number }; isError?: boolean } | undefined;
		if (!pending.revision || (this.requireObserved && !pending.observed) || isError || output?.isError || output?.details?.exitCode !== 0 ||
			pending.revision !== workspaceRevision(this.cwd)) {
			this.failures.add(pending.check);
			this.receipt = undefined;
			return;
		}
		this.failures.delete(pending.check);
		this.onPass?.(pending.check, pending.revision);
		if (this.failures.size) return "unresolved";
		if (this.pending.size) return;
		this.receipt = { kind: "test", revision: pending.revision, checkedAt: Date.now(), toolCallId: id,
			// One-word runners can take sensitive arguments immediately after their name.
			check: pending.check.split(" ").slice(0, /^(?:pytest|jest|vitest)\b/.test(pending.check) ? 1 : 2).join(" "), exitCode: 0 };
	}
}
