/**
 * [WHO]: WorkspaceIdentity, FileImage, FileChange and locked, reversible file transactions
 * [FROM]: Node filesystem, path, crypto, proper-lockfile, workspace write guard and tool read cache
 * [TO]: WorktreeManager, session edit checkpoints through the SubAgent runner
 * [HERE]: core/workspace/file-transactions.ts - byte-preserving workspace operations
 */
import { randomUUID } from "node:crypto";
import { chmod, link, lstat, mkdir, readFile, realpath, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import lockfile from "proper-lockfile";
import { fileStateCache } from "../tools/file-state-cache.js";
import { matchesFileVersion } from "../tools/edit-diff.js";
import { resolveToCwd } from "../tools/path-utils.js";
import { createWorkspaceWriteGuard } from "../tools/write-guard.js";

export interface WorkspaceIdentity {
  cwd: string;
  canonical: string;
  identity: string;
}

async function project(cwd: string): Promise<WorkspaceIdentity> {
  const canonical = await realpath(cwd);
  const { dev, ino } = await stat(canonical, { bigint: true });
  return { cwd: resolve(cwd), canonical, identity: `${dev}:${ino}` };
}

async function verify(expected: WorkspaceIdentity, targetCwd = expected.cwd): Promise<void> {
  const current = await project(expected.cwd);
  if (current.canonical !== expected.canonical || current.identity !== expected.identity ||
      (targetCwd !== expected.cwd && await realpath(targetCwd) !== expected.canonical)) {
    throw new Error("Workspace target differs from the original project.");
  }
}

export type FileImage = { data: Buffer; mode: number } | null;
export interface FileChange {
  path: string;
  before: FileImage;
  after: FileImage;
}

function pathIn(root: string, name: string): string {
  const parts = name.split("/");
  if (isAbsolute(name) || name.includes("\\") || /[\x00-\x1f\x7f]/.test(name) ||
      parts.some(part => !part || [".", "..", ".git", ".catui", ".codex"].includes(part.toLowerCase()))) {
    throw new Error(`Unsafe workspace path: ${name}`);
  }
  return join(root, ...parts);
}

function relativeName(root: string, name: string): string {
  const key = relative(root, resolveToCwd(name, root)).split(sep).join("/");
  pathIn(root, key);
  return key;
}

async function capture(root: string, name: string, limit = Infinity): Promise<FileImage> {
  const path = pathIn(root, name);
  await createWorkspaceWriteGuard(root)(path);
  const stat = await lstat(path).catch(error => {
    if (error.code === "ENOENT") return undefined;
    throw error;
  });
  if (!stat) return null;
  if (!stat.isFile() || stat.nlink !== 1 || (stat.mode & 0o7000) || stat.size > limit) {
    throw new Error(`Cannot safely capture ${name} (link, special file, directory, or oversized file)`);
  }
  return { data: await readFile(path), mode: stat.mode & 0o777 };
}

function equal(left: FileImage, right: FileImage): boolean {
  return left === null || right === null ? left === right : left.mode === right.mode && left.data.equals(right.data);
}

async function check(root: string, change: FileChange): Promise<void> {
  if (!equal(await capture(root, change.path), change.before)) {
    throw new Error(`Conflict in ${change.path}. The current file differs from the expected version.`);
  }
}

async function publish(root: string, change: FileChange, verifyLock: () => Promise<void>): Promise<void> {
  const dest = pathIn(root, change.path);
  await check(root, change);
  await verifyLock();
  if (!change.after) {
    if (change.before) await unlink(dest);
  } else {
    await mkdir(dirname(dest), { recursive: true });
    const temp = join(dirname(dest), `.catui-${randomUUID()}.tmp`);
    await writeFile(temp, change.after.data, { mode: 0o600, flag: "wx" });
    try {
      await chmod(temp, change.after.mode);
      await check(root, change);
      await verifyLock();
      // For creations, publish with exclusive semantics even if another writer won the race.
      if (change.before) await rename(temp, dest);
      else await link(temp, dest);
    } finally {
      await unlink(temp).catch(() => {});
    }
  }
  fileStateCache.delete(dest);
}

async function commit(root: string, changes: FileChange[], verifyLock: () => Promise<void>): Promise<void> {
  const paths = new Set<string>();
  for (const change of changes) {
    const key = change.path.normalize("NFC").toLowerCase();
    if (paths.has(key)) throw new Error(`Conflicting workspace paths: ${change.path}`);
    paths.add(key);
    await check(root, change);
  }
  const applied: FileChange[] = [];
  try {
    for (const change of changes) {
      await publish(root, change, verifyLock);
      applied.push(change);
    }
  } catch (error) {
    const conflicts: string[] = [];
    for (const change of applied.reverse()) {
      try {
        await publish(root, { path: change.path, before: change.after, after: change.before }, verifyLock);
      } catch {
        conflicts.push(change.path);
      }
    }
    if (conflicts.length) throw new Error(`Incomplete rollback. Inspect ${conflicts.join(", ")}. ${error}`);
    throw error;
  }
}

/** Use a workspace lock shared by undo and isolated apply, independent of the session or agent directory. */
async function apply(root: string, changes: FileChange[], expected?: WorkspaceIdentity,
  prepare?: (changes: FileChange[]) => Promise<FileChange[]>): Promise<FileChange[]> {
  const origin = expected ?? await project(root);
  await verify(origin, root);
  const directory = join(origin.canonical, ".catui");
  const lock = join(directory, "workspace-write-" + origin.identity.replace(":", "-"));
  await createWorkspaceWriteGuard(origin.canonical)(lock + ".lock");
  await mkdir(directory, { recursive: true, mode: 0o700 });
  let compromised: Error | undefined;
  const release = await lockfile.lock(lock, {
    realpath: false, stale: 30000, update: 5000, retries: { retries: 7, minTimeout: 20, maxTimeout: 250 },
    onCompromised: error => { compromised = error; },
  });
  const verifyLock = async () => {
    await verify(origin, root);
    if (compromised) throw compromised;
  };
  try {
    await verifyLock();
    const prepared = prepare ? await prepare(changes) : changes;
    await verifyLock();
    await commit(root, prepared, verifyLock);
    return prepared;
  } finally {
    await release();
  }
}

export const fileTransactions = { project, verify, relativeName, capture, equal, apply, matchesFileVersion };
