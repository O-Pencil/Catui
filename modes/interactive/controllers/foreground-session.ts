/**
 * [WHO]: ForegroundSession transfers the terminal to a second Catui process until it exits
 * [FROM]: Node child processes, SessionManager directory lookup, TUI and CLI stdin approval guard
 * [TO]: InteractiveMode local editor submit only
 * [HERE]: modes/interactive/controllers/foreground-session.ts - no session mutation or prompt dispatch
 */
import { spawn } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { TUI } from "@catui/tui";
import { SessionManager } from "../../../core/session/session-manager.js";
import { CliApprovalClient } from "../components/approval-selector.js";

interface ForegroundContext {
  manager: SessionManager;
  cwd: string;
  resumeArgs: readonly string[];
  ui: Pick<TUI, "start" | "stop" | "requestRender" | "terminal">;
  canLeave(): boolean;
  pausePolling(): void;
  resumePolling(): void;
}

interface Launch {
  args: string[];
  cwd: string;
  parents: string;
}

async function prepare(ctx: ForegroundContext, prefix: string): Promise<Launch> {
  const { cwd, manager } = ctx;
  const session = manager.getSessionId();
  const ancestors = [...(process.env.CATUI_PARENT_SESSIONS?.split(",") ?? []), session];
  const args = ["--cwd", cwd, ...ctx.resumeArgs];
  if (!manager.isPersisted()) {
    if (prefix) throw new Error("Cannot open saved sessions from --no-session.");
    args.push("--no-session");
  } else if (prefix) {
    if (!/^[a-z0-9][a-z0-9_-]*$/i.test(prefix)) throw new Error("Usage: /parallel [session-id]");
    const sessions = await SessionManager.list(cwd, manager.getSessionDir(), undefined, manager.getAgentCtx());
    const matches = sessions.filter(item => item.id.startsWith(prefix) && item.cwd && resolve(item.cwd) === resolve(cwd));
    if (matches.length !== 1) throw new Error("Choose a unique session ID in the current workspace.");
    if (ancestors.includes(matches[0].id)) throw new Error("That session is already running in this terminal.");
    args.push("--session", resolve(matches[0].path));
  }
  if (session !== manager.getSessionId()) throw new Error("The active session changed. Try again.");
  return { args, cwd, parents: ancestors.join(",") };
}

function launch({ args, cwd, parents }: Launch): Promise<void> {
  const source = import.meta.url.endsWith(".ts");
  const entry = fileURLToPath(new URL(source ? "../../../cli.ts" : "../../../cli.js", import.meta.url));
  // Never replay process.argv or execArgv. They can contain user input, credentials or loader hooks.
  const nodeArgs = source ? ["--import", import.meta.resolve("tsx"), entry] : [entry];
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [...nodeArgs, ...args], {
      stdio: "inherit", cwd, env: { ...process.env, CATUI_PARENT_SESSIONS: parents },
    });
    const cleanup = () => { child.kill(); };
    process.once("exit", cleanup);
    child.once("error", reject);
    child.once("close", (code, signal) => {
      process.off("exit", cleanup);
      if (code === 0) resolve();
      else reject(new Error("Foreground session exited with " + (signal ?? code) + "."));
    });
  });
}

export class ForegroundSession {
  private preparing = false;
  private suspended = false;

  constructor(private readonly runChild: (options: Launch) => Promise<void> = launch) {}

  get active(): boolean { return this.suspended; }

  async open(ctx: ForegroundContext, prefix: string): Promise<void> {
    if (this.preparing) throw new Error("A session switch is already in progress.");
    this.preparing = true;
    try {
      const plan = await prepare(ctx, prefix);
      if (!ctx.canLeave()) throw new Error("Finish the active dialog before switching sessions.");
      const release = CliApprovalClient.suspendForChild();
      this.suspended = true;
      let stopped = false;
      try {
        ctx.pausePolling();
        await ctx.ui.terminal.drainInput(250);
        ctx.ui.stop();
        stopped = true;
        await this.runChild(plan);
      } finally {
        this.suspended = false;
        release();
        ctx.resumePolling();
        if (stopped) {
          ctx.ui.terminal.clearScreen();
          ctx.ui.requestRender(true);
          ctx.ui.start();
        }
      }
    } finally {
      this.preparing = false;
    }
  }
}
