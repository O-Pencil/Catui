/**
 * [WHO]: Seals a Git preview and validates the retained checkout and partial writes before re-previewing
 * [FROM]: Node filesystem, Git and hashing, file transactions and worktree change capture
 * [TO]: WorktreeManager
 * [HERE]: core/workspace/worktree-recovery.ts - validation of persisted evidence, no project writes
 */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, readFile, realpath } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, dirname } from "node:path";
import { createWorkspaceWriteGuard } from "../tools/write-guard.js";
import { fileTransactions as files, type FileChange, type FileImage } from "./file-transactions.js";
import { collectChanges, mergeAgainstTarget, type Base } from "./worktree-changes.js";

function hash(data: Buffer | string): string {
  return createHash("sha256").update(data).digest("hex");
}

export function fingerprint(image: FileImage): string {
  return image ? image.mode + ":" + hash(image.data) : "absent";
}

function sourceDigest(changes: FileChange[]): string {
  return hash(JSON.stringify(changes.map(({ path, before, after }) => [path, fingerprint(before), fingerprint(after)])));
}

export function sealPreview(worktree: string, base: Base & { sourceIdentity: string }, preview: {
  patch: { path: string; bytes: Buffer };
  source: FileChange[];
  changes: FileChange[];
  applied: Map<string, string>;
}) {
  if (!("commit" in base)) throw new Error("Snapshot previews require manual recovery.");
  return {
    canonical: base.canonical, identity: base.identity, commit: base.commit,
    worktree, sourceIdentity: base.sourceIdentity, sourceDigest: sourceDigest(preview.source),
    patchDigest: hash(preview.patch.bytes), patchPath: preview.patch.path,
    pending: preview.changes.map(change => change.path), applied: [...preview.applied],
  };
}

type Evidence = ReturnType<typeof sealPreview>;

function git(cwd: string, ...args: string[]): string {
  return execFileSync("git", ["--no-replace-objects", ...args], {
    cwd, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"],
  }).replace(/\n$/, "");
}

export async function restorePreview(cwd: string, proof: Evidence) {
  const target = await files.project(cwd);
  if (target.identity !== proof.identity || target.canonical !== proof.canonical ||
      !/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(proof.commit)) {
    throw new Error("Recovery requires the original Git checkout and baseline.");
  }
  const { worktree, patchPath } = proof;
  if (!/^catui-worktree-[0-9a-f-]{36}$/.test(basename(worktree)) ||
      await realpath(dirname(worktree)) !== await realpath(tmpdir()) || !(await lstat(worktree)).isDirectory()) {
    throw new Error("Unrecognized recovery workspace.");
  }
  const sourceRoot = await files.project(worktree);
  const registered = git(cwd, "worktree", "list", "--porcelain", "-z").split("\0");
  if (sourceRoot.identity !== proof.sourceIdentity || !registered.includes("worktree " + sourceRoot.canonical) ||
      await realpath(git(cwd, "rev-parse", "--show-toplevel")) !== target.canonical ||
      await realpath(git(worktree, "rev-parse", "--show-toplevel")) !== sourceRoot.canonical ||
      await realpath(git(worktree, "rev-parse", "--path-format=absolute", "--git-common-dir")) !==
        await realpath(git(cwd, "rev-parse", "--path-format=absolute", "--git-common-dir"))) {
    throw new Error("The retained Git worktree is no longer registered with this checkout.");
  }
  await createWorkspaceWriteGuard(cwd)(patchPath);
  const stat = await lstat(patchPath);
  if (!stat.isFile() || stat.nlink !== 1 || hash(await readFile(patchPath)) !== proof.patchDigest) {
    throw new Error("The saved patch changed. Inspect the worktree manually.");
  }
  const base = { ...target, sourceIdentity: sourceRoot.identity, commit: proof.commit };
  const source = await collectChanges(worktree, base);
  if (sourceDigest(source) !== proof.sourceDigest) throw new Error("The isolated files changed since the saved preview.");
  const pending = new Set(proof.pending);
  const applied = new Map(proof.applied);
  const paths = new Set(source.map(change => change.path));
  if (!pending.size || pending.size !== proof.pending.length || applied.size !== proof.applied.length ||
      [...pending].some(path => !paths.has(path) || applied.has(path))) {
    throw new Error("Invalid pending file list in saved preview.");
  }
  for (const [path, digest] of applied) {
    if (!paths.has(path) || fingerprint(await files.capture(cwd, path)) !== digest) {
      throw new Error(`A previously applied file changed: ${path}. Inspect the worktree manually.`);
    }
  }
  const changes = await mergeAgainstTarget(base, source.filter(change => pending.has(change.path)));
  if (!changes.length) throw new Error("No changes remain to apply. Inspect the retained workspace.");
  return { base, source, changes, applied };
}
