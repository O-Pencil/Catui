/**
 * [WHO]: SessionHistorySearch renders and controls the explicit full-text search in the resume picker
 * [FROM]: Session search and TUI keybindings, colors and width helpers
 * [TO]: SessionList
 * [HERE]: modes/interactive/components/session-history-search.ts - short-lived picker state
 */
import { getEditorKeybindings, matchesKey, truncateToWidth } from "@catui/tui";
import type { SessionInfo } from "../../../core/session/session-manager.js";
import { forkSearchHit, searchSessionText } from "../../../core/session/session-search.js";
import { theme } from "../theme/theme.js";

function safe(value: string): string {
	return value.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/gu, " ");
}

export class SessionHistorySearch {
	private controller = new AbortController();
	private result?: Awaited<ReturnType<typeof searchSessionText>>;
	private index = 0;
	private error?: string;

	constructor(sessions: SessionInfo[], query: string, render: () => void) {
		const { signal } = this.controller;
		searchSessionText(sessions, query, signal).then(
			result => { this.result = result; },
			error => { this.error = String(error); },
		).then(() => { if (!signal.aborted) render(); });
	}

	stop(): void {
		this.controller.abort();
	}

	input(key: string, select: (path: string) => void): boolean {
		const kb = getEditorKeybindings();
		if (kb.matches(key, "selectCancel") || matchesKey(key, "ctrl+c")) return false;
		if (!this.result?.hits.length) return true;
		const hits = this.result.hits;
		if (kb.matches(key, "selectUp")) this.index--;
		if (kb.matches(key, "selectDown")) this.index++;
		if (kb.matches(key, "selectPageUp")) this.index -= 6;
		if (kb.matches(key, "selectPageDown")) this.index += 6;
		this.index = Math.min(Math.max(this.index, 0), hits.length - 1);
		if (kb.matches(key, "selectConfirm")) {
			try {
				const path = forkSearchHit(hits[this.index]);
				select(path);
				return false;
			} catch (error) {
				this.error = error instanceof Error ? error.message : String(error);
			}
		}
		return true;
	}

	render(width: number): string[] {
		const line = (text: string) => truncateToWidth(safe(text), width, "…");
		if (this.error) return [theme.fg("error", line(this.error)), line("Esc to return")];
		if (!this.result) return [line("Searching all messages…  Esc to cancel")];
		const { hits, skipped, limited } = this.result;
		const count = hits.length + (limited ? "+" : "");
		const rows = [
			theme.fg("accent", line(`Enter to fork here · Esc back · ${count} hits · ${skipped} skipped`)),
		];
		if (!hits.length) return rows;
		const start = Math.max(0, Math.min(this.index - 3, hits.length - 6));
		for (const [i, hit] of hits.slice(start, start + 6).entries()) {
			const selected = start + i === this.index;
			const preview = line(`${selected ? "›" : " "} ${hit.role} · ${hit.snippet}`);
			rows.push(selected ? theme.fg("accent", preview) : preview);
		}
		const hit = hits[this.index];
		rows.push(
			line(`Branch  ${hit.parentId ?? "root"} → ${hit.entryId}`),
			line(`Session  ${hit.session.name ?? hit.session.id}`),
			theme.fg("muted", line(hit.session.path)),
		);
		return rows;
	}
}
