/**
 * [WHO]: Provides ModelSelectorComponent — model picker UI with scope/filter/add-OpenRouter/update-API-key affordances
 * [FROM]: Depends on @catui/ai, @catui/tui, model-registry types, theme,
 *         SearchableSelector, keybinding hints, selected-row presentation
 * [TO]: Consumed by ModelOverlayController and components/index.ts; emits selected
 *       models only, while provider configuration is owned by the caller
 * [HERE]: modes/interactive/components/model-selector.ts — presentation component for model selection
 */

import type { Model } from "@catui/ai/types";
import { modelsAreEqual } from "@catui/ai/models";
import { getEditorKeybindings, type Input, matchesKey, Spacer, Text, type TUI } from "@catui/tui";
import type { ModelRegistry } from "../../../core/model-registry.js";
import { theme } from "../theme/theme.js";
import { renderSelectedRows } from "./selected-row.js";
import { SearchableSelector } from "./searchable-selector.js";
import { keyHint } from "./keybinding-hints.js";

interface ModelItem {
	provider: string;
	id: string;
	model: Model<any>;
}

interface ScopedModelItem {
	model: Model<any>;
	thinkingLevel: string;
}

type ModelScope = "all" | "scoped";

export class ModelSelectorComponent extends SearchableSelector<ModelItem> {
	override render(width: number): string[] { return renderSelectedRows(super.render(width), width); }
	private allModels: ModelItem[] = [];
	private scopedModelItems: ModelItem[] = [];
	private errorMessage?: string;
	private scope: ModelScope;
	private scopeText?: Text;
	private scopeHintText?: Text;

	constructor(
		private readonly tui: TUI,
		private readonly currentModel: Model<any> | undefined,
		private readonly modelRegistry: ModelRegistry,
		private readonly scopedModels: ReadonlyArray<ScopedModelItem>,
		private readonly onSelectCallback: (model: Model<any>) => void,
		onCancel: () => void,
		initialSearchInput?: string,
		private readonly filterByProvider?: string,
		private readonly onAddOpenRouterModel?: () => void,
		private readonly onConfigureApiKey?: () => void,
	) {
		super(({ id, provider }) => `${id} ${provider}`, onCancel, "  No matching models");
		this.scope = scopedModels.length > 0 && !filterByProvider ? "scoped" : "all";
		const headers: Text[] = [];
		if (filterByProvider) {
			headers.push(new Text(theme.fg("muted", `Provider: ${filterByProvider}`), 0, 0));
		} else if (scopedModels.length > 0) {
			this.scopeText = new Text(this.getScopeText(), 0, 0);
			this.scopeHintText = new Text(this.getScopeHintText(), 0, 0);
			headers.push(this.scopeText, this.scopeHintText);
		}

		const hints: string[] = [];
		if (onAddOpenRouterModel) hints.push("Ctrl+N: add OpenRouter model by id (same as openrouter.ai)");
		if (onConfigureApiKey) hints.push("Ctrl+K: update API key for current provider");
		hints.push("Ctrl+R: refresh remote models (discovery)");
		this.mountSearch(headers, initialSearchInput, hints);

		this.loadModels().then(() => {
			if (initialSearchInput) {
				this.filter(initialSearchInput);
			} else {
				this.updateList();
			}
			this.tui.requestRender();
		});
	}

	private async loadModels(): Promise<void> {
		let models: ModelItem[];

		this.modelRegistry.refresh();
		const loadError = this.modelRegistry.getError();
		if (loadError) {
			this.errorMessage = loadError;
		}

		try {
			const allModels = this.modelRegistry.getAll();
			models = allModels.map((model: Model<any>) => ({
				provider: model.provider,
				id: model.id,
				model,
			}));
		} catch (error) {
			this.allModels = [];
			this.scopedModelItems = [];
			this.items = [];
			this.filteredItems = [];
			this.errorMessage =
				error instanceof Error ? error.message : String(error);
			return;
		}

		this.allModels = this.sortModels(models);
		if (this.filterByProvider) {
			const provider = this.filterByProvider.toLowerCase();
			this.allModels = this.allModels.filter(
				(model) => model.provider.toLowerCase() === provider,
			);
		}
		this.scopedModelItems = this.sortModels(
			this.scopedModels.map((scoped) => ({
				provider: scoped.model.provider,
				id: scoped.model.id,
				model: scoped.model,
			})),
		);
		this.items =
			this.scope === "scoped" ? this.scopedModelItems : this.allModels;
		if (this.filterByProvider) {
			this.items = this.allModels;
		}
		this.filteredItems = this.items;
		this.selectedIndex = Math.min(
			this.selectedIndex,
			Math.max(0, this.filteredItems.length - 1),
		);
	}

	private sortModels(models: ModelItem[]): ModelItem[] {
		const sorted = [...models];
		sorted.sort((a, b) => {
			const aIsCurrent = modelsAreEqual(this.currentModel, a.model);
			const bIsCurrent = modelsAreEqual(this.currentModel, b.model);
			if (aIsCurrent && !bIsCurrent) return -1;
			if (!aIsCurrent && bIsCurrent) return 1;
			return a.provider.localeCompare(b.provider);
		});
		return sorted;
	}

	private getScopeText(): string {
		const allText =
			this.scope === "all"
				? theme.fg("accent", "all")
				: theme.fg("muted", "all");
		const scopedText =
			this.scope === "scoped"
				? theme.fg("accent", "scoped")
				: theme.fg("muted", "scoped");
		return `${theme.fg("muted", "Scope: ")}${allText}${theme.fg("muted", " | ")}${scopedText}`;
	}

	private getScopeHintText(): string {
		return keyHint("tab", "scope") + theme.fg("muted", " (all/scoped)");
	}

	private setScope(scope: ModelScope): void {
		if (this.scope === scope) return;
		this.scope = scope;
		this.items =
			this.scope === "scoped" ? this.scopedModelItems : this.allModels;
		this.selectedIndex = 0;
		this.filter(this.searchInput.getValue());
		if (this.scopeText) {
			this.scopeText.setText(this.getScopeText());
		}
	}

	protected formatRow(item: ModelItem, selected: boolean): string {
		const isCurrent = modelsAreEqual(this.currentModel, item.model);
		const needsKey = !this.modelRegistry.authStorage.hasAuth(item.provider);
		const label = this.label(item.id, selected);
		const providerBadge = theme.fg("muted", `[${item.provider}]`);
		const discoveredBadge = item.model.source === "discovery" ? theme.fg("muted", " (remote)") : "";
		const checkmark = isCurrent ? theme.fg("success", " current") : "";
		const needsKeyHint = needsKey ? theme.fg("warning", " [needs API key]") : "";
		return `${label} ${providerBadge}${discoveredBadge}${checkmark}${needsKeyHint}`;
	}

	protected override addFooter(): void {
		if (this.errorMessage) {
			for (const line of this.errorMessage.split("\n")) {
				this.listContainer.addChild(new Text(theme.fg("error", line), 0, 0));
			}
		} else if (!this.filteredItems.length) {
			super.addFooter();
		} else {
			const selected = this.filteredItems[this.selectedIndex];
			this.listContainer.addChild(new Spacer(1));
			this.listContainer.addChild(new Text(theme.fg("muted", `  Model Name: ${selected.model.name}`), 0, 0));
		}
	}

	override handleInput(keyData: string): void {
		const kb = getEditorKeybindings();
		if (kb.matches(keyData, "tab")) {
			if (!this.filterByProvider && this.scopedModelItems.length > 0) {
				const nextScope: ModelScope =
					this.scope === "all" ? "scoped" : "all";
				this.setScope(nextScope);
				if (this.scopeHintText) {
					this.scopeHintText.setText(this.getScopeHintText());
				}
			}
			return;
		}

		if (this.handleNavigation(keyData, kb)) return;
		if (this.onAddOpenRouterModel && matchesKey(keyData, "ctrl+n")) {
			this.onAddOpenRouterModel();
		} else if (this.onConfigureApiKey && matchesKey(keyData, "ctrl+k")) {
			this.onConfigureApiKey();
		} else if (matchesKey(keyData, "ctrl+r")) {
			void this.refreshDiscovery();
		} else {
			this.search(keyData);
		}
	}

	/**
	 * Trigger remote model discovery and reload the model list.
	 * Shows a brief status message while refreshing.
	 */
	private async refreshDiscovery(): Promise<void> {
		this.errorMessage = undefined;
		this.listContainer.clear();
		this.listContainer.addChild(
			new Text(theme.fg("muted", "  Refreshing remote models..."), 0, 0),
		);
		this.tui.requestRender();

		try {
			await this.modelRegistry.refreshWithDiscovery();
			await this.loadModels();
			if (this.searchInput.getValue()) {
				this.filter(this.searchInput.getValue());
			} else {
				this.updateList();
			}
		} catch {
			this.errorMessage = "Failed to refresh remote models";
			this.updateList();
		}
		this.tui.requestRender();
	}

	protected async select({ model }: ModelItem): Promise<void> {
		try {
			const refreshedModel =
				this.modelRegistry.find(model.provider, model.id) ?? model;
			this.onSelectCallback(refreshedModel);
		} catch (error) {
			// Ensure selector is closed on any error
			this.onCancelCallback();
			throw error;
		}
	}

	getSearchInput(): Input {
		return this.searchInput;
	}
}
