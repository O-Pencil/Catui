/**
 * [WHO]: Provides resolveGrubTurn(), GrubTurnResult and decision-aware checklist validation
 * [FROM]: Depends on ./grub-controller, ./grub-decision, ./grub-format, ./grub-i18n for turn-end state transitions
 * [TO]: Consumed by ./index.ts and tests for /grub agent_end orchestration
 * [HERE]: extensions/builtin/grub/grub-turn.ts - pure orchestration boundary for one completed Grub assistant turn
 */

import { GrubController } from "./grub-controller.js";
import { extractGrubDecision } from "./grub-decision.js";
import { buildCompletionReport, describeDecision, describeTerminalSnapshot } from "./grub-format.js";
import { grubText } from "./grub-i18n.js";

export interface GrubTurnEvent {
	message: string;
	level: "info" | "warning" | "error";
}

export interface GrubTurnResult {
	events: GrubTurnEvent[];
	dispatchNext: boolean;
}

export function resolveGrubTurn(controller: GrubController, assistantText: string): GrubTurnResult {
	const activeTask = controller.getActiveTask();
	if (!activeTask?.awaitingTurn) {
		return { events: [], dispatchNext: false };
	}

	const text = grubText(activeTask.locale);
	if (!assistantText) {
		return handleFailure(controller, text.failedNoAssistant, text.iterationFailedRetry);
	}

	const parsedDecision = extractGrubDecision(assistantText);
	if (!parsedDecision) {
		return handleFailure(
			controller,
			text.invalidLoopState,
			text.loopStateFormatHint,
		);
	}

	const featureListValidation = controller.validateFeatureListAfterTurn(parsedDecision);
	if (!featureListValidation.ok) {
		return handleFailure(controller, featureListValidation.message, () => `${text.prefix} ${featureListValidation.message}`);
	}

	const events: GrubTurnEvent[] = [];
	const next = controller.finishTurn(parsedDecision);
	if (next.review) return { events: [{ message: next.reason!, level: "info" }], dispatchNext: false };
	const decision = next.task?.lastDecision ?? next.snapshot?.lastDecision ?? parsedDecision;
	if (parsedDecision.status === "complete" && decision.status !== "complete") {
		events.push({
			message: text.prematureComplete(
				next.reason ?? decision.nextStep ?? "Pending features remain.",
			),
			level: "warning",
		});
	}

	events.push({ message: describeDecision(decision, activeTask.locale), level: "info" });

	if (next.action === "stop") {
		// A completed run gets a one-line stats report in the chat stream;
		// other terminal states keep the detailed snapshot as the primary
		// diagnostic surface.
		if (decision.status === "complete" && next.snapshot) {
			const report = buildCompletionReport(next.snapshot);
			if (report) {
				events.push({ message: report, level: "info" });
			}
		}
		events.push({
			message: describeTerminalSnapshot(next.snapshot, activeTask.locale),
			level: decision.status === "complete" ? "info" : "warning",
		});
		// Explicit protocol exit: once a terminal decision is reached, the loop
		// state requirement must not leak into the rest of the conversation.
		events.push({ message: text.protocolExit, level: "info" });
		return { events, dispatchNext: false };
	}

	return { events, dispatchNext: true };
}

function handleFailure(
	controller: GrubController,
	failureMessage: string,
	retryMessage: (iteration: number | undefined) => string,
): GrubTurnResult {
	const activeTask = controller.getActiveTask();
	const locale = activeTask?.locale ?? "en";
	const failure = controller.recordFailure(failureMessage);
	if (failure.action === "stop") {
		return {
			events: [
				{ message: describeTerminalSnapshot(failure.snapshot, locale), level: "warning" },
				{ message: grubText(locale).protocolExit, level: "info" },
			],
			dispatchNext: false,
		};
	}

	return {
		events: [{ message: retryMessage(failure.task?.currentIteration), level: "warning" }],
		dispatchNext: true,
	};
}
