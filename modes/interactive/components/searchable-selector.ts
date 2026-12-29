/**
 * [WHO]: SearchableSelector, a focused input and a scrolling list with wrapping keyboard navigation
 * [FROM]: @catui/tui input, fuzzy filter and keybindings, theme and DynamicBorder
 * [TO]: ModelSelectorComponent, ProviderSelectorComponent and PersonaSelectorComponent
 * [HERE]: modes/interactive/components/searchable-selector.ts, shared presentation for interactive pickers
 */

import { type Component, Container, type Focusable, fuzzyFilter, getEditorKeybindings, Input, Spacer, Text } from "@catui/tui";
import { theme } from "../theme/theme.js";
import { DynamicBorder } from "./dynamic-border.js";

const VISIBLE_ROWS = 10;

export abstract class SearchableSelector<T> extends Container implements Focusable {
	protected readonly searchInput = new Input();
	protected readonly listContainer = new Container();
	protected items: T[] = [];
	protected filteredItems: T[] = [];
	protected selectedIndex = 0;
	private _focused = false;

	protected constructor(
		private readonly searchText: (item: T) => string,
		protected readonly onCancelCallback: () => void,
		private readonly emptyMessage: string,
		private readonly filterSelection: "first" | "clamp" = "clamp",
	) {
		super();
		this.searchInput.onSubmit = () => this.confirm();
	}

	get focused(): boolean {
		return this._focused;
	}

	set focused(value: boolean) {
		this._focused = value;
		this.searchInput.focused = value;
	}

	// Model discovery populates the list after mounting. The other pickers render immediately.
	protected mountSearch(headers: Component[], initialQuery?: string, hints: string[] = []): void {
		this.addChild(new DynamicBorder());
		this.addChild(new Spacer(1));
		for (const header of headers) this.addChild(header);
		this.addChild(new Spacer(1));
		if (initialQuery) this.searchInput.setValue(initialQuery);
		this.addChild(this.searchInput);
		this.addChild(new Spacer(1));
		for (const [index, hint] of hints.entries()) {
			if (index > 0) this.addChild(new Spacer(1));
			this.addChild(new Text(theme.fg("muted", hint), 0, 0));
		}
		this.addChild(this.listContainer);
		this.addChild(new Spacer(1));
		this.addChild(new DynamicBorder());
	}

	protected filter(query: string): void {
		this.filteredItems = query ? fuzzyFilter(this.items, query, this.searchText) : this.items;
		this.selectedIndex = this.filterSelection === "first"
			? 0
			: Math.min(this.selectedIndex, Math.max(0, this.filteredItems.length - 1));
		this.updateList();
	}

	protected abstract select(item: T): void;
	protected abstract formatRow(item: T, selected: boolean): string;

	protected label(text: string, selected: boolean, gap = ""): string {
		const prefix = selected ? theme.fg("accent", "->") : "  ";
		return prefix + gap + (selected ? theme.fg("accent", text) : text);
	}

	protected updateList(): void {
		this.listContainer.clear();
		const count = this.filteredItems.length;
		const start = Math.max(0, Math.min(this.selectedIndex - Math.floor(VISIBLE_ROWS / 2), count - VISIBLE_ROWS));
		const end = Math.min(start + VISIBLE_ROWS, count);
		for (let index = start; index < end; index++) {
			const item = this.filteredItems[index];
			if (item) {
				const row = this.formatRow(item, index === this.selectedIndex);
				this.listContainer.addChild(new Text(row, 0, 0));
			}
		}
		if (count > VISIBLE_ROWS) {
			const position = `  (${this.selectedIndex + 1}/${count})`;
			this.listContainer.addChild(new Text(theme.fg("muted", position), 0, 0));
		}
		this.addFooter();
	}

	protected addFooter(): void {
		if (!this.filteredItems.length) {
			this.listContainer.addChild(new Text(theme.fg("muted", this.emptyMessage), 0, 0));
		}
	}

	private confirm(): void {
		const selected = this.filteredItems[this.selectedIndex];
		if (selected) this.select(selected);
	}

	private move(delta: number): void {
		const count = this.filteredItems.length;
		if (!count) return;
		this.selectedIndex = (this.selectedIndex + delta + count) % count;
		this.updateList();
	}

	// Model scope keys precede navigation. Discovery and account shortcuts follow it.
	protected handleNavigation(keyData: string, kb = getEditorKeybindings()): boolean {
		if (kb.matches(keyData, "selectUp")) this.move(-1);
		else if (kb.matches(keyData, "selectDown")) this.move(1);
		else if (kb.matches(keyData, "selectConfirm")) this.confirm();
		else if (kb.matches(keyData, "selectCancel")) this.onCancelCallback();
		else return false;
		return true;
	}

	protected search(keyData: string): void {
		this.searchInput.handleInput(keyData);
		this.filter(this.searchInput.getValue());
	}

	handleInput(keyData: string): void {
		if (!this.handleNavigation(keyData)) this.search(keyData);
	}
}
