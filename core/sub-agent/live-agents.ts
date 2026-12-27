/**
 * [WHO]: LiveAgents owns scoped child handles, bounded results, and message receipts
 * [FROM]: AgentSession and SubAgentSpec lifecycle contracts
 * [TO]: In-process backend, SendMessage and runtime task supervision
 * [HERE]: core/sub-agent/live-agents.ts - live process references never come from disk
 */
import { randomUUID } from "node:crypto";
import type { AgentSession } from "../runtime/agent-session.js";
import type { SubAgentResult } from "./sub-agent-types.js";

export type MessageMode = "steer" | "followUp" | "notify";
type Receipt = { id: string; mode: MessageMode; status: "queued" | "consumed" | "failed" };
type Usage = { model?: string; tokens?: number; cost?: number };
type Run = {
  id: string; name?: string; title: string; scope: string; startedAt: number;
  receipts: Receipt[]; session?: AgentSession; stop?: () => void;
  status: "starting" | "running" | "stopping" | "done" | "error" | "aborted";
  endedAt?: number; result?: string; usage?: Usage; children?: AgentTask[];
};
export type AgentTask = Usage & {
  id: string; parentId?: string; title: string; status: string; detail: string;
  elapsedMs: number; stop?: () => void; send?: (mode: MessageMode, text: string) => Promise<Receipt>;
};

const owners = new WeakMap<object, LiveAgents>();
const ipcType = "agent-message";

function usage(session?: AgentSession): Usage {
  const stats = session?.getSessionStats?.();
  return { model: session?.model?.id, tokens: stats?.tokens?.total, cost: stats?.cost };
}

/** Each backend belongs to exactly one host. A switched host sees only its current scope. */
export class LiveAgents {
  private readonly runs = new Map<string, Run>();
  private disposed = false;
  private onIdle?: () => void;

  constructor(private readonly scope: () => string = () => "") {}
  attach(session: object): void { owners.set(session, this); }

  reserve(id: string, name: string | undefined, title: string, stop: () => void): void {
    if (this.disposed) throw new Error("Agent host has closed");
    if (this.runs.has(id)) throw new Error("Agent run ID already used");
    if (name !== undefined && (!name.trim() || name !== name.trim() || name.length > 64 || /[\u0000-\u001f\u007f-\u009f]/.test(name))) {
      throw new Error("Use an agent name with 1–64 printable characters and no surrounding spaces");
    }
    if (name && this.find(name)) throw new Error(`Agent '${name}' is already running in this session`);
    this.runs.set(id, { id, name, title, scope: this.scope(), status: "starting", stop, startedAt: Date.now(), receipts: [] });
  }

  ready(id: string, session: AgentSession): void {
    const run = this.runs.get(id);
    if (run?.status !== "starting") throw new Error("Agent cancelled during setup");
    run.session = session;
    run.status = "running";
  }

  find(name: string): string | undefined {
    const scope = this.scope();
    return [...this.runs.values()].find(run => run.scope === scope && run.name === name && run.stop)?.id;
  }

  get(id: string): { session: AgentSession; abort: () => void } | undefined {
    const run = this.runs.get(id);
    if (!run?.session || !run.stop || run.status !== "running" || run.scope !== this.scope()) return;
    return { session: run.session, abort: () => this.stop(id) };
  }

  stop(id: string): void {
    const run = this.runs.get(id);
    if (!run?.stop || run.scope !== this.scope() || run.status === "stopping") throw new Error("Agent is no longer running");
    run.status = "stopping";
    run.stop();
  }

  async send(id: string, mode: MessageMode, text: string): Promise<Receipt> {
    const run = this.runs.get(id);
    if (!run || !this.get(id) || !run.session?.isStreaming) throw new Error("Agent is not accepting messages");
    if (!["steer", "followUp", "notify"].includes(mode) || !text.trim() || text.length > 12000) {
      throw new Error("Choose a valid mode and a message of 1–12000 characters");
    }
    if (run.receipts.length >= 100) {
      const finished = run.receipts.findIndex(r => r.status !== "queued");
      if (finished === -1) throw new Error("Agent message queue is full");
      run.receipts.splice(finished, 1);
    }
    const receipt: Receipt = { id: randomUUID(), mode, status: "queued" };
    run.receipts.push(receipt);
    try {
      // Literal custom messages bypass slash command, template and skill expansion.
      await run.session.sendCustomMessage({
        customType: ipcType, display: true, details: { id: receipt.id, mode },
        content: mode === "notify" ? `Information only from parent agent:\n${text}` : text,
      }, { deliverAs: mode === "steer" ? "steer" : "followUp" });
      return { ...receipt };
    } catch (error) {
      receipt.status = "failed";
      throw error;
    }
  }

  consumed(id: string, message: { role: string; customType?: string; details?: unknown }): void {
    if (message.role !== "custom" || message.customType !== ipcType) return;
    const key = (message.details as { id?: unknown } | undefined)?.id;
    const receipt = this.runs.get(id)?.receipts.find(r => r.id === key);
    if (receipt?.status === "queued") receipt.status = "consumed";
  }

  finish(id: string, result: SubAgentResult | undefined, aborted: boolean): void {
    const run = this.runs.get(id);
    if (!run || run.endedAt !== undefined) return;
    run.endedAt = Date.now();
    run.status = aborted ? "aborted" : result?.success ? "done" : "error";
    run.result = (result?.error ?? result?.response ?? "").slice(0, 8000);
    run.usage = usage(run.session);
    for (const receipt of run.receipts) if (receipt.status === "queued") receipt.status = "failed";
    run.stop = undefined;
    const child = run.session && owners.get(run.session);
    if (child?.hasActive()) {
      // Keep access to running descendants even after their immediate parent settles.
      child.onIdle = () => this.retire(run);
    } else this.retire(run);
  }

  private retire(run: Run): void {
    if (run.session) {
      run.children = owners.get(run.session)?.tasks(run.id);
      run.session.dispose?.();
      run.session = undefined;
    }
    const completed = [...this.runs.values()].filter(r => r.endedAt !== undefined && !r.session);
    for (const old of completed.slice(0, -32)) this.runs.delete(old.id);
    if (this.onIdle && !this.hasActive()) {
      const done = this.onIdle;
      this.onIdle = undefined;
      done();
    }
  }

  private hasActive(): boolean {
    return [...this.runs.values()].some(run => run.stop || run.session);
  }

  tasks(parentId?: string, checkParent?: () => void): AgentTask[] {
    const rows: AgentTask[] = [];
    const scope = this.scope();
    for (const run of this.runs.values()) {
      if (run.scope !== scope) continue;
      const { id, title, status, name } = run;
      const check = () => {
        checkParent?.();
        if (scope !== this.scope() || this.runs.get(id) !== run) throw new Error("Agent owner changed");
      };
      const receipts = run.receipts.map(r => `${r.mode} ${r.id} · ${r.status}`);
      rows.push({
        id, parentId, title: name ? `${name} · ${title}` : title, status,
        detail: [run.result, ...receipts].filter(Boolean).join("\n"),
        elapsedMs: (run.endedAt ?? Date.now()) - run.startedAt,
        ...(run.usage ?? usage(run.session)),
        ...(run.stop && status !== "stopping" && { stop: () => { check(); this.stop(id); } }),
        ...(status === "running" && run.session?.isStreaming && {
          send: async (mode: MessageMode, text: string) => { check(); return this.send(id, mode, text); },
        }),
      });
      const child = run.session && owners.get(run.session);
      rows.push(...(run.children ?? child?.tasks(id, check) ?? []));
    }
    return rows;
  }

  dispose(): void {
    this.disposed = true;
    this.onIdle = undefined;
    for (const run of this.runs.values()) {
      run.stop?.();
      run.session?.dispose?.();
    }
    this.runs.clear();
  }
}
