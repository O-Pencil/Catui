/**
 * [WHO]: AgentTeam registration and dispatch, local task actions, /workflow templates, dashboard and message delivery
 * [FROM]: ExtensionAPI, TeamRuntime, team parser, checkout state, orchestration, presets, workflow templates, team tools and UI helpers
 * [TO]: Consumed by builtin-extensions.ts as default extension
 * [HERE]: extensions/builtin/team/index.ts - AgentTeam extension entry point
 *
 * Commands:
 *   /team                      - List teammates
 *   /team:legacy [rebuild <id>] - Inspect or recreate an unbound identity after local confirmation
 *   /team <task>               - Auto-select team size/roles and start the task
 *   /team:spawn <role> [--name <id>] [--harness] - Create teammate
 *   /team:preset <solo|duo|squad> <task> - Create preset team
 *   /team:send <name> <message>      - Send message to teammate
 *   /team:status [<name>]            - Show status
 *   /team:progress [<name>]          - Show harness progress
 *   /team:psyche [<name>]            - Show psyche weights
 *   /team:dashboard                  - Toggle dashboard widget
 *   /team:task <add|claim|done|block|cancel|list> ... - Manage shared task list
 *   /team:mail <from> <to> <message> - Route teammate-to-teammate mailbox messages
 *   /team:allow-path <name> <path>   - Grant teammate write access to a path prefix
 *   /team:stop <name>                - Stop teammate turn
 *   /team:terminate <name>           - Destroy teammate
 *   /team:approve <request-id>       - Approve permission request
 *   /team:mode <name> <plan|execute|review> - Switch mode
 */

import { join } from "node:path";
import type { ExtensionAPI } from "../../../core/extensions-host/types.js";
import { TeamRuntime } from "./team-runtime.js";
import { listLegacyTeammates, teamProject } from "./team-state-store.js";
import { buildTeamHelp, getTeamArgumentCompletions, parseTeamCommand, VALID_ROLES } from "./team-parser.js";
import type { PersistedTeammate } from "./team-types.js";
import { executePreset, formatPresetResult, PRESETS } from "./team-presets.js";
import { teammateModel } from "./team-runtime-helpers.js";
import { formatHarnessProgress } from "./team-harness.js";
import { formatPsycheWeights } from "./team-psyche.js";
import { createTeamUtterance, parseTeamMentions, runLeaderOrchestration } from "./team-orchestrator.js";
import {
	TEAM_MESSAGE_TYPE,
	clearTeamDashboardTimer,
	createTeamMessageRenderer,
	createTeamObserver,
	emitTeamUtterance,
	formatSpeakerName,
	formatTaskList,
	formatTeammateList,
	formatTeammateStatus,
	setTeamActivity,
	teamPermissionRows,
	toggleTeamDashboard,
	truncateForStatus,
	updateTeamUi,
} from "./team-ui.js";
import { createTeamCreateTool } from "./team-tools/team-create-tool.js";
import { createTeamDeleteTool } from "./team-tools/team-delete-tool.js";
import { registerWorkflows } from "./workflow-template.js";

const teamCommands = {
	"team": "Create or manage teammates",
	"team:legacy": "Inspect unbound teammates or recreate a member without history or grants",
	"team:spawn": "Create a persistent teammate (/team:spawn <role> [--name <name>])",
	"team:send": "Send work or a note to a teammate (/team:send <name> <message>)",
	"team:status": "Show team or teammate status",
	"team:stop": "Stop teammate's current turn",
	"team:terminate": "Remove a teammate",
	"team:approve": "Approve a teammate request",
	"team:mode": "Change how a teammate works (/team:mode <name> <plan|execute|review>)",
	"team:preset": "Create teammates from a preset",
	"team:dashboard": "Toggle the team dashboard",
	"team:progress": "Show teammate progress",
	"team:psyche": "Show teammate decision settings",
	"team:task": "Manage shared team tasks",
	"team:mail": "Send a note from one teammate to another",
	"team:allow-path": "Grant a teammate write access to a path prefix",
};

export default async function teamExtension(api: ExtensionAPI): Promise<void> {
	function show(content: string | string[]): void {
		api.sendMessage({ customType: TEAM_MESSAGE_TYPE, content: Array.isArray(content) ? content.join("\n") : content, display: true });
	}

	const projects = new Map<string, Promise<TeamRuntime>>();
	const getRuntime = (cwd: string): Promise<TeamRuntime> => {
		const project = teamProject(cwd);
		let loaded = projects.get(project.id);
		if (!loaded) {
			const runtime = new TeamRuntime({
				projectRoot: project.root, agentDir: api.agentDir, storageDir: api.agentDir && join(api.agentDir, "teams"),
			});
			loaded = runtime.load().then(() => runtime, error => {
				projects.delete(project.id);
				throw error;
			});
			projects.set(project.id, loaded);
		}
		return loaded;
	};

	api.on("session_shutdown", async () => {
		clearTeamDashboardTimer();
		await Promise.all([...projects.values()].map(async entry => (await entry).dispose()));
		projects.clear();
	});

	api.on("session_ready", async (_event, ctx) => {
		const teamRuntime = await getRuntime(ctx.cwd);
		teamRuntime.setSoulManager(ctx.getSoulManager());
		updateTeamUi(ctx, teamRuntime);
	});

	// Register message renderer
	api.on("session_start", (_event, ctx) => {
		ctx.ui.setWidget("team-dashboard", undefined);
	});

	api.on("session_switch", (_event, ctx) => {
		ctx.ui.setWidget("team-dashboard", undefined);
		ctx.ui.setStatus("team", undefined);
	});

	api.registerMessageRenderer(TEAM_MESSAGE_TYPE, createTeamMessageRenderer());

	// Register LLM-callable tools
	api.registerTool(createTeamCreateTool(getRuntime));
	api.registerTool(createTeamDeleteTool(getRuntime));
	registerWorkflows(api, getRuntime);
	api.supervision?.registerTaskSource?.("team", async ctx => {
		const runtime = await getRuntime(ctx.cwd);
		const tasks = await runtime.listTasks();
		return [
			...teamPermissionRows(runtime),
			...runtime.getAllTeammates().map(member => ({
				id: member.identity.id.slice(0, 12),
				title: member.identity.name,
				status: member.status === "idle" ? member.harness?.phase ?? member.status : member.status,
				detail: member.lastError ?? member.identity.role,
				actions: {
					inspect: () => show(formatTeammateStatus(member)),
					...(member.status === "running" && { stop: async () => {
						if (runtime.getTeammate(member.identity.name)?.identity.id !== member.identity.id) throw new Error("Teammate changed.");
						await runtime.stop(member.identity.name);
						updateTeamUi(ctx, runtime);
					} }),
				},
			})),
			...tasks.map(task => ({
				id: `task-${task.id.slice(0, 12)}`, parentId: task.ownerId?.slice(0, 12), title: task.title, status: task.status, detail: task.ownerName,
				actions: {
					inspect: () => show(formatTaskList([task])),
					...(!["cancelled", "done"].includes(task.status) && { stop: async () => {
						const current = (await runtime.listTasks()).find(item => item.id === task.id);
						if (current?.updatedAt !== task.updatedAt) throw new Error("Team task changed.");
						await runtime.updateTaskStatus(task.id, "cancelled");
					} }),
				},
			})),
		];
	});

	// Register commands
	for (const [commandName, description] of Object.entries(teamCommands)) {
		api.registerCommand(commandName, {
			description,
			getArgumentCompletions: (argumentPrefix, context) => getTeamArgumentCompletions(commandName, argumentPrefix, context),
			handler: async (args: string, ctx) => {
				const teamRuntime = await getRuntime(ctx.cwd);
				const parsed = parseTeamCommand(commandName, args);

				if (!parsed) {
					ctx.ui.notify(`Invalid /team command. Use /team for usage.`, "error");
					return;
				}

				function reportFailure(message: string): void {
					ctx.ui.notify(message, "error");
					show(message);
				}

				switch (parsed.command) {
					case "legacy": {
						if (!ctx.hasUI || ctx.supervised) {
							ctx.ui.notify("Legacy identities can only be reviewed locally.", "warning");
							return;
						}
						const members = await listLegacyTeammates(api.agentDir, VALID_ROLES);
						if (!parsed.target) {
							const lines = members.map(item => `${item.id} · ${item.name} (${item.role})`);
							lines.push(members.length ? "Create a fresh member with /team:legacy rebuild <id>." : "No unbound teammates found.");
							ctx.ui.notify(lines.join("\n"), "info");
							return;
						}
						const selected = members.find(item => item.id === parsed.target);
						if (!selected || teamRuntime.getTeammate(selected.name)) {
							ctx.ui.notify("Unknown legacy ID or a teammate already uses this name.", "warning");
							return;
						}
						const sessionId = ctx.sessionManager.getSessionId();
						if (!await ctx.ui.confirm(`Create ${selected.name} (${selected.role}) in this project?`,
							`Only the name and role from ${selected.id} will be used. The new member starts with default permissions and no history. Original files stay untouched.`)) return;
						const latest = (await listLegacyTeammates(api.agentDir, VALID_ROLES)).find(item => item.id === selected.id);
						if (sessionId !== ctx.sessionManager.getSessionId() || latest?.name !== selected.name ||
							latest.role !== selected.role || teamRuntime.getTeammate(selected.name)) {
							ctx.ui.notify("Team or legacy identity changed. Review the list again.", "warning");
							return;
						}
						await teamRuntime.spawn({ name: selected.name, role: selected.role, baseCwd: ctx.cwd });
						ctx.ui.notify(`Created ${selected.name} in the current project.`, "info");
						updateTeamUi(ctx, teamRuntime);
						return;
					}
					case "help": {
						show(buildTeamHelp());
						break;
					}

					case "auto": {
						if (!parsed.taskDescription) {
							ctx.ui.notify("Usage: /team <task>", "error");
							return;
						}

						setTeamActivity(ctx, [
							"Team: planning multi-agent work...",
							`Task: ${truncateForStatus(parsed.taskDescription)}`,
						]);

						try {
							const observer = createTeamObserver(api, ctx, teamRuntime);
							// Fail before model selection errors could trigger a heuristic fallback.
							ctx.modelForRole?.("classification");
							ctx.modelForRole?.("planning");
							await runLeaderOrchestration(teamRuntime, {
								taskDescription: parsed.taskDescription,
								baseCwd: ctx.cwd,
								model: ctx.model,
								onRuntimeEvent: observer.onEvent,
								classify: (system, task) => ctx.completeSimple(system, task, "classification"),
								completeSimple: (system, task) => ctx.completeSimple(system, task, "planning"),
								modelForTeammate: role => teammateModel(ctx, role),
								emitUtterance: (utterance, options) => emitTeamUtterance(api, utterance, options),
							});
							observer.flush();
							updateTeamUi(ctx, teamRuntime);
						} catch (error: unknown) {
							const message = error instanceof Error ? error.message : String(error);
							reportFailure(`Failed to auto-select team: ${message}`);
							updateTeamUi(ctx, teamRuntime);
						} finally {
							ctx.ui.setWorkingMessage();
						}
						break;
					}

					case "spawn": {
						if (!parsed.role) {
							ctx.ui.notify("Usage: /team:spawn <role> [--name <name>]", "error");
							return;
						}

						show(`Spawning ${parsed.role} teammate${parsed.name ? ` named "${parsed.name}"` : ""}...`);
						ctx.ui.setWorkingMessage(`Team: spawning ${parsed.role} teammate...`);

						try {
							const teammate = await teamRuntime.spawn({
								role: parsed.role,
								name: parsed.name,
								baseCwd: ctx.cwd,
								harnessEnabled: parsed.harnessEnabled,
							});

							const lines = [
								`Teammate spawned successfully:`,
								`  Name: ${teammate.identity.name}`,
								`  Role: ${teammate.identity.role}`,
								`  Mode: ${teammate.mode}`,
								`  Status: ${teammate.status}`,
								...(teammate.harness?.enabled ? [`  Harness: ${teammate.harness.phase}`] : []),
								...(teammate.worktreePath ? [`  Worktree: ${teammate.worktreePath}`] : []),
							];

							show(lines);
							updateTeamUi(ctx, teamRuntime);
						} catch (error: unknown) {
							const message = error instanceof Error ? error.message : String(error);
							reportFailure(`Failed to spawn teammate: ${message}`);
						} finally {
							ctx.ui.setWorkingMessage();
						}
						break;
					}

					case "send": {
						if (!parsed.target || !parsed.message) {
							ctx.ui.notify("Usage: /team:send <name> <message>", "error");
							return;
						}

						setTeamActivity(ctx, [`Team: sending task to ${parsed.target}...`]);
						const targetTeammate = teamRuntime.getTeammate(parsed.target);
						emitTeamUtterance(
							api,
							createTeamUtterance({
								speakerId: "leader",
								speakerLabel: "catui",
								role: "leader",
								kind: "work",
								text: targetTeammate
									? `@${targetTeammate.identity.name} ${parsed.message}`
									: `${parsed.target} ${parsed.message}`,
							}),
						);

						try {
							const observer = createTeamObserver(api, ctx, teamRuntime);
							const result = await teamRuntime.send(parsed.target, parsed.message, teammateModel(ctx, targetTeammate?.identity.role), {
								onEvent: observer.onEvent,
							});
							observer.flush();
							updateTeamUi(ctx, teamRuntime);

							if (result.success) {
								const teammate = teamRuntime.getTeammate(result.teammateName);
								const mentions = parseTeamMentions(result.response, teamRuntime.getAllTeammates());
								emitTeamUtterance(
									api,
									createTeamUtterance({
										speakerId: teammate?.identity.id ?? result.teammateName,
										speakerLabel: teammate ? formatSpeakerName(teammate) : result.teammateName,
										role: teammate?.identity.role ?? "generic",
										kind: mentions.length > 0 ? "handoff" : "result",
										text: result.response,
										mentions,
									}),
									teammate ? { streamKey: `team-stream:${teammate.identity.id}`, replace: true } : undefined,
								);
								for (const mention of mentions) {
									const handoffTarget = teamRuntime.getTeammate(mention.targetLabel) ?? teamRuntime.getTeammate(mention.targetName);
									if (!handoffTarget) continue;
									emitTeamUtterance(
										api,
										createTeamUtterance({
											speakerId: "leader",
											speakerLabel: "catui",
											role: "leader",
											kind: "handoff",
											text: `@${handoffTarget.identity.name} take the handoff from ${teammate ? formatSpeakerName(teammate) : result.teammateName}: ${mention.task}`,
											mentions: [mention],
										}),
									);
									const handoffResult = await teamRuntime.send(
										handoffTarget.identity.name,
										`Handoff from ${teammate ? formatSpeakerName(teammate) : result.teammateName}: ${mention.task}`,
										teammateModel(ctx, handoffTarget.identity.role),
										{ onEvent: observer.onEvent },
									);
									emitTeamUtterance(
										api,
										createTeamUtterance({
											speakerId: handoffTarget.identity.id,
											speakerLabel: formatSpeakerName(handoffTarget),
											role: handoffTarget.identity.role,
											kind: handoffResult.success ? "result" : "work",
											text: handoffResult.response || handoffResult.error || "No response.",
										}),
										{ streamKey: `team-stream:${handoffTarget.identity.id}`, replace: true },
									);
								}
							} else {
								reportFailure(`Teammate ${result.teammateName} failed: ${result.error ?? "Unknown error"}`);
							}
						} catch (error: unknown) {
							const message = error instanceof Error ? error.message : String(error);
							reportFailure(`Failed to send message: ${message}`);
							updateTeamUi(ctx, teamRuntime);
						} finally {
							ctx.ui.setWorkingMessage();
						}
						break;
					}

					case "list":
					case "status": {
						if (!parsed.target) {
							show(formatTeammateList(teamRuntime.getAllTeammates()));
							break;
						}
						const teammate = teamRuntime.getTeammate(parsed.target);
						if (teammate) show(formatTeammateStatus(teammate));
						else ctx.ui.notify(`Teammate "${parsed.target}" not found`, "error");
						break;
					}

					case "stop":
					case "terminate": {
						if (!parsed.target) {
							ctx.ui.notify(`Usage: /team:${parsed.command} <name>`, "error");
							return;
						}
						const success = await teamRuntime[parsed.command](parsed.target);
						updateTeamUi(ctx, teamRuntime);
						if (!success) {
							ctx.ui.notify(`Teammate "${parsed.target}" not found`, "error");
						} else {
							show(parsed.command === "stop"
								? `Stopped ${parsed.target}'s current turn.`
								: `Terminated teammate "${parsed.target}".`);
						}
						break;
					}

					case "mode": {
						if (!parsed.target || !parsed.mode) {
							ctx.ui.notify("Usage: /team:mode <name> <plan|execute|review>", "error");
							return;
						}

						const result = await teamRuntime.setMode(parsed.target, parsed.mode);
						updateTeamUi(ctx, teamRuntime);
						if (!result.ok) {
							ctx.ui.notify(`Teammate "${parsed.target}" not found`, "error");
							break;
						}
						if (result.pending) {
							show(`Mode change for ${parsed.target} → ${parsed.mode} requires approval.\n` +
									`Approve with: /team:approve ${result.pending.requestId}`);
						} else {
							show(`Changed ${parsed.target}'s mode to "${parsed.mode}".`);
						}
						break;
					}

					case "approve": {
						if (!parsed.requestId) {
							// No id → list pending requests for convenience.
							const pending = teamRuntime.getPermissionStore().listPending();
							if (pending.length === 0) {
								show("No pending permission requests.");
							} else {
								const lines = ["Pending permission requests:", ""];
								for (const req of pending) {
									lines.push(`  ${req.id}`);
									lines.push(`    teammate: ${req.teammateName}`);
									lines.push(`    action:   ${req.action}`);
									lines.push(`    detail:   ${req.detail}`);
								}
								lines.push("", "Approve with: /team:approve <id>");
								show(lines);
							}
							break;
						}

						const ok = teamRuntime.approvePermission(parsed.requestId);
						if (ok) {
							show(`Approved request ${parsed.requestId}.`);
						} else {
							ctx.ui.notify(
								`Permission request "${parsed.requestId}" not found or already resolved.`,
								"error",
							);
						}
						break;
					}

					case "preset": {
						if (!parsed.presetName || !parsed.taskDescription) {
							ctx.ui.notify("Usage: /team:preset <solo|duo|squad> <task>", "error");
							return;
						}

						show(`Creating "${parsed.presetName}" preset...`);
						setTeamActivity(ctx, [
							`Team: creating "${parsed.presetName}" preset...`,
							`Task: ${truncateForStatus(parsed.taskDescription)}`,
						]);

						try {
							const observer = createTeamObserver(api, ctx, teamRuntime);
							const result = await executePreset(
								teamRuntime,
								parsed.presetName,
								parsed.taskDescription,
								ctx.cwd,
								teammateModel(ctx, PRESETS[parsed.presetName].autoStart ? PRESETS[parsed.presetName].teammates[0]?.role : undefined),
								observer.onEvent,
							);
							observer.flush();
							show(formatPresetResult(result));
							updateTeamUi(ctx, teamRuntime);
						} catch (error: unknown) {
							const message = error instanceof Error ? error.message : String(error);
							reportFailure(`Failed to execute preset: ${message}`);
							updateTeamUi(ctx, teamRuntime);
						} finally {
							ctx.ui.setWorkingMessage();
						}
						break;
					}

					case "progress":
					case "psyche": {
						const teammates = parsed.target
							? [teamRuntime.getTeammate(parsed.target)].filter((t): t is PersistedTeammate => Boolean(t))
							: teamRuntime.getAllTeammates();
						if (parsed.target && teammates.length === 0) {
							ctx.ui.notify(`Teammate "${parsed.target}" not found`, "error");
							return;
						}
						if (parsed.command === "psyche") {
							show(teammates.map(t => `${t.identity.name}: ${formatPsycheWeights(t.psyche)}`));
						} else {
							const lines = teammates.flatMap(teammate => [
								`Teammate: ${teammate.identity.name}`,
								...formatHarnessProgress(teammate.harness),
								"",
							]);
							show(lines.join("\n").trimEnd());
						}
						break;
					}

					case "dashboard": {
						const visible = toggleTeamDashboard(ctx, teamRuntime);
						show(`Team dashboard ${visible ? "enabled" : "disabled"}.`);
						break;
					}

					case "task": {
						if (!parsed.taskAction) {
							ctx.ui.notify("Usage: /team:task <list|add|claim|done|block|cancel> ...", "error");
							return;
						}
						if (parsed.taskAction === "list") {
							const tasks = await teamRuntime.listTasks();
							show(formatTaskList(tasks));
							break;
						}
						if (parsed.taskAction === "add") {
							if (!parsed.taskTitle) {
								ctx.ui.notify("Usage: /team:task add <title>", "error");
								return;
							}
							const task = await teamRuntime.addTask(parsed.taskTitle);
							show(`Added task ${task.id}: ${task.title}`);
							break;
						}
						if (parsed.taskAction === "claim") {
							if (!parsed.taskId || !parsed.target) {
								ctx.ui.notify("Usage: /team:task claim <id> <name>", "error");
								return;
							}
							const task = await teamRuntime.claimTask(parsed.taskId, parsed.target);
							if (!task) {
								ctx.ui.notify(`Task or teammate not found: ${parsed.taskId}`, "error");
								return;
							}
							show(`Claimed ${task.id} for ${task.ownerName}: ${task.title}`);
							break;
						}
						if (!parsed.taskId) {
							ctx.ui.notify(`Usage: /team:task ${parsed.taskAction} <id>`, "error");
							return;
						}
						const status = { done: "done", block: "blocked", cancel: "cancelled" } as const;
						const task = await teamRuntime.updateTaskStatus(parsed.taskId, status[parsed.taskAction]);
						if (!task) {
							ctx.ui.notify(`Task not found: ${parsed.taskId}`, "error");
							return;
						}
						show(`Updated ${task.id} to ${task.status}: ${task.title}`);
						break;
					}

					case "mail": {
						if (!parsed.from || !parsed.to || !parsed.message) {
							ctx.ui.notify("Usage: /team:mail <from> <to> <message>", "error");
							return;
						}
						const ok = await teamRuntime.sendTeammateMail(parsed.from, parsed.to, parsed.message);
						if (!ok) {
							ctx.ui.notify(`Could not route mail from ${parsed.from} to ${parsed.to}`, "error");
							return;
						}
						show(`Routed mail ${parsed.from} -> ${parsed.to}.`);
						break;
					}

					case "allow-path": {
						if (!parsed.target || !parsed.path) {
							ctx.ui.notify("Usage: /team:allow-path <name> <path>", "error");
							return;
						}
						const allowedPath = await teamRuntime.allowPath(parsed.target, parsed.path);
						if (!allowedPath) {
							ctx.ui.notify(`Teammate "${parsed.target}" not found`, "error");
							return;
						}
						show(`Granted ${parsed.target} write access to ${allowedPath}`);
						break;
					}
				}
			},
		});
	}
}
