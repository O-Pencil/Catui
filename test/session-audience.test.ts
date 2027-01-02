/**
 * [WHO]: Journal and live audience isolation regressions
 * [FROM]: Session public exports, temporary files, recovery and picker search
 * [TO]: node:test
 * [HERE]: test/session-audience.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Origin, Provenance } from "catui-protocol";
import { createAudienceAccess, SessionManager, buildSessionContext, parseSessionEntries } from "../session.js";
import { exportFromFile } from "../core/export-html/index.js";
import { recoverSessionCopy } from "../core/session/session-file.js";
import { searchSessionText } from "../core/session/session-search.js";

const home: Origin = { agentId: "t/bot", threadId: "main", surface: "private", audience: { kind: "private", audienceId: "t/me" } };
const room: Origin = { ...home, surface: "channel", channelId: "x", audience: { kind: "channel", audienceId: "t/x" } };
const isolated: Origin = { ...room, audience: { kind: "isolated", audienceId: "t/x" } };
const read = (origin: Origin) => createAudienceAccess(origin, () => true);
const labels = (origin: Origin): Provenance => ({ origin, visibility: origin.audience });

test("authenticated parents, live grants, bot boundaries and isolated channels", () => {
  for (const parent of [home, room, isolated]) {
    const side = { ...parent, surface: "side-thread" as const, threadId: "child" };
    assert.ok(read(side).canRead(labels(parent)));
    assert.ok(read(parent).canRead(labels(side)));
    assert.ok(!read({ ...parent, agentId: "other" }).canRead(labels(parent)));
    for (const other of [home, room, isolated]) if (parent !== other) assert.ok(!read(parent).canRead(labels(other)));
  }
  assert.throws(() => read({ ...room, surface: "side-thread", channelId: undefined }));
  assert.ok(!read({ ...isolated, channelId: "y" }).canRead(labels(isolated)));
  const shared = { origin: home, visibility: { kind: "shared", audienceIds: ["t/x"] } } as const;
  let allowed = true;
  const access = createAudienceAccess(room, () => allowed);
  assert.ok(access.canRead(shared));
  assert.ok(!read(isolated).canRead(shared));
  assert.ok(!access.canRead({ ...shared, origin: isolated }));
  assert.ok(!access.canRead({ ...shared, visibility: { kind: "shared", audienceIds: ["*", "t/x"] } }));
  assert.ok(!access.canRead({ origin: home, visibility: room.audience }));
  allowed = false;
  assert.ok(!access.canRead(shared));
});

test("journal replay, branch, compaction, recovery, search and revocation", async t => {
  const dir = mkdtempSync(join(tmpdir(), "journal-access-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  let allowed = true;
  const access = createAudienceAccess(home, () => allowed);
  const sm = SessionManager.create(dir, dir, undefined, access);
  const user = sm.appendMessage({ role: "user", content: "hidden", timestamp: 1 });
  sm.appendLabelChange(user, "label");
  sm.appendCustomEntry("meta", "private");
  sm.appendCustomMessageEntry("queued", "private", false);
  sm.branchWithSummary(user, "branch");
  const last = sm.appendCompaction("summary", user, 12);
  const file = sm.getSessionFile()!;
  sm.releaseSessionFile();
  const rows = parseSessionEntries(readFileSync(file, "utf8"), access);
  for (const row of rows) {
    assert.deepEqual(row.origin, home);
    assert.deepEqual(row.visibility, home.audience);
    if (row.type === "message") assert.ok(!("origin" in row.message));
  }
  const open = (path: string) => SessionManager.open(path, dir, undefined, access);
  assert.deepEqual(open(file).buildSessionContext(), sm.buildSessionContext());
  assert.throws(() => SessionManager.open(file), /audience/);
  await assert.rejects(exportFromFile(file, join(dir, "denied.html")), /audience/);
  assert.throws(() => SessionManager.open(file, dir, undefined, read(room)), /audience/);
  assert.throws(() => buildSessionContext(sm.getEntries()), /audience/);
  const listing = await SessionManager.list(dir, dir, undefined, undefined, access);
  assert.equal(listing.length, 1);
  assert.equal(await sm.countTouchedSince(dir, 0, { sessionDir: dir }), 1);
  const progress: number[] = [];
  assert.deepEqual(await SessionManager.list(dir, dir, (_, total) => progress.push(total)), []);
  assert.deepEqual(progress, []);
  assert.equal(await SessionManager.countTouchedSince(dir, 0, { sessionDir: dir }), 0);
  assert.deepEqual(await searchSessionText(listing, "hidden", new AbortController().signal), { hits: [], skipped: 0, limited: false });
  const copy = join(dir, "copy.jsonl");
  assert.throws(() => recoverSessionCopy(file, copy), /audience/);
  recoverSessionCopy(file, copy, access);
  assert.deepEqual(open(copy).getEntries(), open(file).getEntries());
  const fork = SessionManager.forkFrom(file, dir, dir, undefined, access);
  fork.releaseSessionFile();
  assert.deepEqual(fork.getBranch(), open(file).getBranch());
  const branched = sm.createBranchedSession(last)!;
  sm.releaseSessionFile();
  assert.equal(open(branched).getLabel(user), "label");
  let guards = 0;
  sm.setSessionGuard(() => { guards++; });
  const resume = sm.prepareSessionFile(file);
  assert.equal(guards, 1);
  allowed = false;
  for (const fn of [resume, () => sm.getEntries(), () => sm.getSessionId(), () => sm.getTree(), () => sm.getEntry(user),
    () => sm.buildSessionContext(), () => sm.createBranchedSession(last), () => sm.appendCustomEntry("x"), () => open(file)]) {
    assert.throws(fn, /audience/);
  }
  assert.deepEqual(await SessionManager.list(dir, dir, undefined, undefined, access), []);
});

test("mixed or malformed off-branch entries invalidate the whole file and cannot be salvaged", t => {
  const dir = mkdtempSync(join(tmpdir(), "journal-mixed-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const legacy = SessionManager.create(dir, dir);
  legacy.appendCustomEntry("old", 1);
  legacy.releaseSessionFile();
  assert.equal(SessionManager.open(legacy.getSessionFile()!).getEntries().length, 1);
  const access = read(home);
  const sm = SessionManager.inMemory(dir, undefined, access);
  assert.throws(() => sm.setSessionFile(legacy.getSessionFile()!), /audience/);
  const root = sm.appendCustomEntry("root", 1);
  sm.appendCustomEntry("off-path", 2);
  sm.branchWithSummary(root, "other");
  for (const invalid of [{ visibility: undefined }, { visibility: null }, { visibility: { kind: "future" } },
    { origin: undefined }, labels(room), labels({ ...home, threadId: "other" })]) {
    const rows = [sm.getHeader(), ...sm.getEntries()];
    const path = join(dir, "mixed.jsonl");
    writeFileSync(path, rows.map((row, i) => JSON.stringify(i === 2 ? { ...row, ...invalid } : row)).join("\n"));
    assert.throws(() => sm.prepareSessionFile(path), /audience/);
    assert.throws(() => recoverSessionCopy(path, join(dir, "no.jsonl"), access), /audience/);
  }
});
