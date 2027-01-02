/**
 * [WHO]: Paired synthetic disclosure, ranking, derivation and mutation regressions
 * [FROM]: Temporary NanoMem tables, SDK reader and offline embeddings
 * [TO]: catui-mem test suite
 * [HERE]: packages/mem-core/test/audience.test.ts
 */
import assert from "node:assert/strict";
import test, { type TestContext } from "node:test";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Origin } from "catui-protocol";
import { createAudienceAccess } from "../../../session.js";
import { NanoMemEngine, canRecall, getV2Paths, loadV2Snapshot, saveV2Semantic, type MemoryScope, type Episode } from "../src/index.js";
import { EventRecall } from "../src/event-recall.js";

const home: Origin = { agentId: "tenant/bot", threadId: "t", surface: "private", audience: { kind: "private", audienceId: "me" } };
const channel: Origin = { ...home, surface: "channel", channelId: "c", audience: { kind: "channel", audienceId: "team" } };
const other: Origin = { ...channel, channelId: "d", audience: { kind: "channel", audienceId: "others" } };
const second: Origin = { ...home, agentId: "tenant/second" };
const isolated: Origin = { ...channel, audience: { kind: "isolated", audienceId: "team" } };
const project = "sample";
const fact = (value: string) => ({ type: "preference" as const, name: "Package manager", summary: "Use " + value, detail: "Install with " + value });
const episode = (summary: string): Episode => ({
  sessionId: "same-session", date: "2027-01-01", project, userGoal: summary, summary, toolsUsed: {},
  errors: ["error " + summary], filesModified: [summary + ".ts"], keyObservations: ["insight " + summary],
  tags: ["compile"], importance: 9, consolidated: false,
});

async function fixture(t: TestContext) {
  const dir = await mkdtemp(join(tmpdir(), "mem-audience-"));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const engine = (origin: Origin, live = () => true, scope: MemoryScope = {}, archive = false) =>
    new NanoMemEngine({ memoryDir: archive ? join(dir, "_archive") : dir, consolidationThreshold: 1,
      defaultScope: { project, ...scope }, access: createAudienceAccess(origin, live) });
  const read = async (path: string) => JSON.parse(await readFile(join(dir, path), "utf8"));
  const write = (path: string, data: unknown) => writeFile(join(dir, path), JSON.stringify(data));
  return { dir, engine, read, write };
}

test("legacy rows remain local, malformed, unlabeled and mismatched owners fail closed", async t => {
  const { dir, engine, read, write } = await fixture(t);
  const local = new NanoMemEngine({ memoryDir: dir, defaultScope: { agentId: home.agentId } });
  const old = await local.remember(fact("old"), project);
  assert.ok(await local.getEntryById(old!.id));
  const a = engine(home);
  assert.equal(await a.getEntryById(old!.id), null);
  assert.deepEqual(await a.searchEntries("package"), []);
  const ok = await a.remember(fact("visible"), project);
  assert.ok(canRecall(ok?.scope, a.cfg.access!));
  assert.ok(!("access" in JSON.parse(JSON.stringify(a.cfg))));
  await assert.rejects(loadV2Snapshot(getV2Paths(dir)), /audience-bound/);
  await assert.rejects(saveV2Semantic(getV2Paths(dir), []), /audience-bound/);
  assert.equal(await local.getEntryById(ok!.id), null);
  await assert.rejects(local.runStartupMaintenance(), /Audience access required/);
  assert.ok(!(await readdir(dir)).includes("_backups"));
  const [base] = (await read("v2/semantic.json")).filter((r: any) => r.scope.origin);
  const bad = [{ origin: undefined }, { visibility: undefined }, { visibility: null }, { visibility: { kind: "future" } },
    { agentId: "other" }, { workspaceId: "wrong" }, { branch: "wrong" }, { userId: "wrong" }, { project: "other" },
    { visibility: { kind: "shared", audienceIds: ["*"] } }];
  await write("v2/semantic.json", [base, ...bad.map((patch, i) => ({ ...base, id: "denied" + i, scope: { ...base.scope, ...patch } }))]);
  assert.deepEqual((await a.exportAllV2()).semantic.map(r => r.id), [base.id]);
  assert.throws(() => new NanoMemEngine({ memoryDir: dir, defaultScope: ok!.scope }), /access/);
  assert.throws(() => engine(home, undefined, { agentId: "other" }), /binding/);
  await assert.rejects(a.remember(fact("wrong"), "other"), /denied/);
  assert.doesNotMatch(JSON.stringify(await read("preferences.json")), /canRead|stillAuthorized/);
});

test("protected writes keep each project's existing storage allowance independent", async t => {
  const { dir, read } = await fixture(t);
  const a = new NanoMemEngine({ memoryDir: dir, access: createAudienceAccess(home, () => true),
    maxEntries: { knowledge: 1, lessons: 1, events: 1, preferences: 1, work: 1, facets: 1 } });
  const first = await a.remember(fact("pnpm"), project);
  const second = await a.remember(fact("pnpm"), "other");
  assert.ok(first && second);
  assert.deepEqual((await read("preferences.json")).map((row: any) => row.project).sort(), ["other", project]);
  assert.equal((await a.getEntryById(first.id))?.project, project);
  assert.equal((await a.getEntryById(second.id))?.project, "other");
});

test("hidden high scores, links, triggers and metadata cannot alter output, explanation or embedding input", async t => {
  const { dir, engine, read, write } = await fixture(t);
  const a = engine(home);
  const own = await a.remember(fact("pnpm"), project);
  const [visible] = (await a.exportAllV2()).semantic;
  const inputs: string[][] = [];
  a.setEmbeddingFn(async texts => { inputs.push(texts); return texts.map(() => [1]); });
  const projectView = async () => {
    const reasons: string[] = [];
    const eventRecall = new EventRecall(dir, "package", 6000);
    const text = await a.getMemoryInjection(project, ["package"], undefined,
      { eventRecall, onSelection: lines => reasons.push(...lines) });
    await eventRecall.queue("call", ["error:EACCES"]);
    const hints = eventRecall.context([{ role: "toolResult", toolCallId: "call", content: [] }], () => {}, reasons);
    return { text, reasons, hints, search: await a.searchEntries("package"), full: await a.searchAllEntries("package"),
      semantic: await a.searchV2Memories("package", 1), stats: await a.getStats(), v2: await a.getV2Stats(),
      inspect: await a.inspectV2Memory(), snapshot: await a.exportAllV2() };
  };
  const before = await projectView();
  assert.match(before.text, /pnpm/);
  assert.ok(before.reasons.length && before.semantic.length);
  const b = engine(channel);
  const hidden = await b.remember({ ...fact("SECRET"), type: "lesson" }, project, { errors: ["EACCES"], files: [], symbols: [] });
  const rows = await read("v2/semantic.json");
  const denied = rows.find((r: any) => r.scope.origin.surface === "channel");
  denied.importance = denied.salience = 10;
  await write("v2/semantic.json", [denied, { ...visible, conflictWithIds: [denied.id] }]);
  await write("v2/links.json", [
    { id: "SECRET", scope: visible.scope, fromId: visible.id, toId: denied.id },
    { id: "unlabeled", fromId: visible.id, toId: visible.id },
    { id: "wrong-owner", scope: denied.scope, fromId: visible.id, toId: visible.id },
  ]);
  await write("meta.json", { version: 1, totalSessions: 777 });
  const prefs = await read("preferences.json");
  prefs[0].relatedIds = [hidden!.id];
  await write("preferences.json", prefs);
  assert.deepEqual(await projectView(), before);
  assert.doesNotMatch(JSON.stringify(inputs), /SECRET/);
  assert.equal(await a.getEntryById(hidden!.id), null);
  assert.ok(await a.getEntryById(own!.id));
  assert.equal(await a.reinforceEntryById(hidden!.id), false);
  assert.equal(await a.editEntryById(hidden!.id, { name: "leak" }), null);
  assert.equal(await a.resolveConflictByIds(own!.id, hidden!.id, "merge"), null);
  assert.equal(await a.forgetEntry(hidden!.id), false);
  assert.deepEqual(await a.searchEntries("package", b.cfg.defaultScope), []);
  // A hidden V2 candidate cannot suppress an eligible legacy fallback.
  await write("v2/semantic.json", [denied]);
  assert.deepEqual((await a.searchEntries("package")).map(r => r.id), [own!.id]);
});

test("host-shared facts are read only, live grants cover events and isolated learning stays off", async t => {
  const { engine, read, write, dir } = await fixture(t);
  const a = engine(home);
  const factRow = await a.remember({ ...fact("pnpm"), type: "lesson" }, project,
    { errors: ["EACCES"], files: [], symbols: [] });
  for (const path of ["lessons.json", "v2/semantic.json"]) {
    const rows = await read(path);
    rows[0].scope.visibility = { kind: "shared", audienceIds: ["team"] };
    await write(path, rows);
  }
  let authorized = true;
  const reader = engine(channel, () => authorized);
  const id = factRow!.id;
  assert.equal((await reader.getEntryById(id))?.scope?.origin?.threadId, home.threadId);
  for (const denied of [other, second, isolated]) assert.equal(await engine(denied).getEntryById(id), null);
  assert.equal(await reader.forgetEntry(id), false);
  assert.equal(await reader.reinforceEntryById(id), false);
  assert.equal(await reader.editEntryById(id, { name: "new" }), null);
  const events = new EventRecall(dir, "compile", 6000);
  await reader.getMemoryInjection(project, ["compile"], undefined, { readOnly: true, eventRecall: events });
  const [shared] = (await reader.getV2Snapshot()).semantic;
  assert.match((await events.lookup(shared.id))!.text, /pnpm/);
  authorized = false;
  assert.equal(await reader.getEntryById(id), null);
  await assert.rejects(events.lookup(shared.id), /revoked/);
  assert.throws(() => events.context([], () => {}, []), /revoked/);
  await assert.rejects(reader.remember(fact("npm"), project), /denied/);
  await assert.rejects(engine(isolated).remember(fact("npm"), project), /denied/);
  for (const run of [a.runStartupMaintenance(), a.archiveStaleMemories(), a.deduplicateAll(), a.rebuildV2Links()]) {
    await assert.rejects(run, /maintenance/);
  }
});

test("correction, exact mirror deletion and archive revival preserve identical foreign copies", async t => {
  const { engine, read, write } = await fixture(t);
  const a = engine(home);
  const b = engine(second);
  const c = engine(channel);
  const original = await a.remember(fact("npm"), project);
  const foreign = await b.remember(fact("npm"), project);
  await c.remember(fact("npm"), project);
  const [mirror] = (await a.exportAllV2()).semantic;
  const unlabeled = { id: "local", fromId: mirror.id, toId: mirror.id };
  const foreignLink = { ...unlabeled, id: "foreign", scope: b.cfg.defaultScope };
  await write("v2/links.json", [unlabeled, foreignLink, { ...unlabeled, id: "owned", scope: mirror.scope }]);
  assert.ok(await a.forgetEntry(original!.id));
  assert.deepEqual(await read("v2/links.json"), [unlabeled, foreignLink]);
  assert.equal((await a.exportAllV2()).semantic.length, 0);
  assert.equal((await b.exportAllV2()).semantic.length, 1);
  assert.ok(await b.getEntryById(foreign!.id));
  await a.remember(fact("npm"), project);
  await a.remember(fact("pnpm"), project);
  assert.deepEqual((await a.searchEntries("package")).map(row => row.summary), ["Use pnpm"]);
  assert.deepEqual((await c.searchEntries("package")).map(row => row.summary), ["Use npm"]);
  const archive = engine(other, undefined, {}, true);
  const archived = await archive.remember(fact("SECRET"), project);
  assert.equal((await a.restoreArchivedEntry(archived!.id)).ok, false);
  assert.deepEqual(await a.autoReviveRelevantArchive("SECRET", undefined, { legacyThreshold: 0, v2Threshold: 0 }), []);
  assert.equal((await engine(other).restoreArchivedEntry(archived!.id)).ok, true);
  assert.ok(await engine(other).getEntryById(archived!.id));
});

test("extraction ignores model labels and partitions work, corrections and retractions", async t => {
  const { engine } = await fixture(t);
  const a = engine(home), b = engine(channel);
  await b.remember(fact("npm"), project);
  await a.remember(fact("npm"), project);
  a.setLlmFn(async () => JSON.stringify([{ type: "retract", name: "Package manager", summary: "npm" },
    { ...fact("pnpm"), scope: b.cfg.defaultScope }]));
  await a.extractAndStore("User: Switch from npm to pnpm.", project);
  assert.deepEqual((await a.searchEntries("package")).map(row => row.summary), ["Use pnpm"]);
  assert.deepEqual((await b.searchEntries("package")).map(row => row.summary), ["Use npm"]);
  for (const item of [a, b]) {
    item.setLlmFn(async () => JSON.stringify({ goal: "format", summary: "format sources", scope: b.cfg.defaultScope }));
    await item.extractAndStoreWork("format", project);
    const work = await item.getAllWork();
    assert.equal(work.length, 1);
    assert.deepEqual(work[0].scope, item.cfg.defaultScope);
  }
  assert.notEqual((await a.getAllWork())[0].id, (await b.getAllWork())[0].id);
});

test("revoking a grant inside an embedding call stops the result and leaves no persistent index", async t => {
  const { engine, read } = await fixture(t);
  let live = true;
  const a = engine(home, () => live);
  await a.remember(fact("pnpm"), project);
  a.setEmbeddingFn(async texts => { live = false; return texts.map(() => [1]); });
  await assert.rejects(a.searchV2Memories("package"), /revoked/);
  await assert.rejects(read("v2/embeddings.json"), { code: "ENOENT" });
});

test("episode mirrors, source references, procedures, links and consolidation stay in one partition", async t => {
  const { engine } = await fixture(t);
  const a = engine(home), b = engine(channel);
  await b.saveEpisode(episode("SECRET"));
  const before = await b.getV2Snapshot();
  await a.saveEpisode(episode("visible"));
  await assert.rejects(a.saveEpisode({ ...episode("forged"), scope: b.cfg.defaultScope }), /owner/);
  const result = await a.consolidateDetailed();
  assert.equal(result.stats.episodesConsidered, 1);
  const snapshot = await a.getV2Snapshot();
  assert.ok(snapshot.links.length && snapshot.procedural.length && result.entries.length);
  assert.notEqual(snapshot.episodes[0].id, before.episodes[0].id);
  for (const row of [...snapshot.semantic, ...result.entries, ...snapshot.procedural, ...snapshot.facets]) {
    assert.deepEqual(row.scope?.origin, home);
    assert.deepEqual(row.scope?.visibility, home.audience);
    assert.deepEqual(row.sourceEpisodeIds, [snapshot.episodes[0].id]);
  }
  assert.doesNotMatch(JSON.stringify([snapshot, result, await a.exportAll()]), /SECRET/);
  assert.deepEqual(await b.getV2Snapshot(), before);
  assert.equal((await b.getAllEpisodes())[0].consolidated, false);
});
