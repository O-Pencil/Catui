/**
 * [WHO]: PendingWork keeps private receipts for frozen Git previews per checkout and session
 * [FROM]: Node crypto, filesystem and path, proper-lockfile, WorktreeManager evidence type
 * [TO]: SubAgentRunner
 * [HERE]: extensions/builtin/subagent/pending-work.ts - durable receipts outside project-controlled reports
 */
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { basename, dirname, join, resolve } from "node:path";
import lockfile from "proper-lockfile";
import type { WorktreeManager } from "../../../core/workspace/index.js";

type Evidence = ReturnType<WorktreeManager["recoveryEvidence"]>;
const runIdPattern = /^[a-f0-9-]{36}$/;
const limit = 2 * 1024 * 1024;

export class PendingWork {
  private readonly root: string;
  private readonly scope: string;
  constructor(agentDir: string, private cwd: string, sessionId: string) {
    this.scope = createHash("sha256").update(JSON.stringify([resolve(cwd), sessionId])).digest("hex");
    this.root = join(agentDir, "pending-work", this.scope);
  }

  private async directory(create: boolean): Promise<void> {
    for (const path of [dirname(this.root), this.root]) {
      if (create) await mkdir(path, { recursive: true, mode: 0o700 });
      if (!(await lstat(path)).isDirectory()) throw new Error("Unsafe recovery directory.");
    }
  }

  private async read(runId: string): Promise<Evidence | undefined> {
    const file = join(this.root, runId + ".json");
    const stat = await lstat(file).catch(error => {
      if (error.code !== "ENOENT") throw error;
    });
    if (!stat) return;
    if (!stat.isFile() || stat.nlink !== 1 || stat.size > limit) throw new Error("Unsafe recovery receipt.");
    const record = JSON.parse(await readFile(file, "utf8"));
    const proof: Evidence = record.proof;
    const patch = basename(proof.patchPath);
    if (record.version !== 1 || record.scope !== this.scope || record.runId !== runId ||
        !new RegExp("^" + runId + "(-[a-f0-9-]{36})?\\.patch$").test(patch) ||
        proof.patchPath !== resolve(this.cwd, ".catui", "subagent-runs", patch) ||
        typeof proof.worktree !== "string" || !Array.isArray(proof.pending) || !Array.isArray(proof.applied)) {
      throw new Error("Invalid recovery receipt. Inspect the worktree manually.");
    }
    return proof;
  }

  async list() {
    const entries: Array<{ runId: string; proof: Evidence }> = [];
    try {
      await this.directory(false);
      for (const name of await readdir(this.root)) {
        const runId = name.slice(0, -5);
        if (!name.endsWith(".json") || !runIdPattern.test(runId)) continue;
        const proof = await this.read(runId).catch(() => undefined);
        if (proof) entries.push({ runId, proof });
      }
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    return entries;
  }

  /** Re-check the exact evidence after locking, including on stale task actions from another terminal. */
  async update(runId: string, expected: Evidence | undefined, action: () => Promise<Evidence | undefined>) {
    if (!runIdPattern.test(runId)) throw new Error("Invalid run ID.");
    await this.directory(true);
    const file = join(this.root, runId + ".json");
    const release = await lockfile.lock(file, { realpath: false, stale: 30000 });
    const tmp = file + "." + randomUUID();
    try {
      if (JSON.stringify(await this.read(runId)) !== JSON.stringify(expected)) {
        throw new Error("The saved preview changed. Refresh /tasks before continuing.");
      }
      const proof = await action();
      if (!proof) return await rm(file, { force: true });
      const data = JSON.stringify({ version: 1, scope: this.scope, runId, proof });
      if (Buffer.byteLength(data) > limit) throw new Error("The recovery receipt is too large.");
      await writeFile(tmp, data, { mode: 0o600, flag: "wx" });
      await rename(tmp, file);
    } finally {
      await rm(tmp, { force: true }).catch(() => {});
      await release();
    }
  }
}
