/**
 * [WHO]: Provides formatStatusJson(), formatTaskState(), formatSnapshot(), describeDecision(), describeTerminalSnapshot(), describeTaskState(), buildCompletionReport()
 * [FROM]: Local feature list, translations, task types and contract proof summaries
 * [TO]: Consumed by ./index.ts and tests for status/result rendering
 * [HERE]: extensions/builtin/grub/grub-format.ts - user-facing formatting boundary for Grub status messages
 */

import { readFeatureList } from "./grub-feature-list.js";
import { contractSummary } from "./verification/verification.js";
import { formatDuration, grubText, type GrubLocale } from "./grub-i18n.js";
import type { GrubControllerState, GrubDecision, GrubTaskSnapshot, GrubTaskState } from "./grub-types.js";

export function formatStatusJson({ active, lastTerminal }: GrubControllerState): string {
	// Expose the original field for repair consumers, but persist just one contract.
	const status = (task?: GrubTaskState | GrubTaskSnapshot) =>
		task?.contract?.kind === "bugfix" ? { ...task, bugfix: task.contract } : task;
	return JSON.stringify({ active: status(active), lastTerminal: status(lastTerminal) }, null, 2);
}

const EMPTY_USAGE = {
	input: 0,
	output: 0,
	cacheRead: 0,
	cacheWrite: 0,
	totalTokens: 0,
	cost: { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0 },
};

function formatRunStats(snapshot: GrubTaskSnapshot, locale: GrubLocale): string[] {
	const text = grubText(locale);
	const usage = snapshot.cumulativeUsage ?? EMPTY_USAGE;
	const total = snapshot.cumulativeUsage?.cost?.total ?? usage.cost.total;
	const lines: string[] = [`${text.prefix} ${text.statsHeading}`];
	lines.push(`  ${text.statDuration(snapshot.cumulativeDurationMs ?? 0)}`);
	lines.push(`  ${text.statTurns(snapshot.cumulativeTurnCount ?? 0)}`);
	lines.push(`  ${text.statToolCalls(snapshot.cumulativeToolCallCount ?? 0)}`);
	lines.push(`  ${text.statTokens(usage)}`);
	if (total > 0) {
		lines.push(`  ${text.statCost(total)}`);
	}
	return lines;
}

function formatRecap(snapshot: GrubTaskSnapshot, locale: GrubLocale): string[] {
	const text = grubText(locale);
	const lines: string[] = [`${text.prefix} ${text.recapHeading}`];
	const summary = snapshot.lastDecision?.summary?.trim();
	if (summary) {
		for (const line of summary.split(/\r?\n/)) {
			lines.push(`  ${line}`);
		}
	} else {
		lines.push(`  ${text.recapEmpty}`);
	}
	return lines;
}

export function formatTaskState(task: GrubTaskState): string {
	const text = grubText(task.locale ?? "en");
	const list = readFeatureList(task.featureListPath);
	const lines = [
		`${text.prefix} ${text.activeTask} ${task.id}`,
		`${text.task}: ${task.goal}`,
		`${text.state}: ${describeTaskState(task.status, task.phase, task.awaitingTurn, task.locale)}`,
		`${text.round}: ${task.currentIteration}/${task.maxIterations}`,
		task.contract ? contractSummary(task.contract) :
			task.awaitingReview ? "Waiting for local approval with /grub verify" :
			task.manual ? "Manual review required" : "Automated check required",
	];

	if (list) {
		const total = list.features.length;
		const passing = list.features.filter((feature) => feature.passes).length;
		lines.push(text.featuresPassing(passing, total));
	} else {
		lines.push(text.unknownProgress);
	}

	if (task.lastDecision?.summary) lines.push(`${text.lastUpdate}: ${task.lastDecision.summary}`);
	if (task.lastDecision?.nextStep) lines.push(`${text.next}: ${task.lastDecision.nextStep}`);
	if (task.lastError) lines.push(`${text.lastIssue}: ${task.lastError}`);
	lines.push(`${text.savedIn}: ${task.harnessDirectory}`);
	lines.push(`${text.taskFiles}: ${task.featureListPath}, ${task.progressLogPath}`);
	lines.push(text.advancedJson);

	return lines.join("\n");
}

export function formatSnapshot(snapshot: GrubTaskSnapshot): string {
	const locale = snapshot.locale ?? "en";
	const text = grubText(locale);
	const lines = [
		`${text.prefix} ${text.lastTask} ${snapshot.id}`,
		`${text.task}: ${snapshot.goal}`,
		`${text.state}: ${describeTaskState(snapshot.status, snapshot.phase, false, locale)}`,
		`${text.round}: ${snapshot.completedIterations}`,
		`${text.updated}: ${formatDate(snapshot.updatedAt, locale)}`,
	];
	const receipt = snapshot.verification;
	if (snapshot.contract) lines.push(contractSummary(snapshot.contract));
	if (receipt) {
		const check = receipt.kind === "manual" ? "Accepted manually" : `${receipt.check} (exit ${receipt.exitCode})`;
		lines.push(`${check} · ${receipt.revision.slice(0, 12)} · ${formatDate(receipt.checkedAt, locale)}`);
	}

	const list = readFeatureList(snapshot.featureListPath);
	if (list) {
		const passing = list.features.filter((feature) => feature.passes).length;
		const pending = list.features.filter((feature) => !feature.passes);
		lines.push(text.featuresPassing(passing, list.features.length));
		if (pending.length > 0) {
			const visible = pending.slice(0, 8).map((feature) => feature.id);
			lines.push(text.remainingFeatures(visible, pending.length - visible.length));
		}
	}

	if (snapshot.lastDecision?.summary) lines.push(`${text.lastUpdate}: ${snapshot.lastDecision.summary}`);
	// A completed task must not echo a "next step": the protocol has ended and
	// echoing remaining work keeps steering later conversation back into grub
	// mode. Other terminal states legitimately show what remains.
	if (snapshot.status !== "complete" && snapshot.lastDecision?.nextStep) {
		lines.push(`${text.next}: ${snapshot.lastDecision.nextStep}`);
	}
	if (snapshot.lastError) lines.push(`${text.lastIssue}: ${snapshot.lastError}`);
	lines.push(`${text.savedIn}: ${snapshot.harnessDirectory}`);
	lines.push(`${text.taskFiles}: ${snapshot.featureListPath}, ${snapshot.progressLogPath}`);

	if (hasRunStats(snapshot)) {
		lines.push(...formatRunStats(snapshot, locale));
		lines.push(...formatRecap(snapshot, locale));
	}

	return lines.join("\n");
}

function hasRunStats(snapshot: GrubTaskSnapshot): boolean {
	if ((snapshot.cumulativeTurnCount ?? 0) > 0) return true;
	if ((snapshot.cumulativeToolCallCount ?? 0) > 0) return true;
	if ((snapshot.cumulativeDurationMs ?? 0) > 0) return true;
	const usage = snapshot.cumulativeUsage;
	if (usage && (usage.totalTokens > 0 || usage.input > 0 || usage.output > 0)) return true;
	return false;
}

export function describeDecision(decision: GrubDecision, locale: GrubLocale): string {
	const text = grubText(locale);
	const lines = [`${text.prefix} ${text.lastUpdate}: ${decision.summary}`];
	// Same rule as for terminal snapshots: a completed task has no next step.
	if (decision.status !== "complete" && decision.nextStep) {
		lines.push(`${text.nextStep}: ${decision.nextStep}`);
	}
	return lines.join("\n");
}

/**
 * One-line completion report for the chat stream: runtime, turns, tool calls,
 * and token totals. Returns undefined when the task did not complete or no
 * run metrics were accumulated (e.g. metric folding was skipped).
 */
export function buildCompletionReport(snapshot: GrubTaskSnapshot): string | undefined {
	if (snapshot.status !== "complete" || !hasRunStats(snapshot)) return undefined;
	const text = grubText(snapshot.locale ?? "en");
	const usage = snapshot.cumulativeUsage ?? EMPTY_USAGE;
	return text.completionReport(
		formatDuration(snapshot.cumulativeDurationMs ?? 0),
		snapshot.cumulativeTurnCount ?? 0,
		snapshot.cumulativeToolCallCount ?? 0,
		{ input: usage.input, output: usage.output, totalTokens: usage.totalTokens },
	);
}

export function describeTerminalSnapshot(snapshot: GrubTaskSnapshot | undefined, locale: GrubLocale): string {
	if (!snapshot) return `${grubText(locale).prefix} ${grubText(locale).noActive}`;
	return formatSnapshot(snapshot);
}

export function describeTaskState(
	status: GrubTaskState["status"],
	phase: GrubTaskState["phase"],
	awaitingTurn: boolean,
	locale: GrubLocale,
): string {
	const text = grubText(locale);
	if (status === "complete") return text.finished;
	if (status === "blocked") return text.blocked;
	if (status === "stopped") return text.stoppedState;
	if (status === "failed") return text.failed;
	if (awaitingTurn) return text.waiting;
	if (phase === "initializer") return text.preparing;
	return text.working;
}

function formatDate(timestamp: number, locale: GrubLocale): string {
	return new Date(timestamp).toLocaleString(locale === "zh" ? "zh-CN" : "en-US");
}
