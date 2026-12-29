/**
 * [WHO]: GrubController - drives durable tasks, verifies checklist progress and gates completion
 * [FROM]: Node crypto/path, shared receipts, frozen contract proofs, local task, persistence, checklist and prompts
 * [TO]: Consumed by extension entry point (./index.ts)
 * [HERE]: extensions/builtin/grub/grub-controller.ts - state machine for /grub iterations with cross-session persistence and feature-list-gated completion
 */

import { randomBytes } from "node:crypto";
import { dirname, join } from "node:path";
import { isDeepStrictEqual } from "node:util";
import { currentReceipt, workspaceRevision, type CheckReceipt } from "../../shared/check-receipt.js";
import { contractIssue, startContract, validContract, type ContractKind, type Proof } from "./verification/verification.js";
import { allPassing, firstPending, readFeatureList, readFeatureListResult, sanitizeInitializerFeatureList, validateFeatureListDiff, writeFeatureList } from "./grub-feature-list.js";
import { type GrubLocale } from "./grub-i18n.js";
import { loadState, persistState, stateFilePathFor } from "./grub-persistence.js";
import { buildGrubTaskPrompt, getPromptPrefix } from "./grub-prompts.js";
import type {
	FeatureList,
	GrubControllerState,
	GrubDecision,
	GrubTaskSnapshot,
	GrubTaskState,
} from "./grub-types.js";
import type { Usage } from "@catui/ai/types";

const DEFAULT_MAX_ITERATIONS = 99;
const DEFAULT_MAX_CONSECUTIVE_FAILURES = 3;
// The initializer often needs a couple of tries to produce a structurally
// complete feature list. Give it a more forgiving budget than execution so a
// few setup hiccups don't burn the whole task before any real work begins.
const DEFAULT_MAX_INITIALIZER_FAILURES = 5;
const BLOCKED_THRESHOLD = 3;
const INITIALIZER_MIN_FEATURES = 15;
const INITIALIZER_MAX_FEATURES = 40;

function evidenceIssue(features: FeatureList["features"]): string | undefined {
	const missing = features.find(item => !item.evidence?.trim() || /^(?:ok|done|verified|passed|n\/a|todo|-)$/i.test(item.evidence.trim()));
	if (missing) return `Provide inspectable evidence for ${missing.id} in feature-list.json.`;
}

function hasCurrentCheck(task: GrubTaskState): boolean {
	return task.awaitingTurn && task.verification?.kind === "test" &&
		currentReceipt(task.verification, dirname(dirname(task.harnessDirectory)));
}

function progressIssue(task: GrubTaskState, before: FeatureList, after: FeatureList): string | undefined {
	if (task.manual || (task.contract && task.contract.kind !== "checks")) return;
	const claimed = after.features.filter((item, index) => item.passes && !before.features[index].passes);
	if (!claimed.length) return;
	const missing = evidenceIssue(claimed);
	if (missing) return missing;
	if (!hasCurrentCheck(task)) {
		return `Run a passing foreground test on the current code this turn before marking ${claimed[0].id} as passing.`;
	}
}

function emptyUsage(): Usage {
	return {
		input: 0,
		output: 0,
		cacheRead: 0,
		cacheWrite: 0,
		totalTokens: 0,
		cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
	};
}

function addUsage(target: Usage, incoming: Usage | undefined): Usage {
	if (!incoming) return target;
	return {
		input: target.input + (incoming.input ?? 0),
		output: target.output + (incoming.output ?? 0),
		cacheRead: target.cacheRead + (incoming.cacheRead ?? 0),
		cacheWrite: target.cacheWrite + (incoming.cacheWrite ?? 0),
		totalTokens: target.totalTokens + (incoming.totalTokens ?? 0),
		cost: {
			input: target.cost.input + (incoming.cost?.input ?? 0),
			output: target.cost.output + (incoming.cost?.output ?? 0),
			cacheRead: target.cost.cacheRead + (incoming.cost?.cacheRead ?? 0),
			cacheWrite: target.cost.cacheWrite + (incoming.cost?.cacheWrite ?? 0),
			total: target.cost.total + (incoming.cost?.total ?? 0),
		},
	};
}

export interface GrubStartOptions {
	kind?: ContractKind;
	spec?: string;
	manual?: boolean;
	maxIterations?: number;
	maxConsecutiveFailures?: number;
	maxInitializerFailures?: number;
	locale?: GrubLocale;
}

export class GrubController {
	private proofProblem?: string;
	private activeTask?: GrubTaskState;
	private lastTerminalTask?: GrubTaskSnapshot;

	getState(): GrubControllerState {
		return {
			active: this.activeTask ? { ...this.activeTask } : undefined,
			lastTerminal: this.lastTerminalTask ? { ...this.lastTerminalTask } : undefined,
		};
	}

	hasActiveTask(): boolean {
		return this.activeTask !== undefined;
	}

	getActiveTask(): GrubTaskState | undefined {
		return this.activeTask ? { ...this.activeTask } : undefined;
	}

	start(goal: string, cwd: string, options: GrubStartOptions = {}): GrubTaskState {
		const trimmedGoal = goal.trim();
		if (!trimmedGoal) {
			throw new Error("Grub goal cannot be empty.");
		}
		if (this.activeTask) {
			throw new Error(`Grub ${this.activeTask.id} is already running. Stop it before starting a new one.`);
		}

		const now = Date.now();
		const id = this.generateTaskId();
		const harnessDirectory = join(cwd, ".grub", id);
		const kind = options.kind ?? (options.spec !== undefined ? "checks" : undefined);
		if (kind && options.manual) throw new Error("Manual approval cannot replace a behavior contract.");
		const task: GrubTaskState = {
			id,
			goal: trimmedGoal,
			manual: options.manual,
			locale: options.locale ?? "en",
			status: "running",
			phase: "initializer",
			startedAt: now,
			updatedAt: now,
			currentIteration: 1,
			awaitingTurn: false,
			consecutiveFailures: 0,
			consecutiveBlockedAttempts: 0,
			maxIterations: options.maxIterations ?? DEFAULT_MAX_ITERATIONS,
			iterationAllowance: options.maxIterations ?? DEFAULT_MAX_ITERATIONS,
			maxConsecutiveFailures: options.maxConsecutiveFailures ?? DEFAULT_MAX_CONSECUTIVE_FAILURES,
			maxInitializerFailures: options.maxInitializerFailures ?? DEFAULT_MAX_INITIALIZER_FAILURES,
			harnessDirectory,
			featureChecklistPath: join(harnessDirectory, "feature-checklist.md"),
			featureListPath: join(harnessDirectory, "feature-list.json"),
			stateFilePath: stateFilePathFor(harnessDirectory),
			progressLogPath: join(harnessDirectory, "progress-log.md"),
			initScriptPath: join(harnessDirectory, "init.sh"),
			cumulativeTurnCount: 0,
			cumulativeToolCallCount: 0,
			cumulativeDurationMs: 0,
			cumulativeUsage: emptyUsage(),
		};
		if (kind) task.contract = startContract(cwd, kind, options.spec);
		if (kind && kind !== "checks") {
			const focus = {
				bugfix: ["repair", "Reproduce the defect", "Fix the cause"],
				feature: ["feature", "Freeze expected behavior", "Implement the new behavior"],
				refactor: ["refactor", "Capture original behavior", "Restructure without changing behavior"],
			}[kind];
			const [id, baseline, change] = focus;
			task.featureListBaseline = {
				version: 1, goal: task.goal,
				features: [{ id, category: "functional", description: task.goal,
					steps: [baseline, change, "Verify compatibility and fresh cases"], passes: false }],
			};
		}

		this.activeTask = task;
		this.safePersist(task);
		return task;
	}

	/**
	 * Adopt a previously persisted task, e.g. after process restart. Does not
	 * auto-dispatch the next iteration; the caller decides whether to continue.
	 */
	adoptResumedTask(task: GrubTaskState, renewAllowance = false): GrubTaskState {
		if (this.activeTask && this.activeTask.id !== task.id) {
			throw new Error(`Cannot adopt task ${task.id}; ${this.activeTask.id} is already active.`);
		}
		const resumed: GrubTaskState = {
			...task,
			verification: undefined,
			status: "running",
			consecutiveFailures: renewAllowance ? 0 : task.consecutiveFailures,
			currentIteration: renewAllowance ? task.currentIteration + 1 : task.currentIteration,
			iterationAllowance: task.iterationAllowance ?? task.maxIterations,
			maxIterations: renewAllowance ? task.currentIteration + (task.iterationAllowance ?? task.maxIterations) : task.maxIterations,
			locale: task.locale ?? "en",
			consecutiveBlockedAttempts: renewAllowance ? 0 : task.consecutiveBlockedAttempts ?? 0,
			awaitingTurn: false,
			updatedAt: Date.now(),
			cumulativeTurnCount: task.cumulativeTurnCount ?? 0,
			cumulativeToolCallCount: task.cumulativeToolCallCount ?? 0,
			cumulativeDurationMs: task.cumulativeDurationMs ?? 0,
			cumulativeUsage: task.cumulativeUsage ?? emptyUsage(),
		};
		if (resumed.contract) resumed.contract = { ...resumed.contract, candidate: undefined };
		this.activeTask = resumed;
		this.safePersist(resumed);
		return resumed;
	}

	stop(reason: string, status: Exclude<GrubTaskSnapshot["status"], "complete" | "running"> = "stopped"): GrubTaskSnapshot | undefined {
		return this.terminate(reason, status);
	}

	private terminate(reason: string, status: GrubTaskSnapshot["status"]): GrubTaskSnapshot | undefined {
		if (!this.activeTask) {
			return this.lastTerminalTask;
		}

		const task = this.activeTask;
		const wasAwaiting = task.awaitingTurn;
		const finalTask: GrubTaskState = { ...task, status, updatedAt: Date.now(), awaitingTurn: false };
		this.safePersist(finalTask);

		const snapshot: GrubTaskSnapshot = {
			...(finalTask.contract && { contract: finalTask.contract }),
			verification: finalTask.verification,
			id: finalTask.id,
			goal: finalTask.goal,
			locale: finalTask.locale,
			status,
			phase: finalTask.phase,
			startedAt: finalTask.startedAt,
			updatedAt: finalTask.updatedAt,
			completedIterations: Math.max(0, finalTask.currentIteration - (wasAwaiting ? 1 : 0)),
			consecutiveFailures: finalTask.consecutiveFailures,
			consecutiveBlockedAttempts: finalTask.consecutiveBlockedAttempts,
			harnessDirectory: finalTask.harnessDirectory,
			featureChecklistPath: finalTask.featureChecklistPath,
			featureListPath: finalTask.featureListPath,
			stateFilePath: finalTask.stateFilePath,
			progressLogPath: finalTask.progressLogPath,
			initScriptPath: finalTask.initScriptPath,
			lastDecision: finalTask.lastDecision,
			lastError: reason || finalTask.lastError,
			cumulativeTurnCount: finalTask.cumulativeTurnCount,
			cumulativeToolCallCount: finalTask.cumulativeToolCallCount,
			cumulativeDurationMs: finalTask.cumulativeDurationMs,
			cumulativeUsage: finalTask.cumulativeUsage,
		};

		this.activeTask = undefined;
		this.lastTerminalTask = snapshot;
		return snapshot;
	}

	/**
	 * Fold an owned run into its task, including a just-cancelled task. An
	 * explicit task identity prevents late results from charging a new task.
	 */
	accumulateRunResult(input: {
		turnCount?: number;
		toolCallCount?: number;
		durationMs?: number;
		usage?: Usage;
	}, taskId?: string): void {
		const terminal = taskId && this.lastTerminalTask?.id === taskId ? this.lastTerminalTask : undefined;
		const task = this.activeTask && (!taskId || this.activeTask.id === taskId)
			? this.activeTask : terminal ? loadState(terminal.stateFilePath)?.task : undefined;
		if (!task) return;
		task.cumulativeTurnCount += input.turnCount ?? 0;
		task.cumulativeToolCallCount += input.toolCallCount ?? 0;
		task.cumulativeDurationMs += input.durationMs ?? 0;
		task.cumulativeUsage = addUsage(task.cumulativeUsage, input.usage);
		task.updatedAt = Date.now();
		if (terminal) Object.assign(terminal, {
			cumulativeTurnCount: task.cumulativeTurnCount,
			cumulativeToolCallCount: task.cumulativeToolCallCount,
			cumulativeDurationMs: task.cumulativeDurationMs,
			cumulativeUsage: task.cumulativeUsage,
			updatedAt: task.updatedAt,
		});
		this.safePersist(task);
	}

	/** Read-only accessor used by tests and by the extension for live preview. */
	getActiveCumulative(): {
		turnCount: number;
		toolCallCount: number;
		durationMs: number;
		usage: Usage;
	} | undefined {
		const task = this.activeTask;
		if (!task) return undefined;
		return {
			turnCount: task.cumulativeTurnCount,
			toolCallCount: task.cumulativeToolCallCount,
			durationMs: task.cumulativeDurationMs,
			usage: task.cumulativeUsage,
		};
	}

	isGrubPrompt(prompt: string): boolean {
		return this.activeTask !== undefined && prompt.startsWith(getPromptPrefix(this.activeTask.id));
	}

	buildPrompt(): string {
		if (!this.activeTask) {
			throw new Error("No active grub task.");
		}
		return buildGrubTaskPrompt(this.activeTask);
	}

	markDispatched(): GrubTaskState {
		if (!this.activeTask) {
			throw new Error("No active grub task.");
		}
		this.activeTask.awaitingTurn = true;
		this.proofProblem = undefined;
		this.activeTask.awaitingReview = undefined;
		this.activeTask.verification = undefined;
		const contract = this.activeTask.contract;
		if (contract) {
			this.activeTask.contract = { ...contract, candidate: undefined,
				baseline: this.activeTask.phase === "execution" ? contract.baseline : undefined };
		}
		this.activeTask.updatedAt = Date.now();
		this.safePersist(this.activeTask);
		return this.activeTask;
	}

	/**
	 * Enforce the feature-list contract at the state-machine boundary. The
	 * initializer may replace the placeholder with the first complete list; after
	 * that, every turn may only change passes/evidence fields.
	 */
	validateFeatureListAfterTurn(decision?: GrubDecision): { ok: true } | { ok: false; message: string } {
		if (!this.activeTask) {
			return { ok: true };
		}

		const task = this.activeTask;
		const readResult = readFeatureListResult(task.featureListPath);
		if (!readResult.ok) {
			return {
				ok: false,
				message:
					task.locale === "zh"
						? `任务清单缺失或格式不正确，需要先修好清单再继续：${readResult.error}`
						: `The task checklist is missing or malformed and must be fixed before continuing: ${readResult.error}`,
			};
		}
		const list = readResult.list;

		if (task.contract && task.phase === "initializer") {
			const focused = task.contract.kind !== "checks";
			if (focused && !isDeepStrictEqual(list, task.featureListBaseline)) {
				return { ok: false, message: "Leave the original checklist unchanged until the baseline is frozen." };
			}
			// A blocked report can stop setup, but can never authorize edits.
			if (decision?.status === "blocked") return { ok: true };
			const issue = this.proofProblem ?? contractIssue(task);
			if (issue) return { ok: false, message: issue };
			if (focused) return { ok: true };
		}

		if (task.phase === "initializer") {
			// Only genuinely unfixable structural problems should fail the turn
			// and force a retry. Recoverable hygiene issues (wrong goal,
			// pre-marked passes, stray evidence) are auto-corrected below so a
			// first-time mistake never strands the task in the initializer phase.
			const structuralError = this.validateInitializerStructure(list);
			if (structuralError) {
				return { ok: false, message: structuralError };
			}
			const { list: sanitized, fixes } = sanitizeInitializerFeatureList(list, task.goal);
			if (fixes.length > 0) {
				try {
					writeFeatureList(task.featureListPath, sanitized);
				} catch {
					return { ok: false, message: "Could not reset the initial checklist. Fix feature-list.json and retry." };
				}
			}
			task.featureListBaseline = this.cloneFeatureList(sanitized);
			this.safePersist(task);
			return { ok: true };
		}

		// Older ordinary tasks can lack a saved checklist. Treat their on-disk passes as new claims.
		const before = task.featureListBaseline ?? sanitizeInitializerFeatureList(list, task.goal).list;
		try {
			validateFeatureListDiff(before, list);
		} catch (error) {
			const message = error instanceof Error ? error.message : String(error);
			return {
				ok: false,
				message:
					task.locale === "zh"
						? `任务清单被改动得不安全：${message}`
						: `The task checklist changed in an unsafe way: ${message}`,
			};
		}

		const issue = progressIssue(task, before, list);
		if (issue) {
			try {
				writeFeatureList(task.featureListPath, before);
			} catch {
				return { ok: false, message: `${issue} Could not restore feature-list.json. Repair it before retrying.` };
			}
			return { ok: false, message: `${issue} Restored the previous checklist. Your source edits remain.` };
		}

		task.featureListBaseline = this.cloneFeatureList(list);
		this.safePersist(task);
		return { ok: true };
	}

	recordCheck(taskId: string, check: CheckReceipt | undefined): void {
		const task = this.activeTask;
		if (!task?.awaitingTurn || task.id !== taskId || task.manual || check?.kind !== "test") return;
		task.verification = check;
	}

	recordProof(taskId: string, proof: Proof | undefined): void {
		const task = this.activeTask;
		if (!proof || !task?.awaitingTurn || !task.contract || task.id !== taskId) return;
		const phase = task.phase === "initializer" ? "baseline" : "candidate";
		if (phase !== proof.phase) return;
		const next = { ...task.contract, [phase]: proof };
		if (validContract(next, phase === "candidate")) task.contract = next;
		else this.proofProblem = contractIssue({ ...task, contract: next });
	}

	/** Re-read both workspace and checklist after the local user has confirmed the review. */
	confirmReview(taskId: string, revision: string): GrubTaskSnapshot | undefined {
		const task = this.activeTask;
		if (!task?.manual || !revision || task.id !== taskId || task.awaitingTurn || task.awaitingReview !== revision) return;
		const list = readFeatureList(task.featureListPath);
		if (!list || !allPassing(list) || !isDeepStrictEqual(list, task.featureListBaseline) ||
			workspaceRevision(dirname(dirname(task.harnessDirectory))) !== revision) return;
		task.verification = { kind: "manual", revision, checkedAt: Date.now() };
		task.lastDecision = { status: "complete", summary: task.lastDecision?.summary || "Accepted by the user." };
		task.awaitingReview = undefined;
		return this.terminate("Manually accepted by the user.", "complete");
	}

	/** Only a real passing check on the current code or explicit local acceptance can finish a task. */
	validateCompletion(decision: GrubDecision): { decision: GrubDecision; downgraded: boolean; reason?: string; review?: string } {
		if (decision.status !== "complete" || !this.activeTask) {
			return { decision, downgraded: false };
		}
		const list = readFeatureList(this.activeTask.featureListPath);
		if (!list) {
			const rewritten: GrubDecision = {
				status: "continue",
				summary: decision.summary,
				nextStep:
					this.activeTask.locale === "zh"
						? "任务清单缺失或无效；必须先生成清单，不能直接结束。"
						: "The task checklist is missing or invalid; it must be created before the task can finish.",
			};
			return {
				decision: rewritten,
				downgraded: true,
				reason: this.activeTask.locale === "zh" ? "任务清单缺失或无效" : "the task checklist is missing or invalid",
			};
		}
		if (allPassing(list)) {
			const task = this.activeTask;
			const root = dirname(dirname(task.harnessDirectory));
			const missing = evidenceIssue(list.features);
			let reason: string;
			if (missing) reason = missing;
			else if (!isDeepStrictEqual(list, task.featureListBaseline)) {
				reason = "The checklist changed since validation. Verify the current checklist before completing.";
			} else if (task.contract) {
				const issue = this.proofProblem ?? contractIssue(task);
				if (!issue && task.phase === "execution") return { decision, downgraded: false };
				reason = issue ?? "Complete the changes in the execution phase.";
			} else if (task.manual) {
				const review = workspaceRevision(root);
				reason = review ? "Waiting for local acceptance. Use /grub verify to review the current work." : "Cannot identify the workspace revision for manual review.";
				if (review) return { decision, downgraded: true, reason, review };
			} else if (hasCurrentCheck(task)) {
				return { decision, downgraded: false };
			} else reason = "Run a passing foreground test command on the current workspace before completing this task.";
			return { decision: { status: "continue", summary: decision.summary, nextStep: reason }, downgraded: true, reason };
		}
		const pending = firstPending(list);
		const rewritten: GrubDecision = {
			status: "continue",
			summary: decision.summary,
			nextStep: pending
				? this.activeTask.locale === "zh"
					? `完成待处理 feature：${pending.id}（${pending.description}）`
					: `Complete pending feature: ${pending.id} (${pending.description})`
				: this.activeTask.locale === "zh"
					? "先完成剩余待处理 feature，再声明完成。"
					: "Complete the remaining pending features before declaring done.",
		};
		return {
			decision: rewritten,
			downgraded: true,
				reason:
					this.activeTask.locale === "zh"
						? `清单里还有 ${list.features.length - list.features.filter((f) => f.passes).length} 项未完成`
						: `the checklist still has ${list.features.length - list.features.filter((f) => f.passes).length} unfinished items`,
			};
	}

	finishTurn(decision: GrubDecision): { action: "continue" | "stop"; task?: GrubTaskState; snapshot?: GrubTaskSnapshot; review?: string; reason?: string } {
		if (!this.activeTask) {
			return { action: "stop", snapshot: this.lastTerminalTask };
		}

		const task = this.activeTask;
		const blockedSetup = task.contract && task.phase === "initializer" && decision.status === "blocked";
		if (task.contract && task.phase === "initializer" && !blockedSetup && !task.contract.baseline) {
			return this.recordFailure(this.proofProblem ?? "Verify the baseline on the unchanged source first.");
		}
		const validation = this.validateCompletion(decision);
		decision = validation.decision;
		task.awaitingTurn = false;
		task.consecutiveFailures = 0;
		task.lastError = undefined;
		task.lastDecision = decision;
		task.updatedAt = Date.now();

		if (validation.review) {
			task.lastDecision = { ...decision, status: "continue", nextStep: validation.reason };
			task.awaitingReview = validation.review;
			this.safePersist(task);
			return { action: "stop", review: validation.review, reason: validation.reason };
		}
		if (decision.status === "complete") {
			return {
				action: "stop",
				snapshot: this.terminate(task.locale === "zh" ? "Grub 目标已完成。" : "Grub goal completed.", "complete"),
			};
		}
		if (decision.status === "blocked") {
			task.consecutiveBlockedAttempts += 1;
			if (task.consecutiveBlockedAttempts < BLOCKED_THRESHOLD) {
				// Not enough consecutive blocked turns yet — force continue
				decision = {
					status: "continue",
					summary: decision.summary,
					nextStep: task.locale === "zh"
						? `阻塞报告被拒绝（第 ${task.consecutiveBlockedAttempts}/${BLOCKED_THRESHOLD} 次）。同一个阻塞条件需要连续出现 ${BLOCKED_THRESHOLD} 次才能标记 blocked。请换一种方式尝试推进。`
						: `Blocked report rejected (${task.consecutiveBlockedAttempts}/${BLOCKED_THRESHOLD}). The same blocker must repeat for ${BLOCKED_THRESHOLD} consecutive turns before you may report blocked. Try a different approach.`,
				};
				task.lastDecision = decision;
			} else {
				return {
					action: "stop",
					snapshot: this.stop(task.locale === "zh" ? "Grub 报告任务被阻塞。" : "Grub reported it is blocked.", "blocked"),
				};
			}
		} else {
			// Successful turn — reset blocked counter
			task.consecutiveBlockedAttempts = 0;
		}

		if (task.currentIteration >= task.maxIterations) {
			return {
				action: "stop",
				reason: validation.reason,
				snapshot: this.stop(
					task.locale === "zh"
						? `Grub 达到轮次上限（${task.maxIterations}）。`
						: `Grub hit the iteration limit (${task.maxIterations}).`,
					"failed",
				),
			};
		}

		if (task.phase === "initializer" && !blockedSetup) {
			task.phase = "execution";
		}
		task.currentIteration += 1;
		this.safePersist(task);
		return { action: "continue", task: { ...task }, reason: validation.reason };
	}

	recordFailure(message: string): { action: "continue" | "stop"; task?: GrubTaskState; snapshot?: GrubTaskSnapshot } {
		if (!this.activeTask) {
			return { action: "stop", snapshot: this.lastTerminalTask };
		}

		const task = this.activeTask;
		task.awaitingTurn = false;
		task.consecutiveFailures += 1;
		task.lastError = message;
		task.updatedAt = Date.now();

		// The initializer gets a more forgiving budget: setting up a valid
		// harness is a distinct, retry-friendly activity from execution work.
		const failureLimit =
			task.phase === "initializer"
				? task.maxInitializerFailures ?? DEFAULT_MAX_INITIALIZER_FAILURES
				: task.maxConsecutiveFailures;

		if (task.consecutiveFailures >= failureLimit) {
			return {
				action: "stop",
				snapshot: this.stop(
					task.locale === "zh"
						? `Grub 连续失败 ${task.consecutiveFailures} 次后停止。最近错误：${message}`
						: `Grub stopped after ${task.consecutiveFailures} consecutive failures. Last error: ${message}`,
					"failed",
				),
			};
		}

		if (task.currentIteration >= task.maxIterations) {
			return {
				action: "stop",
				snapshot: this.stop(
					task.locale === "zh"
						? `Grub 达到轮次上限（${task.maxIterations}）。`
						: `Grub hit the iteration limit (${task.maxIterations}).`,
					"failed",
				),
			};
		}

		task.currentIteration += 1;
		this.safePersist(task);
		return { action: "continue", task: { ...task } };
	}

	private generateTaskId(): string {
		return randomBytes(4).toString("hex").slice(0, 8);
	}

	private validateInitializerStructure(list: FeatureList): string | undefined {
		const task = this.activeTask;
		const locale = task?.locale ?? "en";
		const graduationHint =
			locale === "zh"
				? "（产出一份干净的清单后，系统会自动从初始化阶段进入执行阶段，届时才逐个标记 passes。）"
				: " (Once the list is structurally clean, the harness automatically moves from the initializer to the execution phase, where you mark passes one by one.)";
		if (list.features.length < INITIALIZER_MIN_FEATURES || list.features.length > INITIALIZER_MAX_FEATURES) {
			return locale === "zh"
				? `初始化阶段必须生成 ${INITIALIZER_MIN_FEATURES}-${INITIALIZER_MAX_FEATURES} 个 feature。${graduationHint}`
				: `Initializer must produce ${INITIALIZER_MIN_FEATURES}-${INITIALIZER_MAX_FEATURES} features.${graduationHint}`;
		}
		const seen = new Set<string>();
		for (const feature of list.features) {
			if (feature.id === "placeholder-expand-features") {
				return locale === "zh"
					? `初始化阶段必须替换 placeholder feature。${graduationHint}`
					: `Initializer must replace the placeholder feature.${graduationHint}`;
			}
			if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(feature.id)) {
				return locale === "zh" ? `feature id 必须是 kebab-case：${feature.id}` : `feature id must be kebab-case: ${feature.id}`;
			}
			if (seen.has(feature.id)) {
				return locale === "zh" ? `feature id 重复：${feature.id}` : `duplicate feature id: ${feature.id}`;
			}
			seen.add(feature.id);
		}
		return undefined;
	}

	private cloneFeatureList(list: FeatureList): FeatureList {
		return {
			version: list.version,
			goal: list.goal,
			features: list.features.map((feature) => ({
				...feature,
				steps: [...feature.steps],
			})),
		};
	}

	private safePersist(task: GrubTaskState): void {
		try {
			persistState(task);
		} catch (error) {
			// Persistence is best-effort; failure must not break the state machine.
			const message = error instanceof Error ? error.message : String(error);
			// Surface to console so operators can see disk issues.
			console.error(`[Grub] Failed to persist task ${task.id} state: ${message}`);
		}
	}
}
