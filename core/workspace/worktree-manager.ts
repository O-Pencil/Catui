/**
 * [WHO]: WorktreeManager class - isolated workspaces, frozen previews and conflict-checked write-back
 * [FROM]: Depends on node filesystem and git, file-transactions, worktree-changes and worktree-recovery
 * [TO]: Consumed by ./index.ts, core/sub-agent/*, extensions/builtin/subagent/*, extensions/builtin/team/*
 * [HERE]: core/workspace/worktree-manager.ts - workspace management for SubAgents
 */

import { execFileSync } from "node:child_process";
import { cp, lstat, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname, join, relative, resolve } from "node:path";
import { createWorkspaceWriteGuard } from "../tools/write-guard.js";
import { fileTransactions, type FileChange } from "./file-transactions.js";
import { fingerprint, restorePreview, sealPreview } from "./worktree-recovery.js";
import { collectChanges, collectSnapshot, dirtyPaths, mergeAgainstTarget, prepareTarget, renderPatch, skipSnapshot, verifySource, type Base } from "./worktree-changes.js";

export interface WorkspacePath {
  /** Absolute path to the workspace */
  readonly path: string;
  /** Type of workspace */
  readonly type: "temp" | "worktree";
}

export interface WorkspaceChange {
  path: string;
  status: "added" | "modified" | "deleted";
}

const { project } = fileTransactions;

interface Preview {
  source: FileChange[];
  changes: FileChange[];
  patch: { path: string; bytes: Buffer };
  applied: Map<string, string>;
}

/**
 * Manager for creating and disposing workspaces for SubAgents.
 * Provides temporary directories and git worktrees.
 */
export class WorktreeManager {
  private tempDirs: Set<string> = new Set();
  private worktrees: Map<string, string> = new Map(); // workspacePath -> originalCwd
  private bases = new Map<string, Base & { sourceIdentity: string }>();
  private previews = new Map<string, Preview>();
  readonly files = { ...fileTransactions, dirtyPaths };

  /**
   * Create a temporary workspace.
   * Copies seed files to a new temp directory.
   * @param seedFiles Files to copy to the temp workspace
   * @param prefix Prefix for the temp directory name
   */
  async createTempWorkspace(
    seedFiles: string[] = [],
    prefix = "catui-subagent",
    sourceCwd = process.cwd(),
  ): Promise<WorkspacePath> {
    if (/[\\/]/.test(prefix)) throw new Error("Invalid temporary directory prefix.");
    const dirName = `${prefix}-${crypto.randomUUID()}`;
    const workspacePath = join(tmpdir(), dirName);

    await mkdir(workspacePath, { mode: 0o700 });
    this.tempDirs.add(workspacePath);

    // Copy seed files
    for (const seedFile of seedFiles) {
      try {
        const absoluteSeedFile = resolve(sourceCwd, seedFile);
        const relativeSeedPath = relative(sourceCwd, absoluteSeedFile);
        const targetPath = relativeSeedPath && !relativeSeedPath.startsWith("..")
          ? relativeSeedPath
          : basename(absoluteSeedFile);
        const destPath = join(workspacePath, targetPath);
        await mkdir(dirname(destPath), { recursive: true });
        await cp(absoluteSeedFile, destPath, { recursive: true });
      } catch {
        // Ignore errors copying individual files
      }
    }

    return {
      path: workspacePath,
      type: "temp",
    };
  }

  /**
   * Create a temporary snapshot workspace by copying the current project tree.
   * Used as a fallback when git worktree is unavailable.
   */
  async createSnapshotWorkspace(sourceCwd: string, prefix = "catui-subagent-snapshot"): Promise<WorkspacePath> {
    const workspace = await this.createTempWorkspace([], prefix, sourceCwd);
    try {
      const origin = await project(sourceCwd);
      await cp(sourceCwd, workspace.path, {
        recursive: true,
        filter: (src) => src === sourceCwd || !skipSnapshot(basename(src)),
      });
      const sourceIdentity = (await project(workspace.path)).identity;
      this.bases.set(workspace.path, { ...origin, sourceIdentity, snapshot: await collectSnapshot(workspace.path) });
      return workspace;
    } catch (error) {
      await this.dispose(workspace);
      throw error;
    }
  }

  /**
   * Create a git worktree for the given branch.
   * @param branch Branch name for the worktree
   * @param cwd Working directory for git operations
   */
  async createGitWorktree(branch?: string, cwd?: string): Promise<WorkspacePath> {
    const sourceCwd = cwd ?? process.cwd();
    const workspacePath = join(tmpdir(), `catui-worktree-${crypto.randomUUID()}`);

    let created = false;
    try {
      const origin = await project(sourceCwd);
      const cwd = origin.canonical;
      const gitRoot = execFileSync("git", ["rev-parse", "--show-toplevel"], {
        cwd, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8",
      }).trim();
      // A worktree always checks out the entire repository. Never map its root onto a subdirectory.
      if (cwd !== await realpath(gitRoot)) return this.createSnapshotWorkspace(sourceCwd);
      const commit = execFileSync("git", ["rev-parse", "--verify", "HEAD"], {
        cwd, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8",
      }).trim();
      const args = branch
        ? ["worktree", "add", "-b", branch, workspacePath]
        : ["worktree", "add", "--detach", workspacePath];
      await mkdir(workspacePath, { mode: 0o700 });
      created = true;
      execFileSync("git", [...args, commit], { cwd, stdio: "ignore" });
      const sourceIdentity = (await project(workspacePath)).identity;
      this.bases.set(workspacePath, { ...origin, sourceIdentity, commit });
      this.worktrees.set(workspacePath, sourceCwd);
      return {
        path: workspacePath,
        type: "worktree",
      };
    } catch {
      if (created) await rm(workspacePath, { recursive: true, force: true }).catch(() => {});
      return this.createSnapshotWorkspace(sourceCwd);
    }
  }

  /**
   * List changed files inside a workspace.
   */
  async listChangedFiles(workspace: WorkspacePath): Promise<string[]> {
    const changes = await this.listChanges(workspace);
    return changes.map((change) => change.path);
  }

  private async base(workspace: WorkspacePath): Promise<Base> {
    const base = this.bases.get(workspace.path);
    if (!base) throw new Error("Missing workspace baseline. Cannot safely write back changes.");
    if (!(await lstat(workspace.path)).isDirectory() || (await project(workspace.path)).identity !== base.sourceIdentity) {
      throw new Error("The isolated workspace was replaced. Inspect it manually.");
    }
    return base;
  }

  private describe(changes: FileChange[]): WorkspaceChange[] {
    return changes.map(({ path, before, after }) => ({
      path, status: !before ? "added" : !after ? "deleted" : "modified",
    }));
  }

  async listChanges(workspace: WorkspacePath): Promise<WorkspaceChange[]> {
    const changes = await collectChanges(workspace.path, await this.base(workspace));
    return this.describe(changes);
  }

  async writePatch(workspace: WorkspacePath, outputPath: string): Promise<boolean> {
    const base = await this.base(workspace);
    this.previews.delete(workspace.path);
    const changes = await collectChanges(workspace.path, base);
    if (!changes.length) return false;
    await this.publishPreview(workspace, outputPath, changes, changes);
    return true;
  }

  private async publishPreview(workspace: WorkspacePath, outputPath: string, source: FileChange[], changes: FileChange[],
      applied = new Map<string, string>()) {
    const base = await this.base(workspace);
    const bytes = await renderPatch(changes);
    await this.files.verify(base);
    const path = resolve(outputPath);
    await createWorkspaceWriteGuard(base.cwd)(path);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, bytes, { flag: "wx", mode: 0o600 });
    this.previews.set(workspace.path, { source, changes, patch: { path, bytes }, applied });
  }

  /** Only a frozen Git preview has a reproducible baseline after process exit. */
  recoveryEvidence(workspace: WorkspacePath) {
    const base = this.bases.get(workspace.path);
    if (!base || workspace.type !== "worktree") throw new Error("No Git preview to recover.");
    return sealPreview(workspace.path, base, this.preview(workspace));
  }

  async recoverGitPreview(proof: ReturnType<typeof sealPreview>, cwd: string, outputPath: string): Promise<WorkspacePath> {
    const workspace: WorkspacePath = { type: "worktree", path: proof.worktree };
    const { base, source, changes, applied } = await restorePreview(cwd, proof);
    if (this.bases.has(workspace.path)) throw new Error("That worktree already has a live preview.");
    this.bases.set(workspace.path, base);
    try {
      await this.publishPreview(workspace, outputPath, source, changes, applied);
      this.worktrees.set(workspace.path, cwd);
      return workspace;
    } catch (error) {
      this.detach(workspace);
      throw error;
    }
  }

  reviewedFiles(workspace: WorkspacePath): string[] {
    return (this.previews.get(workspace.path)?.changes ?? []).map(change => change.path);
  }

  private preview(workspace: WorkspacePath): Preview {
    const preview = this.previews.get(workspace.path);
    if (!preview?.patch) throw new Error("No reviewed patch. Inspect the isolated workspace before applying.");
    return preview;
  }

  private async verifiedPreview(workspace: WorkspacePath, targetCwd: string) {
    const base = await this.base(workspace);
    await this.files.verify(base, targetCwd);
    const preview = this.preview(workspace);
    await createWorkspaceWriteGuard(base.cwd)(preview.patch.path);
    if (!preview.patch.bytes.equals(await readFile(preview.patch.path))) {
      throw new Error("Patch changed after review. Inspect the retained workspace.");
    }
    verifySource(preview.source, await collectChanges(workspace.path, base));
    return { base, preview };
  }

  async mergePreview(workspace: WorkspacePath, targetCwd: string, outputPath: string): Promise<void> {
    const { base, preview } = await this.verifiedPreview(workspace, targetCwd);
    const remaining = new Set(preview.changes.map(change => change.path));
    const changes = await mergeAgainstTarget(base, preview.source.filter(change => remaining.has(change.path)));
    if (!changes.length) throw new Error("No changes remain to merge. The workspace is retained.");
    await this.publishPreview(workspace, outputPath, preview.source, changes, preview.applied);
  }

  async applyChanges(workspace: WorkspacePath, targetCwd: string, selected?: string): Promise<WorkspaceChange[]> {
    const base = await this.base(workspace);
    const preview = this.preview(workspace);
    const selectedChanges = preview.changes.filter(change => selected === undefined || change.path === selected);
    if (!selectedChanges.length) throw new Error("No pending change matches that exact path.");
    const prepared = await this.files.apply(base.cwd, selectedChanges, base, async changes => {
      const current = await this.verifiedPreview(workspace, targetCwd);
      if (current.preview !== preview || changes.some(change => !preview.changes.includes(change))) {
        throw new Error("Pending changes changed while waiting for the workspace lock. Review before applying.");
      }
      return prepareTarget(base, changes);
    });
    preview.changes = preview.changes.filter(change => !selectedChanges.includes(change));
    for (const change of prepared) preview.applied.set(change.path, fingerprint(change.after));
    if (!preview.changes.length) this.previews.delete(workspace.path);
    return this.describe(prepared);
  }

  /** Give up the live preview and leave the working copy available for manual inspection. */
  detach(workspace: WorkspacePath): void {
    this.previews.delete(workspace.path);
    this.bases.delete(workspace.path);
    this.tempDirs.delete(workspace.path);
    this.worktrees.delete(workspace.path);
  }

  /**
   * Dispose of a workspace.
   * Removes temp directories and worktrees.
   * @param workspace The workspace to dispose
   */
  async dispose(workspace: WorkspacePath): Promise<void> {
    // A recovered teammate may be disposed by a fresh manager. Never accept arbitrary persisted paths.
    const managed = this.tempDirs.has(workspace.path) || this.worktrees.has(workspace.path);
    if (!managed && (!/^catui-(worktree|subagent-snapshot|subagent)-[0-9a-f-]{36}$/.test(basename(workspace.path)) ||
        await realpath(dirname(workspace.path)) !== await realpath(tmpdir()))) {
      throw new Error("Refusing to remove an unrecognized workspace.");
    }
    const entry = await lstat(workspace.path).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (entry && this.bases.has(workspace.path)) await this.base(workspace);
    if (entry && !entry.isDirectory()) throw new Error("Refusing to remove a replaced workspace.");
    this.previews.delete(workspace.path);
    this.bases.delete(workspace.path);
    if (workspace.type === "temp") {
      try {
        await rm(workspace.path, { recursive: true, force: true });
      } catch {
        // Ignore errors during cleanup
      }
      this.tempDirs.delete(workspace.path);
    } else if (workspace.type === "worktree") {
      const originalCwd = this.worktrees.get(workspace.path) ?? this.resolveWorktreeOwner(workspace.path);
      if (originalCwd) {
        // Try to remove the git worktree first
        try {
          execFileSync("git", ["worktree", "remove", "--force", workspace.path], {
            cwd: originalCwd,
            stdio: "ignore",
          });
        } catch {
          // Ignore errors
        }
        this.worktrees.delete(workspace.path);
      }

      // Then remove the directory
      try {
        await rm(workspace.path, { recursive: true, force: true });
      } catch {
        // Ignore errors during cleanup
      }
    }
  }

  /**
   * Get all active temp directories.
   */
  getActiveTempDirs(): string[] {
    return Array.from(this.tempDirs);
  }

  /**
   * Clean up all temp directories.
   */
  async disposeAll(): Promise<void> {
    await Promise.all([
      ...Array.from(this.tempDirs, path => this.dispose({ path, type: "temp" })),
      ...Array.from(this.worktrees.keys(), path => this.dispose({ path, type: "worktree" })),
    ]);
  }

  private resolveWorktreeOwner(workspacePath: string): string | undefined {
    try {
      const commonDir = execFileSync(
        "git",
        ["rev-parse", "--path-format=absolute", "--git-common-dir"],
        {
          cwd: workspacePath,
          encoding: "utf-8",
          stdio: ["ignore", "pipe", "ignore"],
        },
      ).trim();

      return commonDir ? dirname(commonDir) : undefined;
    } catch {
      return undefined;
    }
  }

}

/**
 * Default global worktree manager instance.
 */
export const worktreeManager = new WorktreeManager();
