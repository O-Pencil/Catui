/**
 * [WHO]: Memory command, project storage and extension registration limits
 * [FROM]: catui-protocol, profile configuration, adaptive learning, NanoMemEngine and Node path primitives
 * [TO]: NanoMem extension factory
 * [HERE]: packages/mem-core/src/memory-policy.ts - local controls and per-factory state
 */
import { createHash } from "node:crypto";
import { existsSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ExtensionAPI, ExtensionContext, HookEventName, HookHandler } from "catui-protocol";
import { getConfig } from "./config.js";
import { NanoMemEngine } from "./engine.js";
import { forgetLearning, loadLearning, learningReport } from "./adaptive/learning.js";

function projectRoot(cwd: string): string {
	const canonical = realpathSync(cwd);
	let dir = canonical;
	while (true) {
		if (existsSync(join(dir, ".git"))) return dir;
		if (dirname(dir) === dir) return canonical;
		dir = dirname(dir);
	}
}

type LocalContext = ExtensionContext & {
	supervised?: boolean;
	isIdle?(): boolean;
	ui: { confirm?(title: string, message: string): Promise<boolean> };
};

export function memoryPolicy(host: ExtensionAPI) {
	const mode = process.env.CATUI_MEMORY_MODE ?? "auto";
	const scoped = process.env.CATUI_MEMORY_SCOPE === "project";
	const cwd = (host as ExtensionAPI & { cwd?: string }).cwd ?? process.cwd();
	const root = scoped && mode !== "off" ? projectRoot(cwd) : cwd;
	const readOnly = mode === "read-only";
	const scope = scoped ? "project" : "agent";
	const state = {
		paused: false, resumed: false, readOnly, generation: 0,
		share: !scoped && process.env.NANOMEM_TRANSFER === "1",
		experiment: !readOnly && process.env.NANOMEM_EXPERIMENT === "1",
		explanation: [] as string[],
	};
	if (mode === "off") {
		host.registerCommand("memory", {
			description: "Show the memory policy",
			handler: (_, ctx) => ctx.ui.notify("Memory is off. No NanoMem recall or learning.", "info"),
		});
		return;
	}
	const memoryDir = scoped
		? join(getConfig().memoryDir, "projects", createHash("sha256").update(root).digest("hex"))
		: getConfig().memoryDir;
	const engine = new NanoMemEngine({ memoryDir });
	const pending = new Set<Promise<unknown>>();
	function track<T>(work: Promise<T>): Promise<T> {
		pending.add(work);
		const done = () => pending.delete(work);
		work.then(done, done);
		return work;
	}
	const usage = "/memory [status|explain|learning [id]|pause|resume|forget <id>]";
	host.registerCommand("memory", {
		description: "Inspect memory, pause recall and learning, or forget a saved entry",
		getArgumentCompletions(prefix, ctx) {
			if ((ctx?.tokenIndex ?? 0) > 0) return null;
			const actions = ["status", "explain", state.paused ? "resume" : "pause"];
			if (!state.paused) actions.push("learning");
			if (!readOnly && !state.paused) actions.push("forget");
			// Enter should submit a complete argument without a second keystroke.
			if (actions.includes(prefix)) return null;
			return actions.filter(value => value.startsWith(prefix)).map(value => ({ value, label: value }));
		},
		handler: async (args, context) => {
			const ctx = context as LocalContext;
			const [action, id, extra] = (args ?? "").trim().split(/\s+/);
			const status = () => `Memory ${mode} (${scope})${state.paused ? " paused" : ""}`;
			if (!action || action === "status") {
				ctx.ui.notify([status(), "Storage " + memoryDir, "Class transfer " + (state.share ? "on" : "off")
					+ " · randomized trials " + (state.experiment ? "on" : "off"), usage].join("\n"), "info");
				return;
			}
			if (action === "learning" && !state.paused && !extra) {
				ctx.ui.notify(learningReport(await track(loadLearning(memoryDir, root)), id), "info");
				return;
			}
			if (action === "explain") {
				ctx.ui.notify([status(), ...(state.explanation.length ? state.explanation : ["No recall in the last prompt."])].join("\n"), "info");
				return;
			}
			if (ctx.supervised || !ctx.hasUI || ctx.isIdle?.() === false) {
				ctx.ui.notify("Use the local terminal while idle to change memory.", "warning");
				return;
			}
			if (action === "pause" || action === "resume") {
				if (state.paused && action === "resume") state.resumed = true;
				state.paused = action === "pause";
				state.generation++;
				state.explanation = [];
				ctx.ui.setStatus("memory", state.paused ? "Memory paused" : undefined);
				ctx.ui.notify(status() + (pending.size ? ". Existing jobs may finish." : ""), "info");
				return;
			}
			if (action !== "forget" || !id || extra || !/^[a-zA-Z0-9_.:-]{1,200}$/.test(id)) {
				ctx.ui.notify(usage, "warning");
				return;
			}
			if (readOnly || state.paused || !ctx.ui.confirm || pending.size) {
				ctx.ui.notify("Forgetting requires idle, writable memory and local confirmation.", "warning");
				return;
			}
			if (!await ctx.ui.confirm("Forget saved memory?", `Remove ${id} and exact mirrors from ${scope} memory? Chat history and backups remain.`)) return;
			if (pending.size || state.paused || ctx.isIdle?.() === false) return;
			const removed = (await track(Promise.all([engine.forgetEntry(id), forgetLearning(memoryDir, root, id)]))).some(Boolean);
			state.generation++;
			state.explanation = [];
			ctx.ui.notify(removed ? `Forgot ${id}.` : "Memory ID not found.", removed ? "info" : "warning");
		},
	});

	// Default-deny new commands, tools and hooks in read-only mode.
	// Catui consumes return values for context and prompt hooks.
	type MemoryHooks = {
		on(event: HookEventName, handler: (...args: Parameters<HookHandler<ExtensionContext>>) => unknown): void;
	};
	const hooks = host as MemoryHooks;
	const api: Pick<ExtensionAPI, "registerCommand" | "registerTool"> & MemoryHooks = {
		on(event, handler) {
			if (readOnly && !["before_agent_start", "tool_call", "tool_result", "context"].includes(event)) return;
			hooks.on(event, async (eventData, ctx) => {
				if (state.paused) return;
				return track(Promise.resolve(handler(eventData, ctx)));
			});
		},
		registerCommand(name, command) {
			if (readOnly && !["mem-search", "mem-stats"].includes(name)) return;
			host.registerCommand(name, { ...command, handler: async (args, ctx) => {
				if (state.paused || (name === "flush" && state.resumed)) {
					ctx.ui.notify("This action is unavailable after pausing memory.", "warning");
					return;
				}
				await track(Promise.resolve(command.handler(args, ctx)));
			} });
		},
		registerTool(tool) {
			if (readOnly && !["nanomem_recall", "nanomem_search"].includes(tool.name)) return;
			host.registerTool({ ...tool, execute: async (...args) => {
				if (state.paused) throw new Error("Memory is paused.");
				return track(tool.execute(...args));
			} });
		},
	};
	return { api, root, engine, state, track };
}
