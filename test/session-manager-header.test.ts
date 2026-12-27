/**
 * [WHO]: Session validation, safe copy, concurrent writer and restricted switch regressions
 * [FROM]: SessionManager and disposable local journals
 * [TO]: test:sessions and the interactive-memory suite
 * [HERE]: test/session-manager-header.test.ts - session persistence contracts
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, existsSync, linkSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { loadEntriesFromFile, SessionManager } from "../core/session/session-manager.js";
import { diskRevision, recoverSessionCopy, SessionWriter } from "../core/session/session-file.js";

function createTempDir(prefix: string): string {
	return mkdtempSync(join(tmpdir(), prefix));
}

test("session-manager drops files without a valid session header id", () => {
	const root = createTempDir("catui-session-header-");
	try {
		const file = join(root, "bad.jsonl");
		writeFileSync(
			file,
			`${JSON.stringify({ type: "session", timestamp: new Date().toISOString(), cwd: root })}\n`,
			"utf-8",
		);

		assert.deepEqual(loadEntriesFromFile(file), []);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("session-manager keeps files with a valid session header", () => {
	const root = createTempDir("catui-session-header-");
	try {
		const file = join(root, "good.jsonl");
		const header = {
			type: "session",
			id: "session-1",
			timestamp: new Date().toISOString(),
			cwd: root,
		};
		writeFileSync(file, `${JSON.stringify(header)}\n`, "utf-8");

		assert.deepEqual(loadEntriesFromFile(file), [header]);
	} finally {
		rmSync(root, { recursive: true, force: true });
	}
});

test("session recovery never changes an invalid original or overwrites a destination", t => {
	const root = createTempDir("catui-session-invalid-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const file = join(root, "note.md");
	const copy = join(root, "new.jsonl");
	for (const content of ["# Keep this note\n", " \n", "{}", "null", '{"type":"session","id":']) {
		writeFileSync(file, content);
		assert.throws(() => SessionManager.open(file), /line 1/);
		assert.throws(() => recoverSessionCopy(file, copy), /line 1/);
		assert.equal(readFileSync(file, "utf8"), content);
		assert.equal(existsSync(copy), false);
	}
	writeFileSync(file, "");
	const manager = SessionManager.open(file);
	manager.appendSessionInfo("original");
	manager.releaseSessionFile();
	const prefix = readFileSync(file, "utf8");
	for (const line of ['{"type":"message"', '{"type":"session","id":"second"}', '{"type":"tag","id":"x","parentId":"x"}']) {
		writeFileSync(file, prefix + line);
		assert.throws(() => SessionManager.open(file), /line 3/);
		assert.equal(readFileSync(file, "utf8"), prefix + line);
	}
	const result = recoverSessionCopy(file, copy);
	assert.equal(result.count, 1);
	assert.match(result.damage!, /line 3/);
	const restored = SessionManager.open(copy);
	assert.notEqual(restored.getSessionId(), manager.getSessionId());
	assert.equal(restored.getHeader()?.parentSession, file);
	assert.equal(restored.getSessionName(), "original");
	assert.throws(() => recoverSessionCopy(file, copy), /EEXIST/);
});

test("writers reject stale revisions and external writes, including creation races", t => {
	const root = createTempDir("catui-session-revision-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const file = join(root, "a.jsonl");
	const manager = SessionManager.open(file);
	const stale = SessionManager.open(file);
	manager.appendSessionInfo("original");
	assert.throws(() => stale.appendSessionInfo("stale"), /changed/);
	assert.equal(stale.getLeafId(), null);
	const next = SessionManager.open(file);
	next.appendSessionInfo("new");
	next.releaseSessionFile();
	assert.throws(() => manager.appendSessionInfo("stale"), /changed/);
	assert.equal(manager.getSessionName(), "original");
	const loaded = SessionManager.open(file);
	appendFileSync(file, "{");
	assert.throws(() => loaded.appendSessionInfo("ignore"), /changed/);
	assert.equal(readFileSync(file, "utf8").at(-1), "{");
	linkSync(file, join(root, "b.jsonl"));
	assert.throws(() => SessionManager.open(file), /regular file/);
});

test("picker removal respects writer leases and the exact revision seen at confirmation", async t => {
	const root = createTempDir("catui-session-removal-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const manager = SessionManager.create(root, root);
	manager.appendSessionInfo("active");
	const file = manager.getSessionFile()!;
	const edition = diskRevision(file)!;
	let removals = 0;
	const remove = async () => {
		assert.throws(() => SessionManager.open(file), /in use/);
		return ++removals;
	};
	await assert.rejects(SessionWriter.withRemoval(file, edition, remove), /in use/);
	manager.appendSessionInfo("changed");
	manager.releaseSessionFile();
	await assert.rejects(SessionWriter.withRemoval(file, edition, remove), /changed/);
	assert.equal(await SessionWriter.withRemoval(file, diskRevision(file)!, remove), 1);
});

test("a live writer prevents another process resuming, but allows an explicit separate copy", t => {
	const root = createTempDir("catui-session-lock-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const file = join(root, "session.jsonl");
	const manager = SessionManager.open(file);
	manager.appendSessionInfo("active");
	try {
		const child = spawnSync(process.execPath, [
			"--import", "tsx", "--input-type=module", "-e",
			'import { SessionManager } from "./core/session/session-manager.ts"; SessionManager.open(process.argv[1])', file,
		], { encoding: "utf8" });
		assert.equal(child.status, 1);
		assert.match(child.stderr, /Session is in use.*--recover-session/);
		const copy = join(root, "copy.jsonl");
		recoverSessionCopy(file, copy);
		assert.equal(SessionManager.open(copy).getSessionName(), "active");
	} finally { manager.releaseSessionFile(); }
});

test("active identity is preserved on a failed transition, and unterminated valid JSONL appends cleanly", t => {
	const root = createTempDir("catui-session-identity-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const manager = SessionManager.create(root, root);
	const original = manager.getSessionFile()!;
	const leaf = manager.appendSessionInfo("intact");
	manager.releaseSessionFile();
	const bytes = readFileSync(original, "utf8").trimEnd();
	writeFileSync(original, bytes);
	const session = SessionManager.open(original);
	const other = join(root, "other.jsonl");
	writeFileSync(other, bytes);
	session.setSessionGuard(() => { throw new Error("restricted"); });
	for (const run of [() => session.setSessionFile(other), () => session.newSession(), () => session.createBranchedSession(leaf)]) {
		assert.throws(run, /restricted/);
		assert.equal(session.getSessionFile(), original);
		assert.equal(session.getLeafId(), leaf);
		assert.equal(readFileSync(original, "utf8"), bytes);
	}
	session.appendSessionInfo("still here");
	session.releaseSessionFile();
	assert.equal(SessionManager.open(original).getSessionName(), "still here");
});
