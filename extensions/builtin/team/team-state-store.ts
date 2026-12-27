/**
 * [WHO]: TeamStateStore, teamProject, workspaceIdentity and listLegacyTeammates
 * [FROM]: Node filesystem, crypto and path, config agent directory and team-types
 * [TO]: TeamRuntime and the team extension entry
 * [HERE]: extensions/builtin/team/team-state-store.ts - project identity and team persistence
 */

import { lstat, mkdir, readFile, readdir, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { existsSync, realpathSync, statSync } from "node:fs";
import { createHash, randomUUID } from "node:crypto";
import { getAgentDir } from "../../../config.js";
import type { PersistedTeammate, TeammateIdentity, TeammateRole } from "./team-types.js";

/** Old records have no dependable project binding. Return only safe identity fields for local review. */
export async function listLegacyTeammates(agentDir: string, roles: readonly TeammateRole[]) {
  const directory = join(agentDir, "teams");
  const members: Pick<TeammateIdentity, "id" | "name" | "role">[] = [];
  if (!existsSync(directory) || !(await lstat(directory)).isDirectory()) return members;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (!entry.isFile() || !/^[a-zA-Z0-9_-]{1,64}\.json$/.test(entry.name) || entry.name === "tasks.json") continue;
    try {
      const path = join(directory, entry.name);
      const file = await lstat(path);
      if (!file.isFile() || file.nlink !== 1 || file.size > 16 * 1024 * 1024) continue;
      const record = JSON.parse(await readFile(path, "utf8")) as PersistedTeammate;
      if (record.projectId !== undefined || !record.identity) continue;
      const { id, name, role } = record.identity;
      if (typeof id !== "string" || entry.name !== `${id}.json` || !roles.includes(role)) continue;
      if (typeof name !== "string" || !/^[\p{L}\p{N}][\p{L}\p{N}_.-]{0,63}$/u.test(name)) continue;
      members.push({ id, name, role });
    } catch {
      // A damaged or unreadable record must not prevent review of the other identities.
    }
  }
  return members;
}

export function workspaceIdentity(path: string): string {
  const real = realpathSync(path);
  const { dev, ino } = statSync(real, { bigint: true });
  return createHash("sha256").update(JSON.stringify([real, String(dev), String(ino)])).digest("hex");
}

/** A linked Git worktree is a separate checkout. Without Git the exact folder is the project. */
export function teamProject(cwd: string) {
  const path = realpathSync(cwd);
  let root = path;
  while (!existsSync(join(root, ".git"))) {
    const parent = dirname(root);
    if (root === parent) {
      root = path;
      break;
    }
    root = parent;
  }
  return { root, id: workspaceIdentity(root) };
}

export class TeamStateStore {
  private readonly dir: string;

  constructor(readonly project: ReturnType<typeof teamProject>, storageDir?: string) {
    this.dir = join(storageDir ?? join(getAgentDir(), "teams"), "projects", project.id);
  }

  assertProject(cwd: string): void {
    if (teamProject(cwd).id !== this.project.id) {
      throw new Error("The team belongs to a different checkout. Reopen the team from its original project.");
    }
  }

  assertWorkspace(state: PersistedTeammate): void {
    if (!state.worktreePath) return this.assertProject(state.cwd);
    if (state.worktreePath !== state.cwd || workspaceIdentity(state.cwd) !== state.workspaceIdentity) {
      throw new Error("Teammate workspace was moved or replaced. Create a new teammate.");
    }
  }

  /** Absolute storage directory for teammates. */
  get directory(): string {
    return this.dir;
  }

  private fileFor(id: string): string {
    return join(this.dir, `${id}.json`);
  }

  private async ensureDir(): Promise<void> {
    await mkdir(this.dir, { recursive: true });
  }

  /** Load all persisted teammates. Skips corrupt files. */
  async loadAll(): Promise<PersistedTeammate[]> {
    await this.ensureDir();
    let entries: string[];
    try {
      entries = await readdir(this.dir);
    } catch {
      return [];
    }
    const out: PersistedTeammate[] = [];
    for (const entry of entries) {
      if (!entry.endsWith(".json")) continue;
      try {
        const raw = await readFile(join(this.dir, entry), "utf-8");
        const parsed = JSON.parse(raw) as PersistedTeammate;
        if (parsed?.projectId === this.project.id && parsed.identity?.id && entry === `${parsed.identity.id}.json`) {
          this.assertWorkspace(parsed);
          out.push(parsed);
        }
      } catch {
        // Skip corrupt files; don't crash restore.
      }
    }
    return out;
  }

  /** Save (overwrite) one teammate record. */
  async save(state: PersistedTeammate): Promise<void> {
    if (state.projectId !== this.project.id) throw new Error("Team project mismatch");
    await this.ensureDir();
    const body = `${JSON.stringify(state, null, 2)}\n`;
    const path = this.fileFor(state.identity.id);
    const temporary = `${path}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, body, { encoding: "utf8", flag: "wx", mode: 0o600 });
      await rename(temporary, path);
    } finally {
      await rm(temporary, { force: true }).catch(() => {});
    }
  }

  /** Remove a teammate's persisted file. No-op if missing. */
  async remove(id: string): Promise<void> {
    try {
      await rm(this.fileFor(id), { force: true });
    } catch {
      // ignore
    }
  }
}
