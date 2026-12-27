/**
 * [WHO]: BackgroundShells owns isolated shell handles, completion and bounded live output
 * [FROM]: Node streams, crypto, filesystem, and the BashOperations execution contract
 * [TO]: createBashTool and runtime task supervision
 * [HERE]: core/tools/background-shells.ts - logs are private and never reopened by path
 */
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { open } from "node:fs/promises";
import { finished } from "node:stream/promises";
import type { BashOperations, BashSpawnContext } from "./bash.js";

const CAPACITY = 32 * 1024;
class Tail {
  private data = Buffer.alloc(CAPACITY);
  private total = 0;
  write(chunk: Buffer): void {
    const offset = this.total % CAPACITY;
    this.total += chunk.length;
    if (chunk.length >= CAPACITY) {
      const start = this.total % CAPACITY;
      chunk.copy(this.data, start, chunk.length - CAPACITY);
      if (start) chunk.copy(this.data, 0, chunk.length - start);
    } else {
      const copied = chunk.copy(this.data, offset);
      if (copied < chunk.length) chunk.copy(this.data, 0, copied);
    }
  }
  read(): string {
    if (this.total <= CAPACITY) return this.data.toString("utf8", 0, this.total);
    const start = this.total % CAPACITY;
    const bytes = Buffer.concat([this.data.subarray(start), this.data.subarray(0, start)]);
    let offset = 0;
    while (offset < bytes.length && (bytes[offset] & 0xc0) === 0x80) offset++;
    return "[Last 32 KiB]\n" + bytes.toString("utf8", offset);
  }
}

export interface Shell {
  id: string; title: string; outputPath: string;
  status: "running" | "stopping" | "completed" | "failed" | "stopped";
  startTime: number; endTime?: number; exitCode: number | null;
}
interface Record extends Shell {
  scope: string;
  controller: AbortController;
  tail: Tail;
}

export class BackgroundShells {
  private readonly records = new Map<string, Record>();
  private disposed = false;

  constructor(private readonly scope: () => string = () => "") {}

  captureScope(): string { return this.scope(); }

  list(): Shell[] {
    const key = this.scope();
    return [...this.records.values()].filter(record => record.scope === key).map(snapshot);
  }

  get(id: string): Shell | undefined {
    const record = this.lookup(id);
    return record && snapshot(record);
  }

  private lookup(id: string) {
    const record = this.records.get(id);
    return record?.scope === this.scope() ? record : undefined;
  }

  output(id: string): string | null { return this.lookup(id)?.tail.read() ?? null; }

  stop(id: string): boolean {
    const record = this.lookup(id);
    if (record?.status !== "running") return false;
    record.status = "stopping";
    record.controller.abort();
    return true;
  }

  dispose(): void {
    this.disposed = true;
    for (const record of this.records.values()) if (!record.endTime) record.controller.abort();
    this.records.clear();
  }

  async start(ops: BashOperations, spawn: BashSpawnContext, title: string, outputPath: string, timeout: number,
    signal?: AbortSignal, scope = this.scope()): Promise<string> {
    signal?.throwIfAborted();
    if (this.disposed || scope !== this.scope()) throw new Error("Shell launch cancelled");
    const file = await open(outputPath, "wx", 0o600);
    if (signal?.aborted || this.disposed || scope !== this.scope()) {
      await file.close();
      throw new Error("Shell launch cancelled");
    }
    const stream = file.createWriteStream();
    const id = randomBytes(12).toString("hex");
    const controller = new AbortController();
    const record: Record = { id, title, outputPath, status: "running", startTime: Date.now(), exitCode: null,
      scope, controller, tail: new Tail() };
    this.records.set(id, record);
    const flushed = finished(stream).then(() => true, () => { controller.abort(); return false; });
    const run = async () => {
      let code: number | null = null;
      try {
        const response = await ops.exec(spawn.command, spawn.cwd, {
          onData: data => { record.tail.write(data); stream.write(data); },
          waitForDrain: () => stream.writableNeedDrain
            ? once(stream, "drain", { signal: controller.signal }).then(() => {}, () => {}) : undefined,
          timeout, env: spawn.env, signal: controller.signal,
        });
        code = response.exitCode;
      } catch (error) {
        if (!controller.signal.aborted) record.tail.write(Buffer.from("\n" + String(error)));
      } finally {
        stream.end();
        if (!await flushed) {
          record.tail.write(Buffer.from("\nFailed to save shell log."));
          code = null;
        }
        record.status = record.status === "stopping" ? "stopped" : code === 0 ? "completed" : "failed";
        record.exitCode = code;
        record.endTime = Date.now();
        const ended = [...this.records.values()].filter(row => row.endTime !== undefined);
        for (const old of ended.slice(0, -64)) this.records.delete(old.id);
      }
    };
    void run();
    return id;
  }
}

function snapshot({ id, title, outputPath, status, startTime, endTime, exitCode }: Record): Shell {
  return { id, title, outputPath, status, startTime, endTime, exitCode };
}
