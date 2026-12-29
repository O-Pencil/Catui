/**
 * [WHO]: PersonaSelectorComponent, a persona picker with description search and active persona first
 * [FROM]: SearchableSelector, theme and @catui/tui
 * [TO]: PersonaCommandHandlersController, emits selected persona id
 * [HERE]: modes/interactive/components/persona-selector.ts, persona selection for interactive mode
 */

import { Text, type TUI } from "@catui/tui";
import { theme } from "../theme/theme.js";
import { SearchableSelector } from "./searchable-selector.js";

interface PersonaItem {
	id: string;
	description: string;
	isActive: boolean;
}

export class PersonaSelectorComponent extends SearchableSelector<PersonaItem> {
	constructor(
		_tui: TUI,
		personaIds: string[],
		activePersonaId: string | undefined,
		getDescription: (id: string) => string,
		private readonly onSelectCallback: (personaId: string) => void,
		onCancel: () => void,
	) {
		super((p) => `${p.id} ${p.description}`, onCancel, "  No personas found");
		this.items = personaIds.map((id) => ({
			id,
			description: getDescription(id),
			isActive: id === activePersonaId,
		}));
		this.items.sort((a, b) => {
			if (a.isActive !== b.isActive) return a.isActive ? -1 : 1;
			return a.id.localeCompare(b.id);
		});
		this.filteredItems = this.items;
		this.mountSearch([new Text(theme.fg("muted", "Select a persona to switch to:"), 0, 0)]);
		this.updateList();
	}

	protected select(item: PersonaItem): void {
		this.onSelectCallback(item.id);
	}

	protected formatRow(item: PersonaItem, selected: boolean): string {
		const label = this.label(item.id, selected, " ");
		const active = item.isActive ? theme.fg("success", " [active]") : "";
		const desc = item.description ? theme.fg("muted", ` — ${item.description}`) : "";
		return label + active + desc;
	}
}
