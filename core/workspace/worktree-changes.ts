/**
 * [WHO]: Captures Git and snapshot baselines, checks changes, previews three-way text merges and renders binary-safe patches
 * [FROM]: Node filesystem and git, diff for portable fallback, local file transactions
 * [TO]: WorktreeManager
 * [HERE]: core/workspace/worktree-changes.ts - describes exactly the files eligible for write-back
 */
import { isUtf8 } from "node:buffer";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmod, mkdir, mkdtemp, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { createTwoFilesPatch } from "diff";
import { fileTransactions as files, type FileChange, type FileImage, type WorkspaceIdentity } from "./file-transactions.js";

type Snapshot = Map<string, FileImage>;
export type Base = WorkspaceIdentity & ({ commit: string } | { snapshot: Snapshot });
const maxBuffer = 128 * 1024 * 1024;
const metadata = new Set([".git", ".catui", ".codex"]);
export function skipSnapshot(name: string): boolean {
  return metadata.has(name) || name === "node_modules" || name === "dist";
}

export async function collectSnapshot(root: string): Promise<Snapshot> {
  const snapshot: Snapshot = new Map();
  async function visit(dir: string) {
    for (const item of await readdir(join(root, dir), { withFileTypes: true })) {
      if (skipSnapshot(item.name)) continue;
      const name = dir ? `${dir}/${item.name}` : item.name;
      if (item.isDirectory()) await visit(name);
      else snapshot.set(name, await files.capture(root, name));
    }
  }
  await visit("");
  return snapshot;
}

function git(cwd: string, args: string[]): Buffer {
  return execFileSync("git", ["--no-replace-objects", ...args], { cwd, maxBuffer, stdio: ["ignore", "pipe", "pipe"] });
}

function changedNames(cwd: string, args: string[]): string[] {
  return new TextDecoder("utf8", { fatal: true, ignoreBOM: true })
    .decode(git(cwd, args)).split("\0").filter(Boolean);
}

/** On-demand only. A dirty path does not establish who changed it or when. */
export function dirtyPaths(cwd: string): string[] | undefined {
  try {
    const prefix = git(cwd, ["rev-parse", "--show-prefix"]).toString("utf8").replace(/\n$/, "");
    return changedNames(cwd, ["--no-optional-locks", "status", "--porcelain=v1", "--no-renames",
      "--untracked-files=all", "--ignore-submodules=all", "-z", "--", "."])
      .map(row => row.slice(3)).filter(path => path.startsWith(prefix))
      .map(path => path.slice(prefix.length)).filter(path => !path.split("/").some(name => metadata.has(name)));
  } catch {
    return undefined;
  }
}

async function gitChanges(root: string, base: string): Promise<FileChange[]> {
  const changed = changedNames(root, ["diff", "--no-ext-diff", "--no-renames", "--name-only", "-z", base, "--"]);
  const added = changedNames(root, ["ls-files", "--others", "--exclude-standard", "-z"])
    .filter(file => !file.split("/").some(name => metadata.has(name)));
  const result: FileChange[] = [];
  for (const path of [...new Set([...changed, ...added])].sort()) {
    const after = await files.capture(root, path);
    const entry = git(root, ["ls-tree", "-z", base, "--", `:(literal)${path}`]).toString("utf8");
    const [mode, type, object] = entry.split("\t")[0].split(" ");
    if (entry && (type !== "blob" || !["100644", "100755"].includes(mode))) {
      throw new Error(`Unsupported file type in Git baseline: ${path}`);
    }
    const before = entry ? {
      data: git(root, ["cat-file", "blob", object]),
      mode: mode === "100755" ? 0o755 : 0o644,
    } : null;
    if (!files.equal(before, after)) result.push({ path, before, after });
  }
  return result;
}

export async function collectChanges(root: string, base: Base): Promise<FileChange[]> {
  if ("commit" in base) return gitChanges(root, base.commit);
  const current = await collectSnapshot(root);
  const changes: FileChange[] = [];
  for (const path of [...new Set([...base.snapshot.keys(), ...current.keys()])].sort()) {
    const before = base.snapshot.get(path) ?? null;
    const after = current.get(path) ?? null;
    if (!files.equal(before, after)) changes.push({ path, before, after });
  }
  return changes;
}

export function verifySource(expected: FileChange[], observed: FileChange[]): void {
  if (expected.length !== observed.length || expected.some(({ path, before, after }, index) =>
    path !== observed[index].path || !files.equal(before, observed[index].before) ||
    !files.equal(after, observed[index].after))) {
    throw new Error("Isolated files changed after review. Write-back cancelled. Inspect the retained workspace.");
  }
}

export async function prepareTarget(base: Base, changes: FileChange[]): Promise<FileChange[]> {
  if (!("commit" in base)) return changes;
  const staged = new Set(changedNames(base.cwd, ["diff", "--cached", "--no-ext-diff", "--no-renames",
    "--name-only", "-z", base.commit, "--"]));
  const prepared: FileChange[] = [];
  for (const change of changes) {
    if (staged.has(change.path)) throw new Error(`Conflict with index or newer commit in ${change.path}`);
    const target = await files.capture(base.cwd, change.path);
    if (target && change.before && target.data.equals(change.before.data) &&
        Boolean(target.mode & 0o100) === Boolean(change.before.mode & 0o100)) {
      // Git tracks executability, not local access restrictions. Preserve the latter.
      const mode = !change.after || Boolean(change.before.mode & 0o100) === Boolean(change.after.mode & 0o100)
        ? target.mode : change.after.mode & 0o100 ? target.mode | ((target.mode & 0o444) >> 2) : target.mode & ~0o111;
      const after = change.after && { data: change.after.data, mode };
      prepared.push({ path: change.path, before: target, after });
    } else prepared.push(change);
  }
  return prepared;
}

function portablePatch(changes: FileChange[]): string {
  return changes.map(({ path, before, after }) => {
    const id = (image: FileImage) => image ? createHash("sha256").update(image.data).digest("hex") : "absent";
    const header = `diff --git a/${path} b/${path}\n${before?.mode.toString(8) ?? "-"} -> ${after?.mode.toString(8) ?? "-"}\n`;
    if ([before, after].some(image => image && (image.data.includes(0) || !isUtf8(image.data)))) {
      return `${header}Binary files differ (SHA-256 ${id(before)} -> ${id(after)})\n`;
    }
    return header + createTwoFilesPatch(before ? `a/${path}` : "/dev/null", after ? `b/${path}` : "/dev/null",
      before?.data.toString() ?? "", after?.data.toString() ?? "");
  }).join("");
}

/** Explicit user-requested merge preview. Exit code 1 from merge-file means conflicts. */
export async function mergeAgainstTarget(base: Base, source: FileChange[]): Promise<FileChange[]> {
  const result: FileChange[] = [];
  const root = await mkdtemp(join(tmpdir(), "catui-merge-"));
  try {
    for (const change of await prepareTarget(base, source)) {
      const { path, before, after } = change;
      const current = await files.capture(base.cwd, path);
      if (files.equal(current, before)) {
        result.push(change);
        continue;
      }
      if (files.equal(current, after)) continue;
      if (!current || !before || !after || current.mode !== before.mode || after.mode !== before.mode ||
          [current, before, after].some(image => image.data.includes(0) || !isUtf8(image.data))) {
        throw new Error(`Cannot automatically merge ${path}. Resolve this conflict manually.`);
      }
      await writeFile(join(root, "current"), current.data);
      await writeFile(join(root, "original"), before.data);
      await writeFile(join(root, "proposed"), after.data);
      try {
        const data = git(root, ["merge-file", "-p", "--", "current", "original", "proposed"]);
        if (!data.equals(current.data)) result.push({ path, before: current, after: { data, mode: current.mode } });
      } catch {
        throw new Error(`Cannot automatically merge ${path}. Overlapping edits or unsupported file.`);
      }
    }
    return result;
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}

export async function renderPatch(changes: FileChange[]): Promise<Buffer> {
  if (!changes.length) return Buffer.alloc(0);
  const root = await mkdtemp(join(tmpdir(), "catui-preview-"));
  try {
    for (const side of ["a", "b"]) {
      await mkdir(join(root, side));
      for (const change of changes) {
        const image = side === "a" ? change.before : change.after;
        if (!image) continue;
        const dest = join(root, side, change.path);
        await mkdir(dirname(dest), { recursive: true });
        await writeFile(dest, image.data, { flag: "wx" });
        await chmod(dest, image.mode);
      }
    }
    try {
      git(root, ["diff", "--no-index", "--no-prefix", "--no-renames", "--no-ext-diff", "--no-textconv",
        "--binary", "--", "a", "b"]);
    } catch (error) {
      // git diff --no-index returns 1 for a successful difference.
      const failure = error as { status?: number; stdout?: Buffer; code?: string };
      if (failure.code === "ENOENT") return Buffer.from(portablePatch(changes));
      if (failure.status !== 1 || !failure.stdout?.length) throw error;
      const patch = failure.stdout.toString("utf8");
      if ((patch.match(/^diff --git /gm) ?? []).length === changes.length) return failure.stdout;
    }
    // Git suppresses non-executable permission changes.
    return Buffer.from(portablePatch(changes));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
}
