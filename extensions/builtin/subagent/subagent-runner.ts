/**
 * [WHO]: SubAgentRunner manages scoped workers, frozen patches and conflict-safe write-back
 * [FROM]: Depends on node:fs/promises, node:path, core/sub-agent, core/workspace, core/runtime/sdk, core/tools, ./subagent-types and ./pending-work
 * [TO]: Consumed by ./index.ts
 * [HERE]: extensions/builtin/subagent/subagent-runner.ts - SubAgent orchestration logic
 */

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import type { Model } from "@catui/ai/types";
import { SubAgentRuntime, InProcessSubAgentBackend } from "../../../core/sub-agent/index.js";
import { createAgentSession } from "../../../core/runtime/sdk.js";
import type { WorkspacePath } from "../../../core/workspace/index.js";
import { WorktreeManager } from "../../../core/workspace/index.js";
import {
  createEditTool,
  createWriteTool,
  createReadOnlyTools,
  createWorkspaceWriteGuard,
} from "../../../core/tools/index.js";
import type { SubAgentRunReport, SubAgentRunState } from "./subagent-types.js";
import { PendingWork } from "./pending-work.js";

/**
 * SubAgent Runner - handles spawning and managing SubAgents.
 */
export class SubAgentRunner {
  private runtime: SubAgentRuntime;
  private worktreeManager: WorktreeManager;
  get files() { return this.worktreeManager.files; }
  private currentState: SubAgentRunState | null = null;
  private abortController: AbortController | null = null;
  private writing = false;
  private activeWorkspace: WorkspacePath | null = null;
  private currentBaseCwd: string | null = null;
  private readonly receipts?: PendingWork;

  constructor(private readonly scope?: { cwd: string; agentDir: string; sessionId: string }) {
    if (scope) this.receipts = new PendingWork(scope.agentDir, scope.cwd, scope.sessionId);
    this.runtime = new SubAgentRuntime(new InProcessSubAgentBackend(options => createAgentSession({
      ...options, toolPermission: options.tools?.some(tool => tool.name === "write") ? "workspace-write" : "read-only",
    })));
    this.worktreeManager = new WorktreeManager();
  }

  async recoveries() {
    return (await this.receipts?.list() ?? []).filter(item => item.runId !== this.currentState?.runId);
  }

  /** Only recreate a preview. Applying it is a separate, locally confirmed operation. */
  async recover({ runId, proof }: Awaited<ReturnType<PendingWork["list"]>>[number]) {
    if (!this.receipts || !this.scope || this.writing || this.abortController || this.activeWorkspace) {
      throw new Error("Finish the current run or detach its workspace before recovery.");
    }
    this.writing = true;
    const cwd = this.scope.cwd;
    const patchPath = join(cwd, ".catui", "subagent-runs", `${runId}-${crypto.randomUUID()}.patch`);
    let workspace: WorkspacePath | undefined;
    try {
      await this.receipts.update(runId, proof, async () => {
        workspace = await this.worktreeManager.recoverGitPreview(proof, cwd, patchPath);
        return this.worktreeManager.recoveryEvidence(workspace);
      });
      if (!workspace) throw new Error("The recovery preview is unavailable.");
      const report: SubAgentRunReport = {
        runId, recovered: true, success: true, duration: 0, findings: [],
        summary: "Rebuilt the preview from the retained Git worktree. Review the new patch before applying.",
        appliedFiles: proof.applied.map(([path]) => path),
        changedFiles: this.worktreeManager.reviewedFiles(workspace),
        workspacePath: workspace.path, patchPath, patchPreview: await this.readPatchPreview(patchPath),
      };
      this.currentState = { runId, phase: "done", startTime: Date.now(), workers: [], report };
      this.currentBaseCwd = cwd;
      this.activeWorkspace = workspace;
    } catch (error) {
      if (workspace) this.worktreeManager.detach(workspace);
      throw error;
    } finally {
      this.writing = false;
    }
  }

  /**
   * Start a new SubAgent run.
   * @param task The task description
   * @param options.runRole Worker role: "research" (read-only) or "implement" (can write)
   * @param options.model Model to use (reuses main session's model and auth)
   */
  async run(
    task: string,
    options?: { runRole?: "research" | "implement"; model?: Model<any>; cwd?: string; timeoutMs?: number },
  ): Promise<SubAgentRunReport> {
    if (this.abortController || this.writing) {
      throw new Error("A SubAgent run is already active. Stop it before starting a new one.");
    }

    if (this.activeWorkspace) {
      throw new Error("Review and apply pending changes or run /subagent:stop to detach the retained workspace first.");
    }
    const runId = crypto.randomUUID();
    this.abortController = new AbortController();
    const baseCwd = options?.cwd ?? process.cwd();
    this.currentBaseCwd = baseCwd;
    const role = options?.runRole ?? "research";

    this.currentState = {
      runId,
      phase: "planning",
      startTime: Date.now(),
      workers: [],
    };

    try {
      let workspace: WorkspacePath | null = null;
      if (role === "implement") {
        workspace = await this.worktreeManager.createGitWorktree(undefined, baseCwd);
        this.activeWorkspace = workspace;
      }

      this.abortController.signal.throwIfAborted();
      const workerCwd = workspace?.path ?? baseCwd;
      const tools = createReadOnlyTools(workerCwd);
      if (role === "implement") {
        const beforeWrite = createWorkspaceWriteGuard(workerCwd);
        tools.push(createEditTool(workerCwd, { beforeWrite }), createWriteTool(workerCwd, { beforeWrite }));
      }

      this.currentState.phase = role === "research" ? "research" : "implementing";

      // Create worker
      const workerId = `${role}-worker-1`;
      this.currentState.workers.push({
        id: workerId,
        role: role === "research" ? "Research Worker" : "Implementation Worker",
        status: "running",
      });

      // Spawn the worker
      const handle = await this.runtime.spawn({
        prompt: task,
        tools,
        cwd: workerCwd,
        signal: this.abortController.signal,
        model: options?.model,
        timeoutMs: options?.timeoutMs,
      });

      // Update worker with handle
      const worker = this.currentState.workers.find(w => w.id === workerId);
      if (worker) {
        worker.handle = handle;
      }

      const result = await handle.result();
      this.abortController.signal.throwIfAborted();

      worker!.status = result.success ? "done" : result.error === "Aborted" ? "aborted" : "error";

      // Extract summary from result
      let summary = result.error ?? "No result";
      if (result.success && result.response) {
        summary = result.response;
      } else if (result.success) {
        summary = "Task completed successfully";
      }

      const report: SubAgentRunReport = {
        runId,
        summary,
        findings: [],
        changedFiles: [],
        duration: Date.now() - this.currentState.startTime,
        success: result.success,
      };
      if (workspace) {
        const patchPath = join(baseCwd, ".catui", "subagent-runs", `${runId}.patch`);
        if (await this.worktreeManager.writePatch(workspace, patchPath)) {
          report.workspacePath = workspace.path;
          report.changedFiles = this.worktreeManager.reviewedFiles(workspace);
          report.patchPath = patchPath;
          report.patchPreview = await this.readPatchPreview(patchPath);
        }
      }
      this.abortController.signal.throwIfAborted();
      report.reportPath = await this.writeReport(baseCwd, report);
      if (report.success && report.patchPath && workspace?.type === "worktree" && this.receipts) {
        await this.receipts.update(runId, undefined, async () => this.worktreeManager.recoveryEvidence(workspace));
      }

      this.currentState.report = report;
      this.currentState.phase = "done";
      this.currentState.error = result.error;

      return report;
    } catch (error: unknown) {
      this.currentState.phase = "error";
      this.currentState.error = error instanceof Error ? error.message : String(error);

      const report: SubAgentRunReport = {
        runId,
        summary: this.currentState.error,
        workspacePath: this.activeWorkspace?.path,
        findings: [],
        changedFiles: [],
        duration: Date.now() - this.currentState.startTime,
        success: false,
      };
      this.currentState.report = report;
      try {
        report.reportPath = await this.writeReport(baseCwd, report);
      } catch (reportError) {
        report.summary += "\nCould not save the report: " + String(reportError);
      }
      return report;
    } finally {
      if (this.abortController.signal.aborted) await this.detach();
      const shouldKeepWorkspace = !!this.currentState?.report?.workspacePath || this.currentState?.phase === "error";
      if (this.activeWorkspace && !shouldKeepWorkspace) {
        await this.worktreeManager.dispose(this.activeWorkspace);
      }
      if (!shouldKeepWorkspace) {
        this.activeWorkspace = null;
        this.currentBaseCwd = null;
      }
      this.abortController = null;
    }
  }

  private async writeBack(action: (workspace: WorkspacePath, cwd: string, report: SubAgentRunReport) => Promise<void>) {
    if (this.writing || this.abortController) throw new Error("Another SubAgent operation is in progress.");
    const report = this.currentState?.report;
    if (!report || !this.activeWorkspace || !this.currentBaseCwd) {
      throw new Error("No isolated SubAgent run is waiting to be applied.");
    }
    if (!report.success) {
      throw new Error("The last SubAgent run did not complete successfully.");
    }
    if (report.appliedAt) {
      throw new Error("The last SubAgent run has already been applied.");
    }

    if (!report.patchPath) throw new Error("No reviewed changes are available to apply.");
    const cwd = this.currentBaseCwd;
    const workspace = this.activeWorkspace;
    this.writing = true;
    try {
      const apply = async () => {
        await action(workspace, cwd, report);
        report.changedFiles = this.worktreeManager.reviewedFiles(workspace);
        if (!report.changedFiles.length) report.appliedAt = Date.now();
      };
      if (this.receipts && workspace.type === "worktree") {
        await this.receipts.update(report.runId, this.worktreeManager.recoveryEvidence(workspace), async () => {
          await apply();
          return report.appliedAt ? undefined : this.worktreeManager.recoveryEvidence(workspace);
        });
      } else await apply();
      try {
        report.reportPath = await this.writeReport(cwd, report);
      } catch (error) {
        throw new Error(`The operation succeeded but saving the report failed. Inspect /subagent:status. ${error}`);
      }
      if (report.appliedAt) {
        await this.worktreeManager.dispose(workspace);
        this.activeWorkspace = null;
        this.currentBaseCwd = null;
      }
      return report;
    } finally {
      this.writing = false;
    }
  }

  async mergeLatest(): Promise<SubAgentRunReport> {
    return this.writeBack(async (workspace, cwd, report) => {
      const path = join(cwd, ".catui", "subagent-runs", `${report.runId}-${crypto.randomUUID()}.patch`);
      await this.worktreeManager.mergePreview(workspace, cwd, path);
      report.patchPath = path;
      report.patchPreview = await this.readPatchPreview(path);
    });
  }

  async applyLatest(selected?: string, confirm?: (message: string) => Promise<boolean>): Promise<SubAgentRunReport> {
    const report = this.currentState?.report;
    if (report?.recovered) {
      const patch = report.patchPath;
      const pending = [...report.changedFiles];
      if (!await confirm?.([patch, ...(selected ? [selected] : pending)].join("\n"))) {
        throw new Error("Recovered patch was not applied.");
      }
      if (this.currentState?.report !== report || report.patchPath !== patch ||
          JSON.stringify(report.changedFiles) !== JSON.stringify(pending)) {
        throw new Error("The pending preview changed during confirmation. Review it again.");
      }
    }
    return this.writeBack(async (workspace, cwd, report) => {
      const changes = await this.worktreeManager.applyChanges(workspace, cwd, selected);
      report.appliedFiles = [...(report.appliedFiles ?? []), ...changes.map(change => change.path)];
    });
  }

  private async detach(): Promise<void> {
    const workspace = this.activeWorkspace;
    const report = this.currentState?.report;
    if (this.receipts && workspace?.type === "worktree" && report?.success && report.patchPath && !report.appliedAt) {
      this.writing = true;
      try {
        await this.receipts.update(report.runId, this.worktreeManager.recoveryEvidence(workspace), async () => undefined);
      } finally {
        this.writing = false;
      }
    }
    if (workspace) this.worktreeManager.detach(workspace);
    this.activeWorkspace = null;
    this.currentBaseCwd = null;
    const state = this.currentState;
    if (state && !state.report?.appliedAt) {
      state.phase = "error";
      state.error = "Stopped by user";
      if (state.report) state.report.detached = true;
      state.workers.forEach(w => {
        if (w.status === "running") w.status = "aborted";
      });
    }
  }

  /** A stopped worker's workspace must remain available for manual recovery. */
  async stop(): Promise<void> {
    if (this.writing) throw new Error("Wait for the current write-back operation to finish.");
    if (!this.abortController) {
      if (this.activeWorkspace) await this.detach();
      return;
    }
    this.abortController.abort();
    await this.runtime.terminateAll();
  }

  /**
   * Get the current run state.
   */
  getState(): SubAgentRunState | null {
    return this.currentState;
  }

  /**
   * Get status text for display.
   */
  getStatusText(): string {
    const state = this.currentState;
    if (!state) {
      return "No active SubAgent run.";
    }

    const lines = [
      `Run ID: ${state.runId}`,
      `Phase: ${state.phase}`,
      `Duration: ${Math.round((state.report?.duration ?? Date.now() - state.startTime) / 1000)}s`,
      "",
      "Workers:",
    ];

    for (const worker of state.workers) {
      lines.push(`  - ${worker.role}: ${worker.status}`);
    }

    if (state.error) {
      lines.push("", `Error: ${state.error}`);
    }

    const report = state.report;
    if (report?.appliedFiles?.length) lines.push("", "Applied:", ...report.appliedFiles);
    if (report?.workspacePath && !report.appliedAt) lines.push("", "Workspace: " + report.workspacePath);
    if (report?.success && !report.detached && report.patchPath && !report.appliedAt) {
      lines.push("", "Pending files:", ...report.changedFiles, "Patch: " + report.patchPath,
        "Review before /subagent:apply [path]. Preview disjoint text merges with /subagent:merge.");
      if (report.patchPreview) {
        lines.push("", "Patch Preview:", report.patchPreview);
      }
    }

    return lines.join("\n");
  }

  private async writeReport(baseCwd: string, report: SubAgentRunReport): Promise<string> {
    const reportsDir = join(baseCwd, ".catui", "subagent-runs");
    await createWorkspaceWriteGuard(baseCwd)(reportsDir);
    await mkdir(reportsDir, { recursive: true, mode: 0o700 });
    const reportPath = join(reportsDir, `${report.runId}.md`);
    const lines = [
      `# SubAgent Run ${report.runId}`,
      "",
      `- Success: ${report.success ? "Yes" : "No"}`,
      `- Duration: ${Math.round(report.duration / 1000)}s`,
      `- Workspace: ${report.workspacePath ?? "(main workspace / read-only)"}`,
      `- Patch: ${report.patchPath ?? "(none)"}`,
      `- Applied: ${report.appliedAt ? new Date(report.appliedAt).toISOString() : "No"}`,
      "",
      "## Summary",
      "",
      report.summary || "(no summary)",
      "",
      "## Applied Files",
      "",
      ...(report.appliedFiles?.map(file => "- " + file) ?? ["- (none)"]),
      "",
      "## Pending Files",
      "",
      ...(report.changedFiles.length > 0 ? report.changedFiles.map((file) => `- ${file}`) : ["- (none)"]),
      ...(report.patchPreview ? ["", "## Patch Preview", "", "```diff", report.patchPreview, "```"] : []),
      ...(report.patchPath && report.success && !report.appliedAt && !report.detached
        ? ["", "## Next Step", "", "While this preview remains active, review the patch and run `/subagent:apply [path]` to accept pending changes."]
        : []),
    ];
    const pending = join(reportsDir, crypto.randomUUID() + ".tmp");
    await writeFile(pending, lines.join("\n") + "\n", { flag: "wx", mode: 0o600 });
    await rename(pending, reportPath);
    return reportPath;
  }

  private async readPatchPreview(patchPath: string): Promise<string | undefined> {
    try {
      const content = await readFile(patchPath, "utf-8");
      const preview = content.split("\n").slice(0, 80).join("\n").slice(0, 16000);
      if (preview.length < content.trimEnd().length) return preview + "\n[Preview truncated. Inspect the full patch before applying.]";
      return preview || undefined;
    } catch {
      return undefined;
    }
  }
}
