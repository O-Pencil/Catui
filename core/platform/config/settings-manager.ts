/**
 * [WHO]: SettingsManager, scoped load results and queued field snapshots, profile rules, model roles and agent loop defaults
 * [FROM]: Depends on ai types, Node filesystem and path APIs, proper-lockfile, config.ts and agent directory context
 * [TO]: Consumed by public-config.ts, main.ts, the runtime SDK, package manager, interactive mode, team extension and tests
 * [HERE]: core/platform/config/settings-manager.ts - user preferences aggregation
 */
import type { Transport } from "@catui/ai/types";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { dirname, join } from "path";
import lockfile from "proper-lockfile";
import { APP_NAME, CONFIG_DIR_NAME } from "../../../config.js";
import { defaultAgentDirContext, type AgentDirContext } from "../../agent-dir/agent-dir-context.js";
import { readFile, writeFile, mkdir } from "node:fs/promises";

export interface CompactionSettings {
	enabled?: boolean; // default: true
	reserveTokens?: number; // default: 16384
	keepRecentTokens?: number; // default: 20000
}

export interface BranchSummarySettings {
	reserveTokens?: number; // default: 16384 (tokens reserved for prompt + LLM response)
}

export interface RetrySettings {
	enabled?: boolean; // default: true
	maxRetries?: number; // default: 3
	baseDelayMs?: number; // default: 2000 (exponential backoff: 2s, 4s, 8s)
	maxDelayMs?: number; // default: 60000 (max server-requested delay before failing)
}

export interface AgentLoopSettings {
	maxToolResultBatchSizeChars?: number; // default: 200000
}

const DEFAULT_MAX_TOOL_RESULT_BATCH_SIZE_CHARS = 200_000;

export interface TerminalSettings {
	showImages?: boolean; // default: true (only relevant if terminal supports images)
	clearOnShrink?: boolean; // default: false (clear empty rows when content shrinks)
	showTokenStats?: boolean; // default: true (show token usage in footer)
	showWorkingTrace?: boolean; // default: false (show tool and coding execution steps in chat)
	showMemoryTrace?: boolean; // default: false (show NanoMem search/recall/alignment traces in chat)
	buddyEnabled?: boolean; // default: false (enable buddy pet display)
	buddySpecies?: number; // default: 0 (species index)
}

export interface ImageSettings {
	autoResize?: boolean; // default: true (resize images to 2000x2000 max for better model compatibility)
	blockImages?: boolean; // default: false - when true, prevents all images from being sent to LLM providers
}

export interface ThinkingBudgetsSettings {
	minimal?: number;
	low?: number;
	medium?: number;
	high?: number;
}

export interface MarkdownSettings {
	codeBlockIndent?: string; // default: "  "
}

export type TransportSetting = Transport;
export type AgentLoopFrameworkSetting = "standard" | "weak-model-compatible";
export type AgentLoopFrameworkSettingInput =
	| AgentLoopFrameworkSetting
	| "high-intelligence"
	| "low-intelligence"
	| "structured-adaptive";

export function normalizeAgentLoopFrameworkSetting(
	value: AgentLoopFrameworkSettingInput | undefined,
): AgentLoopFrameworkSetting | undefined {
	if (value === "high-intelligence") return "standard";
	if (value === "low-intelligence" || value === "structured-adaptive") return "weak-model-compatible";
	return value;
}

/**
 * Package source for npm/git packages.
 * - String form: load all resources from the package
 * - Object form: filter which resources to load
 */
export type PackageSource =
	| string
	| {
			source: string;
			extensions?: string[];
			skills?: string[];
			prompts?: string[];
			themes?: string[];
	  };

export type ModelRole = "planning" | "coding" | "classification" | "memory" | "review";

export interface FileApprovalRule {
  workspace: string;
  operation: "edit" | "write";
  /** Exact relative file or a directory prefix ending in '/'. */
  path: string;
  decision: "allow" | "deny";
}

export interface Settings {
	/** Only profile-level rules are trusted. Workspace settings cannot grant access. */
	fileApprovalRules?: FileApprovalRule[];
	/** Role overrides from the agent profile, using provider/model IDs. */
	routing?: Partial<Record<ModelRole, string>>;
	locale?: "en" | "zh"; // Language setting
	lastChangelogVersion?: string;
	defaultProvider?: string;
	defaultModel?: string;
	defaultThinkingLevel?: "off" | "minimal" | "low" | "medium" | "high" | "xhigh";
	agentLoopFramework?: AgentLoopFrameworkSettingInput;
	agentLoop?: AgentLoopSettings;
	transport?: TransportSetting; // default: "sse"
	steeringMode?: "all" | "one-at-a-time";
	followUpMode?: "all" | "one-at-a-time";
	theme?: string;
	compaction?: CompactionSettings;
	branchSummary?: BranchSummarySettings;
	retry?: RetrySettings;
	hideThinkingBlock?: boolean;
	shellPath?: string; // Custom shell path (e.g., for Cygwin users on Windows)
	quietStartup?: boolean;
	shellCommandPrefix?: string; // Prefix prepended to every bash command (e.g., "shopt -s expand_aliases" for alias support)
	collapseChangelog?: boolean; // Show condensed changelog after update (use /changelog for full)
	bashApproval?: boolean; // Pre-execution approval gate for bash tool (default: false — fast-path, no selector). See ADR bash-pre-execution-approval-decision.
	packages?: PackageSource[]; // Array of npm/git package sources (string or object with filtering)
	extensions?: string[]; // Array of local extension file paths or directories
	skills?: string[]; // Array of local skill file paths or directories
	prompts?: string[]; // Array of local prompt template paths or directories
	themes?: string[]; // Array of local theme file paths or directories
	enableSkillCommands?: boolean; // default: true - register skills as /skill:name commands
	terminal?: TerminalSettings;
	images?: ImageSettings;
	enabledModels?: string[]; // Model patterns for cycling (same format as --models CLI flag)
	doubleEscapeAction?: "fork" | "tree" | "none"; // Action for double-escape with empty editor (default: "tree")
	thinkingBudgets?: ThinkingBudgetsSettings; // Custom token budgets for thinking levels
	editorPaddingX?: number; // Horizontal padding for input editor (default: 0)
	autocompleteMaxVisible?: number; // Max visible items in autocomplete dropdown (default: 5)
	showHardwareCursor?: boolean; // Show terminal cursor while still positioning it for IME
	markdown?: MarkdownSettings;
	/** Directory for plan mode files. Relative paths must stay inside the project root. */
	plansDirectory?: string;
	/** NanoMem / Dream settings */
	nanomem?: {
		autoDream?: {
			enabled?: boolean;
			minHours?: number;
			minSessions?: number;
			scanIntervalMinutes?: number;
		};
		dream?: {
			lockStaleMinutes?: number;
		};
	};
	/** Presence extension settings - AI greeting and idle messages */
	presence?: {
		enabled?: boolean; // default: true - show AI-generated greeting and idle reminders
	};
	/** Next-step extension settings - Codex-style "suggest next steps" rule injected via before_agent_start */
	nextStep?: {
		enabled?: boolean; // default: true - append the suggestion rule to the agent system prompt
	};
	/** IdleThink extension settings - background code exploration during idle */
	idleThink?: {
		enabled?: boolean;           // default: true - agent thinks when idle
		idleMinutes?: number;        // default: 10 - minutes of idle before exploration
		dailyBudget?: number;        // default: 999 - effectively unlimited
		maxDurationMinutes?: number; // default: 30 - let it think deeply
	};
	/** Auto-update setting: 'always' = auto-update on startup, 'prompt' = ask user (default), 'never' = never check */
	autoUpdate?: "always" | "prompt" | "never";
	/** Last skipped version for update prompts */
	skippedVersion?: string;
}

/** Project settings and overrides win. Object sections merge one level deep. */
function deepMergeSettings(base: Settings, overrides: Settings): Settings {
	const result: Settings = { ...base };

	for (const key of Object.keys(overrides) as (keyof Settings)[]) {
		const overrideValue = overrides[key];
		const baseValue = base[key];

		if (overrideValue === undefined) {
			continue;
		}

		// Keep sibling keys when both sections are objects.
		if (
			typeof overrideValue === "object" &&
			overrideValue !== null &&
			!Array.isArray(overrideValue) &&
			typeof baseValue === "object" &&
			baseValue !== null &&
			!Array.isArray(baseValue)
		) {
			(result as Record<string, unknown>)[key] = { ...baseValue, ...overrideValue };
		} else {
			// For primitives and arrays, override value wins
			(result as Record<string, unknown>)[key] = overrideValue;
		}
	}

	return result;
}

export type SettingsScope = "global" | "project";

export interface SettingsStorage {
	withLock(scope: SettingsScope, fn: (current: string | undefined) => string | undefined): void;
	withLockAsync(scope: SettingsScope, fn: (current: string | undefined) => Promise<string | undefined>): Promise<void>;
	readStorageAsync(scope: SettingsScope): Promise<string | undefined>;
}

export interface SettingsError {
	scope: SettingsScope;
	error: Error;
}

export class FileSettingsStorage implements SettingsStorage {
	private globalSettingsPath: string;
	private projectSettingsPath: string;

	constructor(cwd: string = process.cwd(), ctx: AgentDirContext = defaultAgentDirContext()) {
		this.globalSettingsPath = join(ctx.path, "settings.json");
		this.projectSettingsPath = join(cwd, CONFIG_DIR_NAME, "settings.json");
	}

	withLock(scope: SettingsScope, fn: (current: string | undefined) => string | undefined): void {
		const path = scope === "global" ? this.globalSettingsPath : this.projectSettingsPath;
		const dir = dirname(path);

		let release: (() => void) | undefined;
		try {
			// Only create directory and lock if file exists or we need to write
			const fileExists = existsSync(path);
			if (fileExists) {
				release = lockfile.lockSync(path, { realpath: false });
			}
			const current = fileExists ? readFileSync(path, "utf-8") : undefined;
			const next = fn(current);
			if (next !== undefined) {
				// Only create directory when we actually need to write
				if (!existsSync(dir)) {
					mkdirSync(dir, { recursive: true });
				}
				if (!release) {
					release = lockfile.lockSync(path, { realpath: false });
				}
				writeFileSync(path, next, "utf-8");
			}
		} finally {
			if (release) {
				release();
			}
		}
	}

	async withLockAsync(
		scope: SettingsScope,
		fn: (current: string | undefined) => Promise<string | undefined>,
	): Promise<void> {
		const filePath = scope === "global" ? this.globalSettingsPath : this.projectSettingsPath;
		const dir = dirname(filePath);

		let release: (() => void) | undefined;
		try {
			const fileExists = existsSync(filePath);
			if (fileExists) {
				release = lockfile.lockSync(filePath, { realpath: false });
			}
			// Read inside the lock so we capture a consistent snapshot before writing.
			const current = fileExists ? await readFile(filePath, "utf-8") : undefined;
			const next = await fn(current);
			if (next !== undefined) {
				if (!existsSync(dir)) {
					await mkdir(dir, { recursive: true });
				}
				// Ensure we hold the lock for the write even if we only read above.
				if (!release) {
					release = lockfile.lockSync(filePath, { realpath: false });
				}
				await writeFile(filePath, next, "utf-8");
			}
		} finally {
			if (release) {
				release();
			}
		}
	}

	async readStorageAsync(scope: SettingsScope): Promise<string | undefined> {
		const filePath = scope === "global" ? this.globalSettingsPath : this.projectSettingsPath;
		if (!existsSync(filePath)) {
			return undefined;
		}
		return readFile(filePath, "utf-8");
	}
}

export class InMemorySettingsStorage implements SettingsStorage {
	private global: string | undefined;
	private project: string | undefined;

	withLock(scope: SettingsScope, fn: (current: string | undefined) => string | undefined): void {
		const field = scope === "global" ? "global" : "project";
		const next = fn(this[field]);
		if (next !== undefined) this[field] = next;
	}

	async withLockAsync(
		scope: SettingsScope,
		fn: (current: string | undefined) => Promise<string | undefined>,
	): Promise<void> {
		const field = scope === "global" ? "global" : "project";
		const next = await fn(this[field]);
		if (next !== undefined) this[field] = next;
	}

	async readStorageAsync(scope: SettingsScope): Promise<string | undefined> {
		return scope === "global" ? this.global : this.project;
	}
}

interface LoadedSettings {
	settings: Settings;
	error: Error | null;
}

/** A present field replaces the full value unless it carries a set of edited keys. */
type ModifiedSettings = Map<keyof Settings, Set<string> | undefined>;

export class SettingsManager {
	private settings: Settings;
	private readonly modified: Record<SettingsScope, ModifiedSettings> = { global: new Map(), project: new Map() };
	private writeQueue: Promise<void> = Promise.resolve();
	private errors: SettingsError[] = [];

	private constructor(
		private readonly storage: SettingsStorage,
		private readonly scopes: Record<SettingsScope, LoadedSettings>,
	) {
		for (const scope of ["global", "project"] as const) {
			const { error } = scopes[scope];
			if (error) this.errors.push({ scope, error });
		}
		this.settings = this.mergeScopes();
	}

	private mergeScopes(): Settings {
		return deepMergeSettings(this.scopes.global.settings, this.scopes.project.settings);
	}

	/** Create a SettingsManager that loads from files */
	static create(cwd: string = process.cwd(), ctxOrPath: string | AgentDirContext = defaultAgentDirContext()): SettingsManager {
		const ctx = typeof ctxOrPath === "string" ? { id: "legacy", path: ctxOrPath } : ctxOrPath;
		const storage = new FileSettingsStorage(cwd, ctx);
		return SettingsManager.fromStorage(storage);
	}

	/** Create a SettingsManager that loads from files async */
	static async createAsync(cwd: string = process.cwd(), ctxOrPath: string | AgentDirContext = defaultAgentDirContext()): Promise<SettingsManager> {
		const ctx = typeof ctxOrPath === "string" ? { id: "legacy", path: ctxOrPath } : ctxOrPath;
		const storage = new FileSettingsStorage(cwd, ctx);
		return SettingsManager.fromStorageAsync(storage);
	}

	/** Create a SettingsManager from an arbitrary storage backend */
	static fromStorage(storage: SettingsStorage): SettingsManager {
		return new SettingsManager(storage, {
			global: SettingsManager.tryLoadFromStorage(storage, "global"),
			project: SettingsManager.tryLoadFromStorage(storage, "project"),
		});
	}

	/** Create a SettingsManager from an arbitrary storage backend async */
	static async fromStorageAsync(storage: SettingsStorage): Promise<SettingsManager> {
		const [global, project] = await Promise.all([
			SettingsManager.tryLoadFromStorageAsync(storage, "global"),
			SettingsManager.tryLoadFromStorageAsync(storage, "project"),
		]);
		return new SettingsManager(storage, { global, project });
	}

	/** Create an in-memory SettingsManager (no file I/O) */
	static inMemory(settings: Partial<Settings> = {}): SettingsManager {
		return new SettingsManager(new InMemorySettingsStorage(), {
			global: { settings, error: null },
			project: { settings: {}, error: null },
		});
	}

	private static parseSettings(content: string | undefined): Settings {
		return content ? SettingsManager.migrateSettings(JSON.parse(content)) : {};
	}

	private static tryLoadFromStorage(storage: SettingsStorage, scope: SettingsScope): LoadedSettings {
		try {
			let content: string | undefined;
			storage.withLock(scope, current => {
				content = current;
				return undefined;
			});
			return { settings: SettingsManager.parseSettings(content), error: null };
		} catch (error) {
			return { settings: {}, error: error as Error };
		}
	}

	private static async loadFromStorageAsync(storage: SettingsStorage, scope: SettingsScope): Promise<Settings> {
		return SettingsManager.parseSettings(await storage.readStorageAsync(scope));
	}

	private static async tryLoadFromStorageAsync(storage: SettingsStorage, scope: SettingsScope): Promise<LoadedSettings> {
		try {
			return { settings: await SettingsManager.loadFromStorageAsync(storage, scope), error: null };
		} catch (error) {
			return { settings: {}, error: error as Error };
		}
	}

	/** Migrate old settings format to new format */
	private static migrateSettings(settings: Record<string, unknown>): Settings {
		// Migrate queueMode -> steeringMode
		if ("queueMode" in settings && !("steeringMode" in settings)) {
			settings.steeringMode = settings.queueMode;
			delete settings.queueMode;
		}

		// Migrate legacy websockets boolean -> transport enum
		if (!("transport" in settings) && typeof settings.websockets === "boolean") {
			settings.transport = settings.websockets ? "websocket" : "sse";
			delete settings.websockets;
		}

		// Migrate old skills object format to new array format
		if (
			"skills" in settings &&
			typeof settings.skills === "object" &&
			settings.skills !== null &&
			!Array.isArray(settings.skills)
		) {
			const skillsSettings = settings.skills as {
				enableSkillCommands?: boolean;
				customDirectories?: unknown;
			};
			if (skillsSettings.enableSkillCommands !== undefined && settings.enableSkillCommands === undefined) {
				settings.enableSkillCommands = skillsSettings.enableSkillCommands;
			}
			if (Array.isArray(skillsSettings.customDirectories) && skillsSettings.customDirectories.length > 0) {
				settings.skills = skillsSettings.customDirectories;
			} else {
				delete settings.skills;
			}
		}

		return settings as Settings;
	}

	getGlobalSettings(): Settings {
		return structuredClone(this.scopes.global.settings);
	}

	getProjectSettings(): Settings {
		return structuredClone(this.scopes.project.settings);
	}

	/** Get merged effective settings (project overrides global). */
	getSettings(): Settings {
		return structuredClone(this.settings);
	}

	private reloadScope(scope: SettingsScope, result: LoadedSettings): void {
		if (result.error) {
			// Keep the last good values but block writes until a successful reload.
			this.scopes[scope].error = result.error;
			this.recordError(scope, result.error);
		} else {
			this.scopes[scope] = result;
		}
	}

	reload(): void {
		this.reloadScope("global", SettingsManager.tryLoadFromStorage(this.storage, "global"));
		this.modified.global.clear();
		this.modified.project.clear();
		this.reloadScope("project", SettingsManager.tryLoadFromStorage(this.storage, "project"));
		this.settings = this.mergeScopes();
	}

	async reloadAsync(): Promise<void> {
		const [global, project] = await Promise.all([
			SettingsManager.tryLoadFromStorageAsync(this.storage, "global"),
			SettingsManager.tryLoadFromStorageAsync(this.storage, "project"),
		]);
		this.reloadScope("global", global);
		this.modified.global.clear();
		this.modified.project.clear();
		this.reloadScope("project", project);
		this.settings = this.mergeScopes();
	}

	/** Apply additional overrides on top of current settings */
	applyOverrides(overrides: Partial<Settings>): void {
		this.settings = deepMergeSettings(this.settings, overrides);
	}

	private setGlobal<K extends keyof Settings>(field: K, value: Settings[K]): void {
		this.scopes.global.settings[field] = value;
		this.save("global", field);
	}

	private setProject<K extends keyof Settings>(field: K, value: Settings[K]): void {
		const project = structuredClone(this.scopes.project.settings);
		project[field] = value;
		this.modified.project.set(field, undefined);
		this.scopes.project.settings = structuredClone(project);
		this.save("project");
	}

	private setNested<
		K extends "terminal" | "images" | "compaction" | "retry" | "presence" | "nextStep",
		P extends keyof NonNullable<Settings[K]> & string,
	>(field: K, key: P, value: NonNullable<Settings[K]>[P]): void {
		const settings = this.scopes.global.settings;
		if (!settings[field]) settings[field] = {};
		settings[field]![key] = value;
		const keys = this.modified.global.get(field) ?? new Set<string>();
		this.modified.global.set(field, keys.add(key));
		this.save("global");
	}

	private recordError(scope: SettingsScope, error: unknown): void {
		const normalizedError = error instanceof Error ? error : new Error(String(error));
		this.errors.push({ scope, error: normalizedError });
	}

	private persistScopedSettings(scope: SettingsScope, snapshot: Settings, modified: ModifiedSettings): void {
		this.storage.withLock(scope, (current) => {
			const merged = { ...SettingsManager.parseSettings(current) } as Record<string, unknown>;
			for (const [field, keys] of modified) {
				const value = snapshot[field];
				if (keys && typeof value === "object" && value !== null) {
					const nested = { ...(merged[field] as Record<string, unknown>) };
					for (const key of keys) {
						nested[key] = (value as Record<string, unknown>)[key];
					}
					merged[field] = nested;
				} else {
					merged[field] = value;
				}
			}
			return JSON.stringify(merged, null, 2);
		});
	}

	private save(scope: SettingsScope, ...fields: (keyof Settings)[]): void {
		const modified = this.modified[scope];
		for (const field of fields) modified.set(field, undefined);
		this.settings = this.mergeScopes();
		if (this.scopes[scope].error) return;

		// Each write gets its own pending fields even when several setters run before flush.
		const snapshot = structuredClone(this.scopes[scope].settings);
		const changes = structuredClone(modified);
		this.writeQueue = this.writeQueue
			.then(() => {
				this.persistScopedSettings(scope, snapshot, changes);
				modified.clear();
			})
			.catch(error => this.recordError(scope, error));
	}

	async flush(): Promise<void> {
		await this.writeQueue;
	}

	drainErrors(): SettingsError[] {
		const drained = [...this.errors];
		this.errors = [];
		return drained;
	}

	getLastChangelogVersion(): string | undefined {
		return this.settings.lastChangelogVersion;
	}

	setLastChangelogVersion(version: string): void {
		this.setGlobal("lastChangelogVersion", version);
	}

	getDefaultProvider(): string | undefined {
		return this.settings.defaultProvider;
	}

	getDefaultModel(): string | undefined {
		return this.settings.defaultModel;
	}

	setDefaultProvider(provider: string): void {
		this.setGlobal("defaultProvider", provider);
	}

	setDefaultModel(modelId: string): void {
		this.setGlobal("defaultModel", modelId);
	}

	setDefaultModelAndProvider(provider: string, modelId: string): void {
		const { settings } = this.scopes.global;
		settings.defaultProvider = provider;
		settings.defaultModel = modelId;
		this.save("global", "defaultProvider", "defaultModel");
	}

	getSteeringMode(): "all" | "one-at-a-time" {
		return this.settings.steeringMode || "one-at-a-time";
	}

	setSteeringMode(mode: "all" | "one-at-a-time"): void {
		this.setGlobal("steeringMode", mode);
	}

	getFollowUpMode(): "all" | "one-at-a-time" {
		return this.settings.followUpMode || "one-at-a-time";
	}

	setFollowUpMode(mode: "all" | "one-at-a-time"): void {
		this.setGlobal("followUpMode", mode);
	}

	getTheme(): string | undefined {
		return this.settings.theme;
	}

	setTheme(theme: string): void {
		this.setGlobal("theme", theme);
	}

	getDefaultThinkingLevel(): "off" | "minimal" | "low" | "medium" | "high" | "xhigh" | undefined {
		return this.settings.defaultThinkingLevel;
	}

	setDefaultThinkingLevel(level: "off" | "minimal" | "low" | "medium" | "high" | "xhigh"): void {
		this.setGlobal("defaultThinkingLevel", level);
	}

	getAgentLoopFramework(): AgentLoopFrameworkSetting | undefined {
		return normalizeAgentLoopFrameworkSetting(this.settings.agentLoopFramework);
	}

	getAgentLoopSettings(): { maxToolResultBatchSizeChars: number } {
		const configured = this.settings.agentLoop?.maxToolResultBatchSizeChars;
		return {
			maxToolResultBatchSizeChars:
				typeof configured === "number" && Number.isFinite(configured) && configured > 0
					? Math.floor(configured)
					: DEFAULT_MAX_TOOL_RESULT_BATCH_SIZE_CHARS,
		};
	}

	setAgentLoopFramework(framework: AgentLoopFrameworkSettingInput | undefined): void {
		const normalized = normalizeAgentLoopFrameworkSetting(framework);
		if (normalized === undefined) {
			delete this.scopes.global.settings.agentLoopFramework;
			this.save("global", "agentLoopFramework");
		} else {
			this.setGlobal("agentLoopFramework", normalized);
		}
	}

	getTransport(): TransportSetting {
		return this.settings.transport ?? "sse";
	}

	setTransport(transport: TransportSetting): void {
		this.setGlobal("transport", transport);
	}

	getCompactionEnabled(): boolean {
		return this.settings.compaction?.enabled ?? true;
	}

	setCompactionEnabled(enabled: boolean): void {
		this.setNested("compaction", "enabled", enabled);
	}

	getCompactionReserveTokens(): number {
		return this.settings.compaction?.reserveTokens ?? 16384;
	}

	getCompactionKeepRecentTokens(): number {
		return this.settings.compaction?.keepRecentTokens ?? 20000;
	}

	getCompactionSettings(): { enabled: boolean; reserveTokens: number; keepRecentTokens: number } {
		return {
			enabled: this.getCompactionEnabled(),
			reserveTokens: this.getCompactionReserveTokens(),
			keepRecentTokens: this.getCompactionKeepRecentTokens(),
		};
	}

	getBranchSummarySettings(): { reserveTokens: number } {
		return {
			reserveTokens: this.settings.branchSummary?.reserveTokens ?? 16384,
		};
	}

	getRetryEnabled(): boolean {
		return this.settings.retry?.enabled ?? true;
	}

	setRetryEnabled(enabled: boolean): void {
		this.setNested("retry", "enabled", enabled);
	}

	getRetrySettings(): { enabled: boolean; maxRetries: number; baseDelayMs: number; maxDelayMs: number } {
		return {
			enabled: this.getRetryEnabled(),
			maxRetries: this.settings.retry?.maxRetries ?? 3,
			baseDelayMs: this.settings.retry?.baseDelayMs ?? 2000,
			maxDelayMs: this.settings.retry?.maxDelayMs ?? 60000,
		};
	}

	getHideThinkingBlock(): boolean {
		return this.settings.hideThinkingBlock ?? false;
	}

	setHideThinkingBlock(hide: boolean): void {
		this.setGlobal("hideThinkingBlock", hide);
	}

	getShellPath(): string | undefined {
		return this.settings.shellPath;
	}

	setShellPath(path: string | undefined): void {
		this.setGlobal("shellPath", path);
	}

	getQuietStartup(): boolean {
		const v = this.settings.quietStartup;
		if (v !== undefined) return v;
		return APP_NAME === "catui";
	}

	setQuietStartup(quiet: boolean): void {
		this.setGlobal("quietStartup", quiet);
	}

	getShellCommandPrefix(): string | undefined {
		return this.settings.shellCommandPrefix;
	}

	setShellCommandPrefix(prefix: string | undefined): void {
		this.setGlobal("shellCommandPrefix", prefix);
	}

	getCollapseChangelog(): boolean {
		return this.settings.collapseChangelog ?? false;
	}

	setCollapseChangelog(collapse: boolean): void {
		this.setGlobal("collapseChangelog", collapse);
	}

	getBashApproval(): boolean {
		return this.settings.bashApproval ?? false;
	}

	setBashApproval(enabled: boolean): void {
		this.setGlobal("bashApproval", enabled);
	}

	getPackages(): PackageSource[] {
		return [...(this.settings.packages ?? [])];
	}

	setPackages(packages: PackageSource[]): void {
		this.setGlobal("packages", packages);
	}

	setProjectPackages(packages: PackageSource[]): void {
		this.setProject("packages", packages);
	}

	getExtensionPaths(): string[] {
		return [...(this.settings.extensions ?? [])];
	}

	setExtensionPaths(paths: string[]): void {
		this.setGlobal("extensions", paths);
	}

	setProjectExtensionPaths(paths: string[]): void {
		this.setProject("extensions", paths);
	}

	getSkillPaths(): string[] {
		return [...(this.settings.skills ?? [])];
	}

	setSkillPaths(paths: string[]): void {
		this.setGlobal("skills", paths);
	}

	setProjectSkillPaths(paths: string[]): void {
		this.setProject("skills", paths);
	}

	getPromptTemplatePaths(): string[] {
		return [...(this.settings.prompts ?? [])];
	}

	setPromptTemplatePaths(paths: string[]): void {
		this.setGlobal("prompts", paths);
	}

	setProjectPromptTemplatePaths(paths: string[]): void {
		this.setProject("prompts", paths);
	}

	getThemePaths(): string[] {
		return [...(this.settings.themes ?? [])];
	}

	setThemePaths(paths: string[]): void {
		this.setGlobal("themes", paths);
	}

	setProjectThemePaths(paths: string[]): void {
		this.setProject("themes", paths);
	}

	getEnableSkillCommands(): boolean {
		return this.settings.enableSkillCommands ?? true;
	}

	setEnableSkillCommands(enabled: boolean): void {
		this.setGlobal("enableSkillCommands", enabled);
	}

	getThinkingBudgets(): ThinkingBudgetsSettings | undefined {
		return this.settings.thinkingBudgets;
	}

	getShowImages(): boolean {
		return this.settings.terminal?.showImages ?? true;
	}

	setShowImages(show: boolean): void {
		this.setNested("terminal", "showImages", show);
	}

	getBuddyEnabled(): boolean {
		return this.settings.terminal?.buddyEnabled ?? false;
	}

	setBuddyEnabled(enabled: boolean): void {
		this.setNested("terminal", "buddyEnabled", enabled);
	}

	getBuddySpecies(): number {
		return this.settings.terminal?.buddySpecies ?? 0;
	}

	setBuddySpecies(species: number): void {
		this.setNested("terminal", "buddySpecies", species);
	}
	getClearOnShrink(): boolean {
		// Settings takes precedence, then env var, then default false
		if (this.settings.terminal?.clearOnShrink !== undefined) {
			return this.settings.terminal.clearOnShrink;
		}
		return process.env.PI_CLEAR_ON_SHRINK === "1";
	}

	setClearOnShrink(enabled: boolean): void {
		this.setNested("terminal", "clearOnShrink", enabled);
	}

	getShowTokenStats(): boolean {
		return this.settings.terminal?.showTokenStats ?? true;
	}

	setShowTokenStats(enabled: boolean): void {
		this.setNested("terminal", "showTokenStats", enabled);
	}

	getShowWorkingTrace(): boolean {
		return this.settings.terminal?.showWorkingTrace ?? false;
	}

	setShowWorkingTrace(enabled: boolean): void {
		this.setNested("terminal", "showWorkingTrace", enabled);
	}

	getShowMemoryTrace(): boolean {
		return this.settings.terminal?.showMemoryTrace ?? false;
	}

	setShowMemoryTrace(enabled: boolean): void {
		this.setNested("terminal", "showMemoryTrace", enabled);
	}

	getPresenceEnabled(): boolean {
		return this.settings.presence?.enabled ?? true;
	}

	setPresenceEnabled(enabled: boolean): void {
		this.setNested("presence", "enabled", enabled);
	}

	getNextStepEnabled(): boolean {
		return this.settings.nextStep?.enabled ?? true;
	}

	setNextStepEnabled(enabled: boolean): void {
		this.setNested("nextStep", "enabled", enabled);
	}

	getImageAutoResize(): boolean {
		return this.settings.images?.autoResize ?? true;
	}

	setImageAutoResize(enabled: boolean): void {
		this.setNested("images", "autoResize", enabled);
	}

	getBlockImages(): boolean {
		return this.settings.images?.blockImages ?? false;
	}

	setBlockImages(blocked: boolean): void {
		this.setNested("images", "blockImages", blocked);
	}

	getEnabledModels(): string[] | undefined {
		return this.settings.enabledModels;
	}

	setEnabledModels(patterns: string[] | undefined): void {
		this.setGlobal("enabledModels", patterns);
	}

	getDoubleEscapeAction(): "fork" | "tree" | "none" {
		return this.settings.doubleEscapeAction ?? "tree";
	}

	setDoubleEscapeAction(action: "fork" | "tree" | "none"): void {
		this.setGlobal("doubleEscapeAction", action);
	}

	getShowHardwareCursor(): boolean {
		return this.settings.showHardwareCursor ?? process.env.PI_HARDWARE_CURSOR === "1";
	}

	setShowHardwareCursor(enabled: boolean): void {
		this.setGlobal("showHardwareCursor", enabled);
	}

	getEditorPaddingX(): number {
		return this.settings.editorPaddingX ?? 0;
	}

	setEditorPaddingX(padding: number): void {
		this.setGlobal("editorPaddingX", Math.max(0, Math.min(3, Math.floor(padding))));
	}

	getAutocompleteMaxVisible(): number {
		return this.settings.autocompleteMaxVisible ?? 5;
	}

	setAutocompleteMaxVisible(maxVisible: number): void {
		this.setGlobal("autocompleteMaxVisible", Math.max(3, Math.min(20, Math.floor(maxVisible))));
	}

	getCodeBlockIndent(): string {
		return this.settings.markdown?.codeBlockIndent ?? "  ";
	}

	getAutoUpdate(): "always" | "prompt" | "never" {
		return this.settings.autoUpdate ?? "prompt";
	}

	setAutoUpdate(mode: "always" | "prompt" | "never"): void {
		this.setGlobal("autoUpdate", mode);
	}

	getSkippedVersion(): string | undefined {
		return this.settings.skippedVersion;
	}

	setSkippedVersion(version: string | undefined): void {
		this.setGlobal("skippedVersion", version);
	}
}
