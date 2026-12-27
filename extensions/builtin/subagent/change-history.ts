/**
 * [WHO]: ChangeHistory binds local edit/write receipts, diffs and restores to one workspace identity
 * [FROM]: Node filesystem, crypto, diff, proper-lockfile, SubAgentRunner's narrow guarded file operations
 * [TO]: Session-local inspection, checkpoint and undo commands in index.ts
 * [HERE]: extensions/builtin/subagent/change-history.ts - private session history, separate from model context
 */
import { isUtf8 } from "node:buffer";
import { createHash, randomUUID } from "node:crypto";
import { lstat, mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { createTwoFilesPatch } from "diff";
import lockfile from "proper-lockfile";
import type { SubAgentRunner } from "./subagent-runner.js";

type Files = SubAgentRunner["files"];
type Project = Awaited<ReturnType<Files["project"]>>;
type Change = Parameters<Files["apply"]>[1][number];
type Image = Change["before"];
type StoredImage = { base64: string; mode: number } | null;
type Entry = { path: string; before: StoredImage; after: StoredImage; undone?: boolean };
type Inspection = { text: string; review: "none" | "ready" | "incomplete" };
type Turn = { id: number; key: string; edits: Entry[]; notes: string[] };
type State = { version: 1; turns: Turn[]; marks: { name: string; turn: number }[] };
type Result = { toolName: string; toolCallId: string; input: Record<string, unknown>; isError: boolean; details?: unknown };

const FILE_LIMIT = 2 * 1024 * 1024;
const HISTORY_LIMIT = 24 * 1024 * 1024;
const LIMITS = "Only captured local edit/write operations are reversible. Shell, MCP and other external effects are excluded.";

function encode(image: Image): StoredImage {
  return image && { base64: image.data.toString("base64"), mode: image.mode };
}
function decode(image: StoredImage): Image {
  if (image === null) return null;
  if (!Number.isInteger(image.mode) || image.mode < 0 || image.mode > 0o777 ||
    typeof image.base64 !== "string") throw new Error("Invalid checkpoint file.");
  return { mode: image.mode, data: Buffer.from(image.base64, "base64") };
}
function render(entry: Entry): string | undefined {
  const before = decode(entry.before);
  const after = decode(entry.after);
  if ([before, after].some(image => image && (image.data.includes(0) || !isUtf8(image.data))) ||
      (before?.data.length ?? 0) + (after?.data.length ?? 0) > 512 * 1024) return undefined;
  return createTwoFilesPatch(before ? `a/${entry.path}` : "/dev/null", after ? `b/${entry.path}` : "/dev/null",
    before?.data.toString() ?? "", after?.data.toString() ?? "", "", "", { timeout: 400 });
}

function summary(turn: Turn): string {
  return `Turn ${turn.id} · ${turn.edits.length} captured · ${turn.edits.filter(e => e.undone).length} undone`;
}

/** Journal only after the built-in tool confirms both images of a local write. */
export class ChangeHistory {
  private key: string = randomUUID();
  private pending = new Map<string, { path: string; before: Image }>();
  private queue: Promise<unknown> = Promise.resolve();
  private origin?: Promise<Project>;
  private memory: State = { version: 1, turns: [], marks: [] };

  constructor(private files: Files, private cwd: string, private agentDir: string,
    private sessionId: string, private persistent: boolean) {}

  private async project(): Promise<Project> {
    const origin = await (this.origin ??= this.files.project(this.cwd));
    await this.files.verify(origin);
    return origin;
  }

  startTurn(): void {
    this.pending.clear();
    this.key = randomUUID();
  }

  async before(tool: string, callId: string, input: Record<string, unknown>): Promise<void> {
    if (tool !== "edit" && tool !== "write") return;
    this.pending.delete(callId);
    try {
      const path = this.files.relativeName(this.cwd, String(input.path ?? input.file_path));
      const origin = await this.project();
      const before = await this.files.capture(this.cwd, path, FILE_LIMIT);
      await this.files.verify(origin);
      this.pending.set(callId, { path, before });
    } catch {
      // Never block tool execution for optional checkpoints. An actual write without a receipt is listed.
    }
  }

  async after(result: Result): Promise<void> {
    const { toolCallId, input, toolName, isError } = result;
    const pending = this.pending.get(toolCallId);
    this.pending.delete(toolCallId);
    const key = this.key;
    let note: string | undefined;
    let change: Change | undefined;
    if (toolName === "bash") {
      const check = /\b(test|vitest|jest|pytest|tsc|build|verify|check|lint)\b/.exec(String(input.command ?? ""))?.[1];
      note = check && !input.run_in_background
        ? `Shell check (${check}) ${isError ? "failed" : "returned successfully"}. Shell changes are untracked.`
        : "Shell effects are untracked.";
    } else if (toolName.startsWith("mcp_")) {
      note = "MCP effects are untracked.";
    } else if (toolName === "write" || toolName === "edit") {
      if (isError) return;
      try {
        const path = this.files.relativeName(this.cwd, String(input.path ?? input.file_path));
        await this.project();
        const after = await this.files.capture(this.cwd, path, FILE_LIMIT);
        if (pending?.path === path && after && (!pending.before || pending.before.mode === after.mode) &&
            this.files.matchesFileVersion(result.details, pending.before?.data, after.data)) {
          if (this.files.equal(pending.before, after)) return;
          change = { path, before: pending.before, after };
        }
      } catch {
        // Unsafe or unavailable paths are never restored.
      }
      if (!change) note = `Skipped ${pending?.path ?? toolName} (unverified write or file over 2 MiB).`;
    } else return;

    await this.withState(true, async state => {
      let turn = state.turns.at(-1);
      if (turn?.key !== key) {
        turn = { id: (turn?.id ?? 0) + 1, key, edits: [], notes: [] };
        state.turns.push(turn);
      }
      if (change) {
        const prior = turn.edits.find(edit => edit.path === change.path);
        if (prior && !this.files.equal(decode(prior.after), change.before)) {
          note = `Skipped ${change.path} (intervening changes).`;
          turn.edits.splice(turn.edits.indexOf(prior), 1);
        } else if (!turn.notes.some(n => n.startsWith(`Skipped ${change.path} (`))) {
          const edit = prior ?? { path: change.path, before: encode(change.before), after: null };
          edit.after = encode(change.after);
          if (!prior) turn.edits.push(edit);
          if (JSON.stringify(turn).length > HISTORY_LIMIT) {
            turn.edits.splice(turn.edits.indexOf(edit), 1);
            note = `Skipped ${change.path} (turn storage limit).`;
          }
        }
      }
      if (note && !turn.notes.includes(note)) turn.notes.push(note);
    });
  }

  async inspect(selector = "", diff = false): Promise<Inspection> {
    return this.withState<Inspection>(false, async state => {
      if (selector === "list") {
        const entries = [...state.turns.map(summary), ...state.marks.map(m => `@${m.name} after turn ${m.turn}`)];
        return { text: [...entries, LIMITS].join("\n"), review: "none" };
      }
      const turn = selector ? state.turns.find(t => String(t.id) === selector) : state.turns.at(-1);
      const lines = [turn ? summary(turn) : "No recorded turn found. Use /changes list to see retained history."];
      const verified = new Set<string>();
      let review: Inspection["review"] = diff && turn?.edits.length ? "ready" : "none";
      for (const edit of turn?.edits ?? []) {
        const now = await this.files.capture(this.cwd, edit.path, FILE_LIMIT).catch(() => undefined);
        const expected = decode(edit.undone ? edit.before : edit.after);
        const drift = now === undefined || !this.files.equal(now, expected);
        if (!drift && !edit.undone) verified.add(edit.path);
        lines.push(`${edit.before ? "M" : "A"}  ${edit.path}${edit.undone ? " [undone]" : ""}${drift ? " [changed since]" : ""}`);
        if (diff) {
          const patch = render(edit);
          if (patch === undefined) review = "incomplete";
          lines.push(patch ?? "Diff omitted (large or binary file).");
        }
      }
      if (!diff) {
        const other = this.files.dirtyPaths(this.cwd)?.filter(path => !verified.has(path));
        if (other?.length) lines.push("Other current Git changes (origin unknown):", ...other.slice(0, 25),
          ...(other.length > 25 ? [`… and ${other.length - 25} more`] : []));
      }
      return { text: [...lines, ...(turn?.notes ?? []), LIMITS].join("\n"), review };
    });
  }

  async checkpoint(name = ""): Promise<string> {
    return this.withState(true, async state => {
      const turn = state.turns.at(-1)?.id ?? 0;
      const label = name || `checkpoint-${turn}`;
      if (!/^[\w.-]{1,60}$/.test(label) || state.marks.some(m => m.name === label)) {
        throw new Error("Pick a unique checkpoint name with up to 60 letters, digits, dots, dashes or underscores.");
      }
      state.marks.push({ name: label, turn });
      state.marks = state.marks.slice(-100);
      return `Saved @${label} after turn ${turn}. Use /undo @${label} to revert later captured edits.\n${LIMITS}`;
    });
  }

  async undo(args: string, confirm: (message: string) => Promise<boolean>): Promise<string> {
    return this.withState(true, async (state, origin) => {
      const selector = args.trim().split(/\s+/, 1)[0];
      const checkpoint = selector.startsWith("@") ? state.marks.find(m => m.name === selector.slice(1)) : undefined;
      if (selector.startsWith("@") && !checkpoint) throw new Error("Unknown or expired checkpoint.");
      const id = Number(selector || state.turns.at(-1)?.id);
      const turns = state.turns.filter(t => checkpoint ? t.id > checkpoint.turn : t.id === id);
      const path = args.trim().slice(selector.length).trimStart();
      const changes = new Map<string, Change>();
      const entries: Entry[] = [];
      for (const turn of turns) {
        for (const edit of turn.edits) {
          if (edit.undone || (path && edit.path !== path)) continue;
          const previous = changes.get(edit.path);
          if (previous && !this.files.equal(previous.before, decode(edit.before))) {
            throw new Error(`Intervening edit in ${edit.path}. Undo cancelled.`);
          }
          changes.set(edit.path, { path: edit.path, before: decode(edit.after),
            after: previous ? previous.after : decode(edit.before) });
          entries.push(edit);
        }
      }
      if (!entries.length) throw new Error("No captured changes selected. Try /changes list or /undo <turn> [path].");
      if (!await confirm([`Restore ${changes.size} file(s)?`, ...changes.keys(), LIMITS].join("\n"))) {
        return "Undo cancelled.";
      }
      await this.files.verify(origin);
      await this.files.apply(this.cwd, [...changes.values()], origin);
      for (const edit of entries) edit.undone = true;
      return `Restored ${changes.size} file(s). Conversation history is unchanged.\n${LIMITS}`;
    });
  }

  private withState<T>(save: boolean, fn: (state: State, origin: Project) => Promise<T>): Promise<T> {
    const result = this.queue.then(async () => {
      const origin = await this.project();
      if (!this.persistent) {
        const value = await fn(this.memory, origin);
        this.trim(this.memory);
        return value;
      }
      const dir = join(this.agentDir, "changes");
      await mkdir(dir, { recursive: true, mode: 0o700 });
      if (!(await lstat(dir)).isDirectory()) throw new Error("Unsafe checkpoint directory.");
      const key = createHash("sha256").update(JSON.stringify([origin.canonical, origin.identity, this.sessionId])).digest("hex");
      const path = join(dir, key + ".json");
      let compromised: Error | undefined;
      const release = save ? await lockfile.lock(path, {
        realpath: false, stale: 30000, update: 5000, retries: { retries: 3, minTimeout: 50 },
        onCompromised: error => { compromised = error; },
      }) : undefined;
      try {
        const stat = await lstat(path).catch(error => {
          if (error.code !== "ENOENT") throw error;
        });
        if (stat && (!stat.isFile() || stat.nlink !== 1 || stat.size > 2 * HISTORY_LIMIT)) {
          throw new Error("Unsafe checkpoint file.");
        }
        const state: State = stat ? JSON.parse(await readFile(path, "utf8")) : { version: 1, turns: [], marks: [] };
        if (state.version !== 1 || !Array.isArray(state.turns) || !Array.isArray(state.marks)) {
          throw new Error("Unsupported checkpoint format.");
        }
        await this.files.verify(origin);
        const result = await fn(state, origin);
        if (save) {
          if (compromised) throw compromised;
          this.trim(state);
          const tmp = join(dir, randomUUID() + ".tmp");
          try {
            await writeFile(tmp, JSON.stringify(state), { flag: "wx", mode: 0o600 });
            await this.files.verify(origin);
            await rename(tmp, path);
          } finally {
            await unlink(tmp).catch(() => {});
          }
        }
        return result;
      } finally {
        await release?.();
      }
    });
    this.queue = result.catch(() => {});
    return result;
  }

  private trim(state: State): void {
    while (state.turns.length > 100 || (state.turns.length > 1 && JSON.stringify(state).length > HISTORY_LIMIT)) {
      const expired = state.turns.shift()!;
      state.marks = state.marks.filter(mark => mark.turn >= expired.id);
    }
  }
}
