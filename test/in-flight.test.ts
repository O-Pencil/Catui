/**
 * [WHO]: Live observation, serialization and handoff regressions
 * [FROM]: Host example, public audience binding and offline sessions
 * [TO]: node:test
 * [HERE]: test/in-flight.test.ts
 */
import assert from "node:assert/strict";
import test from "node:test";
import { join } from "node:path";
import { openEmbeddedMemory, NanoMemEngine } from "../packages/mem-core/src/index.js";
import type { AgentSessionEvent } from "catui-agent/runtime";
import type { Origin } from "catui-protocol";
import { createAudienceAccess } from "../session.js";
import { mailboxContext, observeDispatch, readInFlight, type LiveInput } from "../docs/in-flight.mjs";
import { fixture } from "./offline-session.js";

const origin: Origin = { agentId: "bot", surface: "private", threadId: "main",
  audience: { kind: "private", audienceId: "me" } };
const labels = { origin, visibility: origin.audience };
const access = createAudienceAccess(origin, () => true);
const room = createAudienceAccess({ ...origin, surface: "channel", channelId: "room",
  audience: { kind: "channel", audienceId: "team" } }, () => true);
const hidden = { origin: room.origin, visibility: room.origin.audience, state: "queued" as const };
const queued = { ...labels, state: "queued" as const };

test("authorize before observing, counting or handing off a verified failure", () => {
  const failed = { ...labels, source: "turn-1", outcome: "failed" as const, remaining: ["retry", "/secret"],
    output: "private failure" };
  assert.equal(mailboxContext(room, () => [queued], failed), undefined);
  assert.equal(mailboxContext(access, () => [hidden]), undefined);
  assert.equal(mailboxContext(access, () => [queued, hidden], failed),
    '{"pending":1,"handoff":{"source":"turn-1","outcome":"failed","remaining":["retry"]}}');
  let grant = true;
  const live = createAudienceAccess(room.origin, () => grant);
  const shared = { ...failed, visibility: { kind: "shared" as const, audienceIds: ["team"] } };
  assert.match(mailboxContext(live, () => [], shared)!, /failed/);
  grant = false;
  assert.equal(mailboxContext(live, () => [], shared), undefined);
  assert.throws(() => mailboxContext(access, () => undefined), /unavailable/);
  const denied = { ...hidden, get session() { throw new Error("private"); },
    current() { throw new Error("private"); } } as unknown as LiveInput;
  assert.deepEqual(readInFlight(access, [denied]), []);
});

test("only owner-confirmed resources survive, retry and compaction retain the observer", async () => {
  let emit!: (e: AgentSessionEvent) => void;
  let stops = 0;
  const held = ["ref1", "D:\\secret"];
  const loss = new AbortController();
  const session = { sessionId: "s", isStreaming: false, pendingMessageCount: 7,
    subscribe(fn: typeof emit) { emit = fn; return () => { stops++; }; } };
  const dispatch = { ...labels, turnId: "t", startedAt: 5, session, current: () => true, mailbox: () => [queued, hidden],
    held: () => held, confirmedTouches: () => ["ref2", "/raw/path"], lost: loss.signal };
  let old!: LiveInput;
  await observeDispatch(dispatch, async input => {
    old = input;
    const read = () => readInFlight(access, [input])[0];
    assert.deepEqual(readInFlight(access, [input], "t"), []);
    assert.equal(read().progress, undefined);
    const tool = { toolCallId: "a", toolName: "secret", args: "secret" };
    const end = { ...tool, type: "tool_execution_end" as const, result: "secret", isError: false };
    emit(end);
    emit({ ...tool, type: "tool_execution_start" });
    assert.deepEqual(read().touched, []);
    assert.equal(read().intent, "tool");
    emit(end);
    const row = read();
    held.length = 0;
    assert.deepEqual(row, { turnId: "t", sessionId: "s", startedAt: 5, touched: ["ref2"], held: ["ref1"],
      pending: 1, progress: "tool completed" });
    assert.ok(Object.isFrozen(row) && Object.isFrozen(row.held));
    emit({ type: "agent_end", messages: [] });
    emit({ type: "auto_retry_start", attempt: 1, maxAttempts: 1, delayMs: 1, errorMessage: "secret" });
    assert.equal(read().progress, "retrying");
    emit({ type: "auto_compaction_start", reason: "overflow" });
    assert.equal(read().progress, "compacting");
    session.sessionId = "replacement";
    assert.equal(read(), undefined);
    loss.abort();
    assert.equal(stops, 1);
    emit(end);
  });
  const stale = emit;
  session.sessionId = "s";
  await assert.rejects(observeDispatch({ ...dispatch, lost: new AbortController().signal }, async fresh => {
    stale({ type: "tool_execution_start", toolName: "secret", toolCallId: "a", args: {} });
    const rows = readInFlight(access, [old, fresh]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].intent, undefined);
    throw new Error("dispatch failed");
  }), /dispatch failed/);
  assert.equal(stops, 2);
});

for (const behavior of ["steer", "followUp", undefined] as const) {
  test("deferred arrival during streaming with " + (behavior ?? "no continuation"), async t => {
    const measurements = [];
    for (const observe of [false, true]) {
      const mail: (typeof hidden | typeof queued | (typeof labels & { state: "delivered" }))[] = [hidden];
      const mailbox = () => mail;
      const { session, calls, manager } = await fixture(t, observe ? [() => mailboxContext(access, mailbox)] : [],
        false, "standard", "one", false, access);
      let release!: () => void;
      let entered!: () => void;
      const wait = new Promise<void>(resolve => { release = resolve; });
      const ready = new Promise<void>(resolve => { entered = resolve; });
      const stream = session.agent.streamFn;
      let requests = 0;
      session.agent.streamFn = async (...args) => {
        if (++requests === 1) { entered(); await wait; }
        return stream(...args);
      };
      const start = performance.now();
      let current: LiveInput | undefined;
      const run = (live?: LiveInput) => { current = live; return session.prompt("start"); };
      const prompt = observe ? observeDispatch({ ...labels, turnId: "dispatch", startedAt: start, session,
        mailbox, held: () => [], current: () => true, confirmedTouches: () => [],
        lost: new AbortController().signal }, run) : run();
      await ready;
      try {
        await assert.rejects(session.prompt("rejected"), /streamingBehavior/);
        if (behavior) {
          await session.prompt("accepted", { streamingBehavior: behavior });
          mail.push({ ...labels, state: "delivered" });
          assert.equal(session.pendingMessageCount, 1);
        }
        mail.push(queued);
        if (current) assert.equal(readInFlight(access, [current])[0].pending, 1);
        assert.equal(requests, 1);
      } finally { release(); }
      await prompt;
      if (current) assert.deepEqual(readInFlight(access, [current]), []);
      assert.equal(requests, behavior ? 2 : 1);
      assert.doesNotMatch(JSON.stringify(calls[0].messages), /pending|rejected/);
      const journal = manager.getEntries();
      assert.doesNotMatch(JSON.stringify(journal), /pending|rejected|untrusted-context/);
      const tail = calls[1]?.messages.at(-1);
      if (observe && behavior) assert.match(JSON.stringify(tail), /pending.*1/);
      measurements.push([requests, journal.map(row => row.type)]);
      t.diagnostic(JSON.stringify({ observe, requests, rows: journal.length,
        tailBytes: observe && behavior ? Buffer.byteLength(JSON.stringify(tail)) : 0, ms: performance.now() - start }));
    }
    assert.deepEqual(measurements[0], measurements[1]);
  });
}

test("two independent session handles stay distinct", async t => {
  const a = await fixture(t);
  const b = await fixture(t);
  const live = [a, b].map(({ session }, i) => ({ ...labels, session, sessionId: session.sessionId, turnId: "t" + i,
    startedAt: i, current: () => true, mailbox: () => i ? [queued] : [], held: [], touched: [] }));
  assert.deepEqual(readInFlight(access, live, "t0").map(x => [x.sessionId, x.pending]), [[b.session.sessionId, 1]]);
  assert.equal(a.calls.length + b.calls.length, 0);
});

test("extension-free embedded memory reaches only the R1 tail", async t => {
  let render: (() => Promise<string | undefined>) | undefined;
  const { dir, session, calls, manager } = await fixture(t, [() => render?.()], false, "standard", "one", false, access);
  const options = { access, memoryDir: join(dir, "memory"), project: "sample" };
  await new NanoMemEngine({ ...options, defaultScope: { project: options.project } }).remember({
    type: "preference", name: "Package manager", summary: "Use pnpm", detail: "Prefer pnpm",
  }, options.project);
  const turn = await openEmbeddedMemory(options).begin("package");
  render = turn.context;
  await session.prompt("package");
  turn.discard();
  await session.prompt("again");
  assert.equal(session.extensionRunner, undefined);
  assert.equal(calls.length, 2);
  assert.match(JSON.stringify(calls[0].messages.at(-1)), /pnpm/);
  assert.doesNotMatch(JSON.stringify([calls[0].systemPrompt, calls[1], manager.getEntries()]), /pnpm/);
});
