/**
 * [WHO]: SettingsConfig, SettingsCallbacks, SettingsSelectorComponent
 * [FROM]: Depends on @catui/tui, the interactive theme, buddy sprites, borders and selected rows
 * [TO]: Consumed by SettingsOverlayController and the interactive component barrel
 * [HERE]: modes/interactive/components/settings-selector.ts - ordered rows, changes and submenus
 */

import type { ThinkingLevel } from "@catui/agent-core";
import type { Transport } from "@catui/ai/types";
import {
	Container,
	getCapabilities,
	type SelectItem,
	SelectList,
	type SettingItem,
	SettingsList,
	Spacer,
	Text,
} from "@catui/tui";
import { getSelectListTheme, getSettingsListTheme, theme } from "../theme/theme.js";
import { renderSelectedRows } from "./selected-row.js";
import { ALL_SPRITES } from "./buddy/pet-sprites.js";
import { DynamicBorder } from "./dynamic-border.js";

const THINKING_DESCRIPTIONS: Record<ThinkingLevel, string> = {
	off: "No reasoning",
	minimal: "Very brief reasoning (~1k tokens)",
	low: "Light reasoning (~2k tokens)",
	medium: "Moderate reasoning (~8k tokens)",
	high: "Deep reasoning (~16k tokens)",
	xhigh: "Maximum reasoning (~32k tokens)",
};

type AgentLoopFrameworkSettingValue = "model-default" | "standard" | "weak-model-compatible";

export interface SettingsConfig {
	autoCompact: boolean;
	showImages: boolean;
	autoResizeImages: boolean;
	blockImages: boolean;
	enableSkillCommands: boolean;
	steeringMode: "all" | "one-at-a-time";
	followUpMode: "all" | "one-at-a-time";
	transport: Transport;
	agentLoopFramework: AgentLoopFrameworkSettingValue;
	thinkingLevel: ThinkingLevel;
	availableThinkingLevels: ThinkingLevel[];
	currentTheme: string;
	availableThemes: string[];
	hideThinkingBlock: boolean;
	collapseChangelog: boolean;
	doubleEscapeAction: "fork" | "tree" | "none";
	showHardwareCursor: boolean;
	editorPaddingX: number;
	autocompleteMaxVisible: number;
	quietStartup: boolean;
	clearOnShrink: boolean;
	showTokenStats: boolean;
	buddyEnabled: boolean;
	buddySpecies: number;
	showWorkingTrace: boolean;
	showMemoryTrace: boolean;
	presenceEnabled: boolean;
	nextStepEnabled: boolean;
	evolutionRemotePush?: boolean;
}

export interface SettingsCallbacks {
	onAutoCompactChange: (enabled: boolean) => void;
	onShowImagesChange: (enabled: boolean) => void;
	onAutoResizeImagesChange: (enabled: boolean) => void;
	onBlockImagesChange: (blocked: boolean) => void;
	onEnableSkillCommandsChange: (enabled: boolean) => void;
	onSteeringModeChange: (mode: "all" | "one-at-a-time") => void;
	onFollowUpModeChange: (mode: "all" | "one-at-a-time") => void;
	onTransportChange: (transport: Transport) => void;
	onAgentLoopFrameworkChange: (framework: AgentLoopFrameworkSettingValue) => void;
	onThinkingLevelChange: (level: ThinkingLevel) => void;
	onThemeChange: (theme: string) => void;
	onThemePreview?: (theme: string) => void;
	onHideThinkingBlockChange: (hidden: boolean) => void;
	onCollapseChangelogChange: (collapsed: boolean) => void;
	onDoubleEscapeActionChange: (action: "fork" | "tree" | "none") => void;
	onShowHardwareCursorChange: (enabled: boolean) => void;
	onEditorPaddingXChange: (padding: number) => void;
	onAutocompleteMaxVisibleChange: (maxVisible: number) => void;
	onQuietStartupChange: (enabled: boolean) => void;
	onClearOnShrinkChange: (enabled: boolean) => void;
	onShowTokenStatsChange: (enabled: boolean) => void;
	onBuddyEnabledChange: (enabled: boolean) => void;
	onBuddySpeciesChange: (species: number) => void;
	onShowWorkingTraceChange: (enabled: boolean) => void;
	onShowMemoryTraceChange: (enabled: boolean) => void;
	onPresenceEnabledChange: (enabled: boolean) => void;
	onNextStepEnabledChange: (enabled: boolean) => void;
	onEvolutionRemotePushChange: (enabled: boolean) => void;
	onCancel: () => void;
}

/**
 * A submenu component for selecting from a list of options.
 */
class SelectSubmenu extends Container {
	override render(width: number): string[] { return renderSelectedRows(super.render(width), width); }
	private selectList: SelectList;

	constructor(
		title: string,
		description: string,
		options: SelectItem[],
		currentValue: string,
		onSelect: (value: string) => void,
		onCancel: () => void,
		onSelectionChange?: (value: string) => void,
	) {
		super();

		// Title
		this.addChild(new Text(theme.bold(theme.fg("accent", title)), 0, 0));

		// Description
		if (description) {
			this.addChild(new Spacer(1));
			this.addChild(new Text(theme.fg("muted", description), 0, 0));
		}

		// Spacer
		this.addChild(new Spacer(1));

		// Select list
		this.selectList = new SelectList(options, Math.min(options.length, 10), getSelectListTheme());

		// Pre-select current value
		const currentIndex = options.findIndex((o) => o.value === currentValue);
		if (currentIndex !== -1) {
			this.selectList.setSelectedIndex(currentIndex);
		}

		this.selectList.onSelect = (item) => {
			onSelect(item.value);
		};

		this.selectList.onCancel = onCancel;

		if (onSelectionChange) {
			this.selectList.onSelectionChange = (item) => {
				onSelectionChange(item.value);
			};
		}

		this.addChild(this.selectList);

		// Hint
		this.addChild(new Spacer(1));
		this.addChild(new Text(theme.fg("dim", "  Enter to select · Esc to go back"), 0, 0));
	}

	handleInput(data: string): void {
		this.selectList.handleInput(data);
	}
}

/**
 * Main settings selector component.
 */
export class SettingsSelectorComponent extends Container {
	override render(width: number): string[] { return renderSelectedRows(super.render(width), width); }
	private settingsList: SettingsList;

	constructor(config: SettingsConfig, callbacks: SettingsCallbacks) {
		super();

		const items: SettingItem[] = [];
		const changes = new Map<string, (value: string) => void>();

		function choice<T extends string>(
			id: string, label: string, description: string,
			currentValue: T, values: T[], change: (value: T) => void,
		) {
			items.push({ id, label, description, currentValue, values });
			// SettingsList cycles through the supplied values.
			changes.set(id, (value) => change(value as T));
		}

		function toggle(
			id: string, label: string, description: string,
			enabled: boolean, change: (enabled: boolean) => void,
		) {
			choice(id, label, description, enabled ? "true" : "false", ["true", "false"],
				(value) => change(value === "true"));
		}

		toggle("autocompact", "Auto-compact", "Automatically compact context when it gets too large",
			config.autoCompact, (enabled) => callbacks.onAutoCompactChange(enabled));
		if (getCapabilities().images) {
			toggle("show-images", "Show images", "Render images inline in terminal",
				config.showImages, (enabled) => callbacks.onShowImagesChange(enabled));
		}
		toggle("auto-resize-images", "Auto-resize images",
			"Resize large images to 2000x2000 max for better model compatibility",
			config.autoResizeImages, (enabled) => callbacks.onAutoResizeImagesChange(enabled));
		toggle("block-images", "Block images", "Prevent images from being sent to LLM providers",
			config.blockImages, (blocked) => callbacks.onBlockImagesChange(blocked));
		toggle("skill-commands", "Skill commands", "Register skills as /skill:name commands",
			config.enableSkillCommands, (enabled) => callbacks.onEnableSkillCommandsChange(enabled));

		toggle("show-hardware-cursor", "Show hardware cursor",
			"Show the terminal cursor while still positioning it for IME support",
			config.showHardwareCursor, (enabled) => callbacks.onShowHardwareCursorChange(enabled));
		choice("editor-padding", "Editor padding", "Horizontal padding for input editor (0-3)",
			String(config.editorPaddingX), ["0", "1", "2", "3"],
			(value) => callbacks.onEditorPaddingXChange(parseInt(value, 10)));
		choice("autocomplete-max-visible", "Autocomplete max items", "Max visible items in autocomplete dropdown (3-20)",
			String(config.autocompleteMaxVisible), ["3", "5", "7", "10", "15", "20"],
			(value) => callbacks.onAutocompleteMaxVisibleChange(parseInt(value, 10)));
		toggle("clear-on-shrink", "Clear on shrink", "Clear empty rows when content shrinks (may cause flicker)",
			config.clearOnShrink, (enabled) => callbacks.onClearOnShrinkChange(enabled));
		toggle("show-token-stats", "Show token stats", "Show token usage in footer (input, output, cost)",
			config.showTokenStats, (enabled) => callbacks.onShowTokenStatsChange(enabled));

		toggle("buddy-enabled", "Buddy pet", "Show an animated terminal pet above the footer",
			config.buddyEnabled, (enabled) => callbacks.onBuddyEnabledChange(enabled));
		// Preserve both existing notifications, on selection and when SettingsList commits the value.
		const changeSpecies = (value: string) => callbacks.onBuddySpeciesChange(parseInt(value, 10));
		changes.set("buddy-species", changeSpecies);
		items.push({
			id: "buddy-species",
			label: "Cat style",
			description: "Pick from several small ASCII cats with occasional idle blinks",
			currentValue: String(config.buddySpecies),
			submenu: (currentValue, done) =>
				new SelectSubmenu(
					"Cat style",
					"Pick a small terminal cat",
					ALL_SPRITES.map((sprite, index) => ({ value: String(index), label: sprite.name })),
					currentValue,
					(value) => {
						changeSpecies(value);
						done(value);
					},
					() => done(),
				),
		});
		toggle("presence-enabled", "Presence greeting",
			"Show AI-generated greeting and idle messages based on memory context",
			config.presenceEnabled, (enabled) => callbacks.onPresenceEnabledChange(enabled));
		toggle("next-step-enabled", "Suggest next steps",
			"Append a Codex-style rule so the agent proposes natural follow-ups after completing a task",
			config.nextStepEnabled, (enabled) => callbacks.onNextStepEnabledChange(enabled));
		if (config.evolutionRemotePush !== undefined) {
			toggle("evolution-remote-push", "Evolution remote push",
				"Allow source evolution to push verified repairs and open PRs without manual review",
				config.evolutionRemotePush, (enabled) => callbacks.onEvolutionRemotePushChange(enabled));
		}

		choice("steering-mode", "Steering mode",
			"Enter while streaming queues steering messages. 'one-at-a-time': deliver one, wait for response. 'all': deliver all at once.",
			config.steeringMode, ["one-at-a-time", "all"], (mode) => callbacks.onSteeringModeChange(mode));
		choice("follow-up-mode", "Follow-up mode",
			"Alt+Enter queues follow-up messages until agent stops. 'one-at-a-time': deliver one, wait for response. 'all': deliver all at once.",
			config.followUpMode, ["one-at-a-time", "all"], (mode) => callbacks.onFollowUpModeChange(mode));
		choice("transport", "Transport", "Preferred transport for providers that support multiple transports",
			config.transport, ["sse", "websocket", "auto"], (transport) => callbacks.onTransportChange(transport));
		choice("agent-loop", "Agent loop",
			"Loop adaptation. Model default preserves per-model configuration; standard and weak-model-compatible now run the same unified loop (the latter is a legacy alias).",
			config.agentLoopFramework, ["model-default", "standard", "weak-model-compatible"],
			(framework) => callbacks.onAgentLoopFrameworkChange(framework));

		toggle("hide-thinking", "Hide thinking", "Hide thinking blocks in assistant responses",
			config.hideThinkingBlock, (hidden) => callbacks.onHideThinkingBlockChange(hidden));
		toggle("collapse-changelog", "Collapse changelog", "Show condensed changelog after updates",
			config.collapseChangelog, (collapsed) => callbacks.onCollapseChangelogChange(collapsed));
		toggle("quiet-startup", "Quiet startup", "Disable verbose printing at startup",
			config.quietStartup, (enabled) => callbacks.onQuietStartupChange(enabled));
		toggle("show-working-trace", "Show working trace", "Show coding and tool execution steps in chat",
			config.showWorkingTrace, (enabled) => callbacks.onShowWorkingTraceChange(enabled));
		toggle("show-memory-trace", "Show memory trace", "Show NanoMem search, recall, and alignment traces in chat",
			config.showMemoryTrace, (enabled) => callbacks.onShowMemoryTraceChange(enabled));
		choice("double-escape-action", "Double-escape action", "Action when pressing Escape twice with empty editor",
			config.doubleEscapeAction, ["tree", "fork", "none"], (action) => callbacks.onDoubleEscapeActionChange(action));

		items.push(
			{
				id: "thinking",
				label: "Thinking level",
				description: "Reasoning depth for thinking-capable models",
				currentValue: config.thinkingLevel,
				submenu: (currentValue, done) =>
					new SelectSubmenu(
						"Thinking Level",
						"Select reasoning depth for thinking-capable models",
						config.availableThinkingLevels.map((level) => ({
							value: level,
							label: level,
							description: THINKING_DESCRIPTIONS[level],
						})),
						currentValue,
						(value) => {
							callbacks.onThinkingLevelChange(value as ThinkingLevel);
							done(value);
						},
						() => done(),
					),
			},
			{
				id: "theme",
				label: "Theme",
				description: "Color theme for the interface",
				currentValue: config.currentTheme,
				submenu: (currentValue, done) =>
					new SelectSubmenu(
						"Theme",
						"Select color theme",
						config.availableThemes.map((t) => ({
							value: t,
							label: t,
						})),
						currentValue,
						(value) => {
							callbacks.onThemeChange(value);
							done(value);
						},
						() => {
							// Restore original theme on cancel
							callbacks.onThemePreview?.(currentValue);
							done();
						},
						(value) => {
							// Preview theme on selection change
							callbacks.onThemePreview?.(value);
						},
					),
			},
		);

		// Add borders
		this.addChild(new DynamicBorder());

		this.settingsList = new SettingsList(
			items,
			10,
			getSettingsListTheme(),
			(id, value) => changes.get(id)?.(value),
			callbacks.onCancel,
			{ enableSearch: true },
		);

		this.addChild(this.settingsList);
		this.addChild(new DynamicBorder());
	}

	getSettingsList(): SettingsList {
		return this.settingsList;
	}
}
