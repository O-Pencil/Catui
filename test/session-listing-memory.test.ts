/**
 * [WHO]: SessionManager.listAll() bounded search-index and full-text picker coverage
 * [FROM]: Depends on SessionManager, session-search, SessionSelectorComponent and temporary JSONL fixtures
 * [TO]: None (test-only)
 * [HERE]: test/session-listing-memory.test.ts - prevents session history scans from retaining unbounded message text
 */

import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { SessionManager } from "../core/session/session-manager.js";
import { forkSearchHit, searchSessionText } from "../core/session/session-search.js";

const MAX_SEARCH_TEXT_CHARS = 8 * 1024;

test("full text finds a middle message and forks only that branch, even after a sibling was started", async t => {
	const root = mkdtempSync(join(tmpdir(), "catui-find-session-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const session = SessionManager.create(root, root);
	const first = session.appendMessage({ role: "user", timestamp: 1, content: "a".repeat(6000) });
	const target = session.appendMessage({ role: "user", timestamp: 2, content: "Find 本文 inside 🐱" });
	session.branch(first);
	const other = session.appendMessage({ role: "user", timestamp: 3, content: "b".repeat(6000) });
	session.appendCustomEntry("private", { title: "Find 本文 inside" });
	const sessions = await SessionManager.list(root, root);
	assert.equal(sessions[0].allMessagesText.length, MAX_SEARCH_TEXT_CHARS);
	assert.doesNotMatch(sessions[0].allMessagesText, /本文/);
	const controller = new AbortController();
	const { hits } = await searchSessionText(sessions, "FIND 本文", controller.signal);
	assert.equal(hits.length, 1);
	assert.equal(hits[0].entryId, target);
	assert.equal(hits[0].parentId, first);
	assert.match(hits[0].snippet, /🐱/);
	const copy = SessionManager.open(forkSearchHit(hits[0]));
	assert.equal(copy.getHeader()?.parentSession, session.getSessionFile());
	assert.equal(copy.getLeafId(), target);
	assert.deepEqual(copy.getEntries().map(e => e.id), [first, target]);
	assert.ok(session.getEntry(other));
	session.appendSessionInfo("changed");
	assert.throws(() => forkSearchHit(hits[0]), /changed/);
	session.releaseSessionFile();
	const scan = searchSessionText(sessions, "find", controller.signal);
	controller.abort();
	await assert.rejects(scan, {name: "AbortError"});
});

test("the picker can fork at a matched entry across labels without leaving dangling parents", async t => {
	const { initTheme } = await import("../modes/interactive/theme/theme.js");
	const { SessionSelectorComponent } = await import("../modes/interactive/components/session-selector.js");
	initTheme("dark");
	const root = mkdtempSync(join(tmpdir(), "catui-picker-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const session = SessionManager.create(root, root);
	const first = session.appendMessage({ role: "user", timestamp: 1, content: "start" });
	session.appendLabelChange(first, "bookmark");
	const target = session.appendMessage({ role: "user", timestamp: 2, content: "needle" });
	const last = session.appendMessage({ role: "user", timestamp: 3, content: "after" });
	session.releaseSessionFile();
	const rows = await SessionManager.list(root, root);
	let chosen: string | undefined;
	const noop = () => {};
	const picker = new SessionSelectorComponent(async () => rows, async () => [], path => { chosen = path; }, noop, noop, noop);
	await new Promise<void>(resolve => setImmediate(resolve));
	for (const c of "needle") picker.handleInput(c);
	picker.handleInput("\x06");
	for (let i = 0; i < 100 && !picker.render(120).join("\n").includes("Branch"); i++) {
		await new Promise(resolve => setTimeout(resolve, 5));
	}
	assert.match(picker.render(120).join("\n"), /Enter to fork here/);
	picker.handleInput("\r");
	assert.ok(chosen);
	assert.notEqual(chosen, session.getSessionFile());
	const copy = SessionManager.open(chosen);
	assert.equal(copy.getLabel(first), "bookmark");
	assert.equal(copy.getEntry(target)?.parentId, first);
	assert.equal(copy.getEntry(last), undefined);
	assert.equal(SessionManager.open(session.getSessionFile()!).getLeafId(), last);
});

test("session listing keeps a bounded head-and-tail search index for large histories", async () => {
	const agentDir = mkdtempSync(join(tmpdir(), "catui-session-listing-"));
	const projectDir = join(agentDir, "sessions", "project");
	mkdirSync(projectDir, { recursive: true });

	const timestamp = "2026-08-09T00:00:00.000Z";
	const sessionFile = join(projectDir, "large.jsonl");
	const lines = [
		{
			type: "session",
			version: 3,
			id: "large-session",
			timestamp,
			cwd: "/workspace",
		},
		{
			type: "session_info",
			id: "large-session-name",
			parentId: null,
			timestamp,
			name: "Large regression fixture",
		},
		{
			type: "message",
			id: "early-message",
			parentId: null,
			timestamp,
			message: {
				role: "user",
				content: `EARLY_SENTINEL ${"a".repeat(12_000)}`,
				timestamp: Date.parse(timestamp),
			},
		},
		{
			type: "message",
			id: "late-message",
			parentId: "early-message",
			timestamp: "2026-08-09T00:01:00.000Z",
			message: {
				role: "assistant",
				content: `${"b".repeat(12_000)} LATE_SENTINEL`,
				timestamp: Date.parse("2026-08-09T00:01:00.000Z"),
			},
		},
	];
	writeFileSync(sessionFile, `${lines.map((line) => JSON.stringify(line)).join("\n")}\n`, "utf8");
	for (let index = 0; index < 31; index++) {
		const id = `small-session-${index}`;
		const smallLines = [
			{ type: "session", version: 3, id, timestamp, cwd: "/workspace" },
			{
				type: "message",
				id: `${id}-message`,
				parentId: null,
				timestamp,
				message: { role: "user", content: `small fixture ${index}`, timestamp: Date.parse(timestamp) },
			},
		];
		writeFileSync(
			join(projectDir, `${id}.jsonl`),
			`${smallLines.map((line) => JSON.stringify(line)).join("\n")}\n`,
			"utf8",
		);
	}

	try {
		const sessions = await SessionManager.listAll(undefined, {
			id: "test",
			path: agentDir,
		});

		assert.equal(sessions.length, 32);
		const session = sessions.find((candidate) => candidate.id === "large-session");
		assert.ok(session);
		assert.equal(session.name, "Large regression fixture");
		assert.equal(session.messageCount, 2);
		assert.equal(session.modified.toISOString(), "2026-08-09T00:01:00.000Z");
		assert.match(session.firstMessage, /EARLY_SENTINEL/);
		assert.match(session.allMessagesText, /EARLY_SENTINEL/);
		assert.match(session.allMessagesText, /LATE_SENTINEL/);
		assert.ok(
			session.allMessagesText.length <= MAX_SEARCH_TEXT_CHARS,
			`search index retained ${session.allMessagesText.length} characters`,
		);
	} finally {
		rmSync(agentDir, { recursive: true, force: true });
	}
});
