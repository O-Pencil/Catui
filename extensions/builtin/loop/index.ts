/**
 * [WHO]: loop extension default export, local schedule and feed approval controls
 * [FROM]: Node file and path APIs, @catui/tui, extension types, ./cron scheduler and tasks, ./cron-tools, ./loop-skill
 * [TO]: Auto-loaded by builtin-extensions.ts as a default extension
 * [HERE]: extensions/builtin/loop/index.ts - extension entry; /loop command, CronCreate/Delete/List tools, scheduler wiring
 *
 * Loop extension — registers /loop command, CronCreate/Delete/List tools,
 * and the unified cron scheduler.
 *
 * Modeled on Claude Code's cron/loop system (1:1 port of structure, paths
 * diverged — see migrateLegacyCronTasks):
 * - /loop skill (src/skills/bundled/loop.ts) → registered as /loop command
 * - CronCreate/Delete/List tools (src/tools/ScheduleCronTool/)
 * - Cron scheduler (src/utils/cronScheduler.ts)
 * - Cron task storage (src/utils/cronTasks.ts)
 * - Cron parser (src/utils/cron.ts)
 * - Scheduler lock (src/utils/cronTasksLock.ts)
 */

import { copyFile, mkdir, unlink } from "node:fs/promises";
import { join } from "node:path";
import { Box, Text } from "@catui/tui";
import type { ExtensionAPI } from "../../../core/extensions-host/types.js";
import type { Component } from "@catui/tui";
import { createCronScheduler } from "./cron/cron-scheduler.js";
import { approveCheck, approvedCheck, revokeCheck } from "./cron/approved-check.js";
import { createCronCreateTool, createCronDeleteTool, createCronListTool } from "./cron-tools/index.js";
import { buildLoopPrompt, getLoopUsageMessage } from "./loop-skill.js";
import { listAllCronTasks, removeCronTasks } from "./cron/cron-tasks.js";

const LOOP_CUSTOM_TYPE = "loop";
const LOOP_COMMAND_COMPLETIONS = [
	{ value: "approve", label: "approve", description: "Approve a frozen feed check for a durable task" },
	{ value: "revoke", label: "revoke", description: "Revoke a scheduled feed check" },
	{ value: "every", label: "every", description: "Schedule a prompt with natural interval syntax" },
	{ value: "status", label: "status", description: "Show scheduled tasks" },
	{ value: "delete", label: "delete", description: "Delete a scheduled task" },
	{ value: "--quiet", label: "--quiet", description: "Hide per-run messages" },
];

// Per-session state
const apiByBus = new WeakMap<object, ExtensionAPI>();

function notify(api: ExtensionAPI, message: string, type: "info" | "warning" | "error" = "info"): void {
	api.sendMessage({
		customType: LOOP_CUSTOM_TYPE,
		content: message,
		display: true,
		details: { message, level: type, timestamp: Date.now() },
	});
}

// ============================================================================
// One-shot migration: <project>/.claude/scheduled_tasks.{json,lock} → <agentDir>/cron/
// ============================================================================
//
// Catui v1.2.2 moved durable cron state from the project tree (under
// .claude/, following Claude Code's port) into the agent config dir. The
// legacy project-level files are agent state, not project state — keeping
// them in the project tree caused the same kind of pollution we removed
// for token-save. Migrate once on first load after the upgrade.

const LEGACY_PROJECT_FILES = [
	".claude/scheduled_tasks.json",
	".claude/scheduled_tasks.lock",
] as const;

async function migrateLegacyCronTasks(projectCwd: string, agentDir: string): Promise<void> {
	try {
		await mkdir(join(agentDir, "cron"), { recursive: true });
		for (const rel of LEGACY_PROJECT_FILES) {
			const legacyPath = join(projectCwd, rel);
			const destPath = join(agentDir, rel === ".claude/scheduled_tasks.json" ? "cron/scheduled_tasks.json" : "cron/scheduled_tasks.lock");
			try {
				await copyFile(legacyPath, destPath);
				await unlink(legacyPath);
			} catch {
				// missing legacy file is fine; copy errors are best-effort
			}
		}
		// Best-effort: drop the now-empty .claude/ subdir left behind in the
		// project tree. Non-empty dirs are ignored by rmdir.
		try {
			const { rmdir } = await import("node:fs/promises");
			await rmdir(join(projectCwd, ".claude"));
		} catch {
			// ignore
		}
	} catch {
		// Migration must never break the agent startup.
	}
}

// ============================================================================
// Extension entry point
// ============================================================================

export default async function loopExtension(api: ExtensionAPI) {
	const bus = api.events;
	apiByBus.set(bus, api);

	await migrateLegacyCronTasks(api.cwd, api.agentDir);

	// =========================================================================
	// Register Cron tools (1:1 port of CC ScheduleCronTool)
	// =========================================================================
	api.registerTool(createCronCreateTool());
	api.registerTool(createCronDeleteTool());
	api.registerTool(createCronListTool());

	// =========================================================================
	// Message renderer for cron-triggered messages
	// =========================================================================
	api.registerMessageRenderer(LOOP_CUSTOM_TYPE, (message, _options, theme): Component => {
		const text =
			typeof message.content === "string"
				? message.content
				: message.content
						.filter((part): part is { type: "text"; text: string } => part.type === "text")
						.map((part) => part.text)
						.join("\n");

		const level =
			typeof message.details === "object" && message.details !== null && "level" in message.details
				? ((message.details as { level?: string }).level ?? "info")
				: "info";
		const colorKey = level === "error" ? "error" : level === "warning" ? "warning" : "dim";

		const box = new Box(1, 1, (value) => theme.bg("customMessageBg", value));
		box.addChild(new Text(theme.fg(colorKey, text), 0, 0));
		return box;
	});

	// =========================================================================
	// Create cron scheduler (1:1 port of CC cronScheduler.ts)
	// =========================================================================
	const scheduler = createCronScheduler({
		precheck: approvedCheck(api.agentDir),
		onFire: (prompt: string) => {
			// Fire: send the prompt as a follow-up user message
			// Matches CC's REPL behavior where onFire enqueues the prompt
			const currentApi = apiByBus.get(bus);
			if (currentApi) {
				currentApi.sendUserMessage(prompt, { deliverAs: "followUp" });
				notify(currentApi, `Fired scheduled task: ${prompt.slice(0, 80)}`, "info");
			}
		},
		isLoading: () => !api.isIdle(),
		dir: api.agentDir,
	});
	api.supervision?.registerTaskSource?.("loop", async ctx => (await listAllCronTasks(ctx.agentDir)).map(job => ({
		id: job.id, title: job.prompt, status: "scheduled", detail: job.cron,
		actions: {
			stop: async () => {
				if (await ctx.ui.confirm("Remove scheduled task?", job.prompt)) {
					await removeCronTasks([job.id], ctx.agentDir);
					ctx.ui.notify("Scheduled task removed.", "info");
				}
			},
		},
	})));

	// =========================================================================
	// Session lifecycle
	// =========================================================================
	api.on("session_start", () => scheduler.start());

	api.on("session_shutdown", async () => {
		await scheduler.stop();
		apiByBus.delete(bus);
	});

	// =========================================================================
	// /loop command handler
	//
	// 1:1 port of CC's bundled loop skill:
	// - Empty args → show usage
	// - With args → build skill prompt and send as user message for model to process
	// The model will parse the interval, call CronCreate, confirm, and execute.
	// =========================================================================
	api.registerCommand("loop", {
		description:
			"Run a prompt or slash command on a recurring interval (e.g. /loop 5m /foo, defaults to 10m)",
		getArgumentCompletions: (argumentPrefix, context) => {
			const prefix = argumentPrefix.trim().toLowerCase();
			if (prefix.startsWith("--")) {
				const values = LOOP_COMMAND_COMPLETIONS.filter((item) => item.value.startsWith(prefix));
				return values.length > 0 ? values : null;
			}
			if (context && context.tokenIndex > 0) return null;
			const values = LOOP_COMMAND_COMPLETIONS.filter((item) => !item.value.startsWith("--") && item.value.startsWith(prefix));
			return values.length > 0 ? values : null;
		},
		handler: async (args: string, ctx) => {
			const trimmed = args.trim();
			const [action, id, runId, extra] = trimmed.split(/\s+/u);
			if (action === "approve" || action === "revoke") {
				try {
					if (ctx.supervised || (action === "approve" && !ctx.hasUI)) {
						throw new Error("Use a local interactive session to manage scheduled feed checks.");
					}
					if (!id || extra || (action === "approve") !== Boolean(runId)) {
						throw new Error("Use /loop approve <taskId> <runId> or /loop revoke <taskId>.");
					}
					if (action === "revoke") {
						await revokeCheck(api.agentDir, id);
						notify(api, "Scheduled feed check revoked.");
					} else {
						const approved = await approveCheck(api.agentDir, api.cwd, id, runId,
							(title, message) => ctx.ui.confirm(title, message));
						notify(api, approved ? "Scheduled feed check approved." : "Scheduled feed check declined.");
					}
				} catch (error) {
					notify(api, error instanceof Error ? error.message : "Feed check command failed.", "error");
				}
				return;
			}

			if (!trimmed) {
				notify(api, getLoopUsageMessage(), "warning");
				return;
			}

			// Build the skill prompt (1:1 port of CC skills/bundled/loop.ts)
			// This instructs the model to parse the interval, convert to cron,
			// call CronCreate, confirm, and execute the prompt immediately.
			const prompt = buildLoopPrompt(trimmed);
			api.sendUserMessage(prompt, { deliverAs: "followUp" });
		},
	});
}
