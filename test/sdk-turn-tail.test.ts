/**
 * [WHO]: Offline SDK request composition, ordering, isolation and replay checks
 * [FROM]: SDK, temporary journal, inline extension and scripted AI streams
 * [TO]: node:test
 * [HERE]: test/sdk-turn-tail.test.ts
 */
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Context } from "@catui/ai/types";
import { createAudienceAccess, SessionManager } from "../session.js";
import { fixture } from "./offline-session.js";

const image = { type: "image" as const, data: "AA==", mimeType: "image/png" };
for (const framework of ["standard", "weak-model-compatible"] as const) {
  for (const inline of [false, true]) test(`${framework} inline=${inline} preserves every preceding byte`, async t => {
    const bot = inline ? "one" : "two";
    let n = 0;
    const control = await fixture(t, undefined, inline, framework, bot);
    const active = await fixture(t, [() => " ", async () => "first-" + ++n, () => undefined, () => "second"], inline, framework, bot);
    const ends: unknown[] = [];
    active.session.subscribe(e => { if (e.type === "message_end") ends.push(e.message); });
    assert.equal(!!active.session.extensionRunner, inline);
    const elapsed: number[] = [];
    for (const { session } of [control, active]) {
      const start = performance.now();
      await session.prompt("request", { images: [image] });
      await session.prompt("more");
      elapsed.push(performance.now() - start);
    }
    t.diagnostic(`${framework} inline=${inline} calls=${n} elapsed ms control/tail=${elapsed.map(ms => ms.toFixed(1)).join("/")}`);
    assert.equal(n, inline ? 3 : 2);
    assert.equal(control.calls.length, n);
    assert.equal(active.calls.length, n);
    for (const [i, call] of active.calls.entries()) {
      const tail = call.messages.pop()!;
      assert.equal(tail.role, "user");
      assert.match(JSON.stringify(tail), new RegExp("first-" + (i + 1) + ".*second"));
      assert.match(call.systemPrompt!, new RegExp("Persona " + bot));
      assert.match(call.systemPrompt!, /project instructions/);
      assert.match(JSON.stringify(call.messages), /image\/png/);
      if (inline) assert.match(JSON.stringify(call.messages.at(-1)), /inline/);
      // Normalize independent temporary roots and wall-clock timestamps only.
      const wire = (ctx: Context, dir: string) => JSON.stringify(ctx, (key, v) =>
        key === "timestamp" ? 1 : typeof v === "string" ? v.replaceAll(dir, "ROOT") : v);
      assert.equal(wire(call, active.dir), wire(control.calls[i], control.dir));
      if (!inline && !i) t.diagnostic("tail bytes " + Buffer.byteLength(JSON.stringify(tail)));
    }
    if (inline) assert.deepEqual(active.calls[1].messages.slice(-3).map(m => m.role), ["assistant", "toolResult", "user"]);
    const path = active.manager.getSessionFile()!;
    active.manager.releaseSessionFile();
    const reopened = SessionManager.open(path);
    assert.doesNotMatch(JSON.stringify([ends, active.session.messages, reopened.buildSessionContext(), readFileSync(path, "utf8")]), /first-|untrusted-context/);
  });
}

test("empty sources disappear, retry renders afresh and switching changes the binding", async t => {
  const ids: string[] = [];
  const { session, calls } = await fixture(t, [({ sessionId }) => {
    ids.push(sessionId);
    return ids.length === 1 ? "once" : undefined;
  }], false, "standard", "one", true);
  await session.prompt("retry");
  assert.equal(calls.length, 2);
  assert.match(JSON.stringify(calls[0]), /once/);
  assert.doesNotMatch(JSON.stringify(calls[1].messages), /once|untrusted-context/);
  await session.newSession();
  await session.prompt("new");
  assert.equal(ids[0], ids[1]);
  assert.notEqual(ids[0], ids[2]);
  assert.equal(ids[2], session.sessionId);
});

test("queued inputs, tool pairs and replies carry journal labels only, revocation prevents sends", async t => {
  let allowed = true;
  const access = createAudienceAccess({ agentId: "bot", threadId: "main", surface: "private",
    audience: { kind: "private", audienceId: "owner" } }, () => allowed);
  const { manager, session, calls } = await fixture(t, undefined, true, "standard", "one", false, access);
  await session.followUp("queued");
  await session.prompt("run");
  const rows = manager.getEntries();
  assert.ok(rows.every(row => row.origin && row.visibility));
  assert.match(JSON.stringify(rows), /queued/);
  assert.match(JSON.stringify(rows), /toolResult/);
  assert.doesNotMatch(JSON.stringify(calls), /audienceId/);
  allowed = false;
  await assert.rejects(session.prompt("revoked"), /audience/);
  assert.throws(() => session.messages, /audience/);
  allowed = true;
  const revoked = await fixture(t, [async () => { allowed = false; return "secret"; }], false, "standard", "two", false, access);
  await revoked.session.prompt("run").catch(error => assert.match(String(error), /audience/));
  assert.equal(revoked.calls.length, 0);
});

test("channel tool contexts withhold raw history", async t => {
  const access = createAudienceAccess({ agentId: "bot", threadId: "room", surface: "channel", channelId: "team",
    audience: { kind: "channel", audienceId: "tenant/team" } }, () => true);
  const { session } = await fixture(t, undefined, true, "standard", "one", false, access);
  const ctx = session.extensionRunner!.createContext(true);
  assert.throws(() => ctx.sessionManager, /Channel tools/);
});

test("interleaved sessions never share a render", async t => {
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  const a = await fixture(t, [async req => { await wait; return req.sessionId; }]);
  const b = await fixture(t, [req => req.sessionId]);
  const pending = a.session.prompt("a");
  await b.session.prompt("b");
  release();
  await pending;
  for (const item of [a, b]) assert.match(JSON.stringify(item.calls[0].messages.at(-1)), new RegExp(item.session.sessionId));
});

for (const action of ["abort", "switch", "error", "dispose"]) test(action + " during a source prevents sends", async t => {
  const { session, calls } = await fixture(t, [async () => {
    if (action === "abort") session.agent.abort();
    if (action === "dispose") session.dispose();
    if (action === "switch") session.sessionManager.newSession();
    if (action === "error") throw new Error("source failed");
    return "stale";
  }]);
  await session.prompt("request").catch(error => assert.match(String(error), /abort|changed|source failed/i));
  assert.equal(calls.length, 0);
});
