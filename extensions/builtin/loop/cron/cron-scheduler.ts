/**
 * [WHO]: createCronScheduler, CronScheduler, isRecurringTaskAged, buildMissedTaskNotification, cancellable durable prechecks
 * [FROM]: Depends on chokidar, ./cron-parser, ./cron-tasks, ./cron-tasks-lock
 * [TO]: Consumed by loop/index
 * [HERE]: extensions/builtin/loop/cron/cron-scheduler.ts - non-React scheduler core for scheduled_tasks.json
 *
 * Non-React scheduler core for <agentDir>/cron/scheduled_tasks.json.
 *
 * Modeled on Claude Code src/utils/cronScheduler.ts.
 *
 * With an agent directory, start loads tasks, watches the file and checks
 * every second. Without a directory the scheduler stays inactive.
 */

import { randomUUID } from "node:crypto";
import type { FSWatcher } from "chokidar";
import { cronToHuman } from "./cron-parser.js";
import {
	type CronJitterConfig,
	type CronTask,
	DEFAULT_CRON_JITTER_CONFIG,
	drainCronWrites,
	findMissedTasks,
	getCronFilePath,
	jitteredNextCronRunMs,
	markCronTasksFired,
	nextCronRunMs,
	oneShotJitteredNextCronRunMs,
	readCronTasks,
	removeCronTasks,
	getSessionCronTasks,
	removeSessionCronTasks,
} from "./cron-tasks.js";
import {
	ownsSchedulerLock,
	releaseSchedulerLock,
	tryAcquireSchedulerLock,
} from "./cron-tasks-lock.js";

const CHECK_INTERVAL_MS = 1000;
const FILE_STABILITY_MS = 300;
// How often a non-owning session re-probes the scheduler lock. Coarse
// because takeover only matters when the owning session has crashed.
const LOCK_PROBE_INTERVAL_MS = 5000;

/**
 * True when a recurring task was created more than `maxAgeMs` ago and should
 * be deleted on its next fire. Permanent tasks never age. `maxAgeMs === 0`
 * means unlimited (never ages out).
 */
export function isRecurringTaskAged(
	t: CronTask,
	nowMs: number,
	maxAgeMs: number,
): boolean {
	if (maxAgeMs === 0) return false;
	return Boolean(t.recurring && !t.permanent && nowMs - t.createdAt >= maxAgeMs);
}

export type Precheck = (
	task: CronTask,
	signal: AbortSignal,
	beforeSkip?: (validate: () => Promise<boolean>) => void,
) => Promise<boolean>;

type CronSchedulerOptions = {
	/** Only false can suppress a durable recurring prompt. */
	precheck: Precheck & { close?: () => Promise<void> | undefined };
	/** Called when a task fires (regular or missed-on-startup). */
	onFire: (prompt: string) => void;
	/** While true, firing is deferred to the next tick. */
	isLoading: () => boolean;
	/** When true, bypasses the isLoading gate in check(). */
	assistantMode?: boolean;
	/**
	 * When provided, receives the full CronTask on normal fires (and onFire is
	 * NOT called for that fire). Lets callers see the task id/cron/etc
	 * instead of just the prompt string.
	 */
	onFireTask?: (task: CronTask) => void;
	/**
	 * When provided, receives the missed one-shot tasks on initial load (and
	 * onFire is NOT called with the pre-formatted notification).
	 */
	onMissed?: (tasks: CronTask[]) => void;
	/**
	 * Directory containing the cron store (e.g. ~/.catui/agents/default).
	 * Required for durable tasks.
	 */
	dir?: string;
	/**
	 * Owner key written into the lock file. Defaults to a generated UUID.
	 * PID remains the liveness probe regardless.
	 */
	lockIdentity?: string;
	/**
	 * Returns the cron jitter config to use for this tick. Called once per
	 * check() cycle.
	 */
	getJitterConfig?: () => CronJitterConfig;
	/**
	 * Killswitch: polled once per check() tick. When true, check() bails
	 * before firing anything.
	 */
	isKilled?: () => boolean;
	/**
	 * Per-task gate applied before any side effect. Tasks returning false are
	 * invisible to this scheduler.
	 */
	filter?: (t: CronTask) => boolean;
};

export type CronScheduler = {
	start: () => Promise<void>;
	stop: () => Promise<void>;
	/** Run one tick and await only the work started by it. */
	tick: () => Promise<void>;
	/**
	 * Epoch ms of the soonest scheduled fire across all loaded tasks, or null
	 * if nothing is scheduled.
	 */
	getNextFireTime: () => number | null;
};

/**
 * Build the missed-task notification text. Guidance precedes the task list
 * and the list is wrapped in a code fence so a multi-line imperative prompt
 * is not interpreted as immediate instructions to avoid self-inflicted
 * prompt injection.
 */
export function buildMissedTaskNotification(missed: CronTask[]): string {
	const plural = missed.length > 1;
	const header =
		`The following one-shot scheduled task${plural ? "s were" : " was"} missed while Catui was not running. ` +
		`${plural ? "They have" : "It has"} already been removed from the scheduled-tasks store.\n\n` +
		`Do NOT execute ${plural ? "these prompts" : "this prompt"} yet. ` +
		`First use the AskUserQuestion tool to ask whether to run ${plural ? "each one" : "it"} now. ` +
		`Only execute if the user confirms.`;

	const blocks = missed.map((t) => {
		const meta = `[${cronToHuman(t.cron)}, created ${new Date(t.createdAt).toLocaleString()}]`;
		// Use a fence one longer than any backtick run in the prompt so a
		// prompt containing ``` cannot close the fence early and un-wrap the
		// trailing text (CommonMark fence-matching rule).
		const longestRun = (t.prompt.match(/`+/g) ?? []).reduce(
			(max, run) => Math.max(max, run.length),
			0,
		);
		const fence = "`".repeat(Math.max(3, longestRun + 1));
		return `${meta}\n${fence}\n${t.prompt}\n${fence}`;
	});

	return `${header}\n\n${blocks.join("\n\n")}`;
}

export function createCronScheduler(
	options: CronSchedulerOptions,
): CronScheduler {
	const {
		precheck,
		onFire,
		isLoading,
		assistantMode = false,
		onFireTask,
		onMissed,
		dir,
		lockIdentity,
		getJitterConfig,
		isKilled,
		filter,
	} = options;
	const lockOpts = dir || lockIdentity ? { dir, lockIdentity } : undefined;

	// File-backed tasks only. Session tasks (durable: false) are NOT loaded
	// here — they can be added/removed mid-session with no file event, so
	// check() reads them fresh on every tick instead.
	let tasks: CronTask[] = [];
	// Per-task next-fire times (epoch ms).
	const nextFireAt = new Map<string, number>();
	// Ids we've already enqueued a "missed task" prompt for — prevents
	// re-asking on every file change before the user answers.
	const missedAsked = new Set<string>();
	const inFlight = new Map<string, AbortController>();

	let checkTimer: ReturnType<typeof setInterval> | null = null;
	let lockProbeTimer: ReturnType<typeof setInterval> | null = null;
	let watcher: FSWatcher | null = null;
	let stopped = true;
	let isOwner = false;

	// Generate a stable session identity for the lock
	const sessionId = lockIdentity ?? randomUUID();

	async function load(initial: boolean) {
		if (!dir) return;
		const next = await readCronTasks(dir);
		if (stopped) return;
		const byId = new Map(next.map((task) => [task.id, task]));
		for (const old of tasks) {
			const current = byId.get(old.id);
			if (!current || !sameTask(old, current)) nextFireAt.delete(old.id);
		}
		tasks = next;

		// Only surface missed tasks on initial load. Chokidar-triggered
		// reloads leave overdue tasks to check() (which anchors from createdAt
		// and fires immediately). This avoids a misleading "missed while Claude
		// was not running" prompt for tasks that became overdue mid-session.
		if (!initial) return;

		const now = Date.now();
		const missed = findMissedTasks(next, now).filter(
			(t) => !t.recurring && !missedAsked.has(t.id) && (!filter || filter(t)),
		);
		if (missed.length > 0) {
			for (const t of missed) {
				missedAsked.add(t.id);
				// Prevent check() from re-firing the raw prompt while the async
				// removeCronTasks + chokidar reload chain is in progress.
				nextFireAt.set(t.id, Infinity);
			}
			if (onMissed) {
				onMissed(missed);
			} else {
				onFire(buildMissedTaskNotification(missed));
			}
			void removeCronTasks(
				missed.map((t) => t.id),
				dir,
			).catch(() => {});
		}
	}

	function sameTask(a: CronTask, b: CronTask) {
		return a.createdAt === b.createdAt && a.cron === b.cron && a.prompt === b.prompt &&
			a.recurring === b.recurring && a.permanent === b.permanent;
	}

	function deliver(task: CronTask) {
		if (onFireTask) onFireTask(task);
		else onFire(task.prompt);
	}

	function deferred() {
		return stopped || isKilled?.() || (!assistantMode && isLoading());
	}

	async function fireDueTask(t: CronTask, now: number, cfg: CronJitterConfig, signal: AbortSignal) {
		if (!dir) return;
		if (!t.recurring || isRecurringTaskAged(t, now, cfg.recurringMaxAgeMs)) {
			deliver(t);
			nextFireAt.set(t.id, Infinity);
			await removeCronTasks([t.id], dir);
			return;
		}

		let validate: (() => Promise<boolean>) | undefined;
		let wake = true;
		try {
			wake = (await precheck(t, signal, (check) => { validate = check; })) !== false;
		} catch {
			// An unavailable evaluator must never suppress a prompt.
		}
		if (signal.aborted || !isOwner || deferred()) return;
		await markCronTasksFired([t.id], now, dir, async (current) => {
			if (!sameTask(t, current)) return false;
			const [owned, authorized] = await Promise.all([
				ownsSchedulerLock(dir, sessionId),
				!wake && validate ? validate().catch(() => false) : true,
			]);
			if (!owned || !isOwner || signal.aborted || deferred() || (filter && !filter(current))) return false;
			if (wake || authorized !== true) deliver(current);
			nextFireAt.set(t.id, jitteredNextCronRunMs(t.cron, now, t.id, cfg) ?? Infinity);
			const loaded = tasks.find((task) => task.id === t.id);
			if (loaded && sameTask(t, loaded)) loaded.lastFiredAt = now;
			return true;
		});
	}

	async function check() {
		if (deferred()) return;
		const now = Date.now();
		const seen = new Set<string>();
		const pending: Promise<void>[] = [];
		// Read once per tick.
		const jitterCfg = getJitterConfig?.() ?? DEFAULT_CRON_JITTER_CONFIG;

		// Shared loop body. `isSession` routes the one-shot cleanup path:
		// session tasks are removed synchronously from memory, file tasks go
		// through the async removeCronTasks + chokidar reload.
		function process(t: CronTask, isSession: boolean) {
			if (filter && !filter(t)) return;
			seen.add(t.id);
			if (inFlight.has(t.id)) return;

			let next = nextFireAt.get(t.id);
			if (next === undefined) {
				// First sight — anchor from lastFiredAt (recurring) or createdAt.
				next = t.recurring
					? (jitteredNextCronRunMs(
							t.cron,
							t.lastFiredAt ?? t.createdAt,
							t.id,
							jitterCfg,
						) ?? Infinity)
					: (oneShotJitteredNextCronRunMs(
							t.cron,
							t.createdAt,
							t.id,
							jitterCfg,
						) ?? Infinity);
				// Recurring tasks that have been idle (e.g. app was closed for days)
				// may compute a next-fire that's still in the past. Reschedule to
				// the actual next future occurrence instead of firing immediately.
				// The normal fire path will re-apply jitter on the next reschedule.
				if (t.recurring && next < now) {
					next = nextCronRunMs(t.cron, now) ?? Infinity;
				}
				nextFireAt.set(t.id, next);
			}

			if (now < next) return;

			if (isSession) {
				deliver(t);
				if (t.recurring && !isRecurringTaskAged(t, now, jitterCfg.recurringMaxAgeMs)) {
					nextFireAt.set(t.id, jitteredNextCronRunMs(t.cron, now, t.id, jitterCfg) ?? Infinity);
				} else {
					removeSessionCronTasks([t.id]);
					nextFireAt.delete(t.id);
				}
				return;
			}

			const controller = new AbortController();
			inFlight.set(t.id, controller);
			pending.push(fireDueTask(t, now, jitterCfg, controller.signal)
				.catch(() => {})
				.finally(() => {
					if (inFlight.get(t.id) === controller) inFlight.delete(t.id);
				}));
		}

		// File-backed tasks: only when we own the scheduler lock. The lock
		// exists to stop two sessions in the same cwd from double-firing
		// the same on-disk task.
		if (isOwner) {
			for (const t of tasks) process(t, false);
		}
		// Session-only tasks: process-private, the lock does not apply — the
		// other session cannot see them and there is no double-fire risk.
		for (const t of getSessionCronTasks()) process(t, true);

		if (seen.size === 0) {
			// No live tasks this tick — clear the whole schedule so
			// getNextFireTime() returns null.
			nextFireAt.clear();
			return;
		}
		// Evict schedule entries for tasks no longer present.
		for (const id of nextFireAt.keys()) {
			if (!seen.has(id)) nextFireAt.delete(id);
		}
		if (pending.length) await Promise.all(pending);
	}

	async function enable() {
		if (stopped) return;

		const { default: chokidar } = await import("chokidar");
		if (stopped) return;

		// Acquire the per-project scheduler lock. Only the owning session runs
		// check(). Other sessions probe periodically to take over if the owner
		// dies.
		if (lockOpts) {
			isOwner = await tryAcquireSchedulerLock(lockOpts, sessionId).catch(
				() => false,
			);
		}
		if (stopped) {
			if (isOwner && lockOpts) {
				isOwner = false;
				void releaseSchedulerLock(lockOpts, sessionId);
			}
			return;
		}
		if (!isOwner && lockOpts) {
			lockProbeTimer = setInterval(() => {
				void tryAcquireSchedulerLock(lockOpts, sessionId)
					.then((owned) => {
						if (stopped) {
							if (owned) void releaseSchedulerLock(lockOpts!, sessionId);
							return;
						}
						if (owned) {
							isOwner = true;
							if (lockProbeTimer) {
								clearInterval(lockProbeTimer);
								lockProbeTimer = null;
							}
						}
					})
					.catch(() => {});
			}, LOCK_PROBE_INTERVAL_MS);
			lockProbeTimer?.unref?.();
		}

		await load(true);
		if (stopped) return;

		if (dir) {
			const path = getCronFilePath(dir);
			watcher = chokidar.watch(path, {
				persistent: false,
				// Nonpersistent native watchers can crash Node on asynchronous EMFILE.
				// Poll this single file at the same cadence as the scheduler.
				usePolling: true,
				interval: CHECK_INTERVAL_MS,
				ignoreInitial: true,
				awaitWriteFinish: { stabilityThreshold: FILE_STABILITY_MS },
				ignorePermissionErrors: true,
			});
			watcher.on("error", () => {
				// Preserve scheduled work if the local task file becomes inaccessible.
				if (!stopped) void load(false);
			});
			watcher.on("add", () => void load(false));
			watcher.on("change", () => void load(false));
			watcher.on("unlink", () => {
				if (!stopped) {
					tasks = [];
					nextFireAt.clear();
				}
			});
		}

		checkTimer = setInterval(() => void check(), CHECK_INTERVAL_MS);
		// Don't keep the process alive for the scheduler alone.
		checkTimer?.unref?.();
	}

	return {
		tick: check,
		async start() {
			if (!dir || !stopped) return;
			stopped = false;
			await enable();
		},
		async stop() {
			stopped = true;
			for (const controller of inFlight.values()) controller.abort();
			inFlight.clear();
			nextFireAt.clear();
			missedAsked.clear();
			tasks = [];
			if (checkTimer) {
				clearInterval(checkTimer);
				checkTimer = null;
			}
			if (lockProbeTimer) {
				clearInterval(lockProbeTimer);
				lockProbeTimer = null;
			}
			const closing = watcher?.close();
			const reaped = precheck.close?.();
			watcher = null;
			if (isOwner && lockOpts) {
				isOwner = false;
				// Never transfer ownership between delivery and its durable stamp.
				if (dir) await drainCronWrites(dir);
				await releaseSchedulerLock(lockOpts, sessionId);
			}
			await Promise.all([closing, reaped]);
		},
		getNextFireTime() {
			// nextFireAt uses Infinity for "never" (in-flight one-shots, bad cron
			// strings). Filter those out so callers can distinguish "soon" from
			// "nothing pending".
			let min = Infinity;
			for (const t of nextFireAt.values()) {
				if (t < min) min = t;
			}
			return min === Infinity ? null : min;
		},
	};
}
