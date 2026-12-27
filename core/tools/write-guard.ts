/**
 * [WHO]: createWorkspaceWriteGuard(), isPathWithinRoot() check workspace paths and optional strict write targets
 * [FROM]: Depends on node:fs/promises and node:path for canonical path validation
 * [TO]: Consumed by core/runtime/default-tools.ts, core/runtime/run-trace-jsonl.ts, and tool-boundary tests
 * [HERE]: core/tools/write-guard.ts - shared filesystem write boundary helpers
 */
import { lstat, realpath } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

function normalizePath(path: string): string {
	return resolve(path);
}

export function isPathWithinRoot(targetPath: string, rootPath: string): boolean {
	const path = relative(normalizePath(rootPath), normalizePath(targetPath));
	return path !== ".." && !path.startsWith(".." + sep) && !isAbsolute(path);
}

function isMissingPathError(error: unknown): boolean {
	return error instanceof Error && "code" in error && error.code === "ENOENT";
}

async function assertNoSymlinkTraversal(targetPath: string, workspaceRoot: string): Promise<void> {
	const canonicalRoot = await realpath(workspaceRoot);
	const relativePath = relative(workspaceRoot, targetPath);
	let currentPath = workspaceRoot;

	for (const segment of relativePath.split(sep).filter(Boolean)) {
		currentPath = join(currentPath, segment);
		try {
			const stats = await lstat(currentPath);
			if (stats.isSymbolicLink()) {
				throw new Error(`Write denied for ${targetPath}. Workspace writes may not traverse symbolic links: ${currentPath}`);
			}
			const canonicalCurrent = await realpath(currentPath);
			if (!isPathWithinRoot(canonicalCurrent, canonicalRoot)) {
				throw new Error(`Write denied for ${targetPath}. Resolved path escapes the current workspace: ${canonicalCurrent}`);
			}
		} catch (error: unknown) {
			if (isMissingPathError(error)) return;
			throw error;
		}
	}
}

export function createWorkspaceWriteGuard(cwd: string, strict = false): (absolutePath: string) => Promise<void> {
	const workspaceRoot = normalizePath(cwd);
	return async (absolutePath: string) => {
		// The OS may resolve a symlink before a parent component that resolve() would discard.
		if (absolutePath.split(process.platform === "win32" ? /[\\/]/ : "/").includes("..")) {
			throw new Error("Workspace paths must not contain unresolved parent segments");
		}
		const targetPath = normalizePath(absolutePath);
		if (!isPathWithinRoot(targetPath, workspaceRoot)) {
			throw new Error(
				`Write denied for ${absolutePath}. Main session write tools may only write inside the current workspace: ${workspaceRoot}`,
			);
		}
		await assertNoSymlinkTraversal(targetPath, workspaceRoot);
		if (!strict) return;
		const parts = relative(workspaceRoot, targetPath).split(sep);
		if (parts.some(part => [".git", ".catui", ".codex"].includes(part.toLowerCase()))) {
			throw new Error("Protected workspace metadata");
		}
		const current = await lstat(targetPath).catch(error => {
			if (!isMissingPathError(error)) throw error;
			return undefined;
		});
		if (current && (!current.isFile() || current.nlink !== 1)) {
			throw new Error("Only regular, unlinked files may be updated");
		}
	};
}
