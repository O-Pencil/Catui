/**
 * [WHO]: ProviderSelectorComponent, a provider picker with protocol labels and current selection
 * [FROM]: Custom provider definitions, SearchableSelector, theme and @catui/tui
 * [TO]: AuthProviderConfigController, ModelOverlayController and components/index.ts
 * [HERE]: modes/interactive/components/provider-selector.ts, provider selection for interactive mode
 */

import { type Input, Text } from "@catui/tui";
import {
	getCustomProtocolProviderDefinition,
	isCustomProtocolProvider,
} from "../../../core/model/custom-providers.js";
import { theme } from "../theme/theme.js";
import { SearchableSelector } from "./searchable-selector.js";

interface ProviderItem {
	value: string;
	label: string;
	description?: string;
	isCurrent: boolean;
}

export class ProviderSelectorComponent extends SearchableSelector<ProviderItem> {
	constructor(
		providers: string[],
		currentProvider: string | undefined,
		private readonly onSelectCallback: (provider: string) => void,
		onCancel: () => void,
	) {
		super((p) => `${p.label} ${p.value}`, onCancel, "  No matching providers", "first");
		this.items = providers.map((provider) => {
			const custom = isCustomProtocolProvider(provider) ? getCustomProtocolProviderDefinition(provider) : undefined;
			return {
				value: provider,
				label: custom?.label ?? provider,
				description: custom?.description,
				isCurrent: provider === currentProvider,
			};
		});
		this.filteredItems = this.items;
		if (currentProvider) {
			this.selectedIndex = Math.max(0, this.items.findIndex((item) => item.isCurrent));
		}
		this.mountSearch([new Text(theme.fg("muted", "Search provider:"), 0, 0)]);
		this.updateList();
	}

	protected select(item: ProviderItem): void {
		this.onSelectCallback(item.value);
	}

	protected formatRow(item: ProviderItem, selected: boolean): string {
		const label = this.label(item.label, selected);
		const current = item.isCurrent ? theme.fg("success", " [current]") : "";
		const description = item.description ? theme.fg("muted", ` ${item.description}`) : "";
		return label + current + description;
	}

	getSearchInput(): Input {
		return this.searchInput;
	}
}
