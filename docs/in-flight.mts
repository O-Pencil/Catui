/**
 * [WHO]: Host example for observing a dispatch and rendering authorized mailbox updates
 * [FROM]: Public runtime types, authenticated provenance and host-owned live views
 * [TO]: SDK integrators and the offline in-flight tests
 * [HERE]: docs/in-flight.mts, outside the SDK
 */
import type { AgentSession } from "catui-agent/runtime";
import type { AudienceAccess, Provenance } from "catui-protocol";

export type ActiveTurn = Readonly<{
  sessionId: string;
  turnId: string;
  startedAt: number;
  intent?: string;
  progress?: string;
  touched: readonly string[];
  held: readonly string[];
}>;

type Mail = Provenance & { readonly state: "queued" | "delivered" };
type Result = Provenance & {
  readonly source: string;
  readonly outcome: "verified" | "failed";
  readonly remaining: readonly string[];
};
type Mailbox = () => Iterable<Mail> | undefined;

export type LiveInput = Provenance & ActiveTurn & {
  readonly session: Pick<AgentSession, "sessionId" | "isStreaming" | "pendingMessageCount">;
  current(): boolean;
  mailbox: Mailbox;
};

// Host-approved opaque references only. Descriptions come from a closed vocabulary.
const opaque = (s: string) => typeof s === "string" && /^[a-zA-Z0-9_-]+$/.test(s);
const refs = (items: readonly string[]) => Object.freeze(items.filter(opaque));
const visible = (access: AudienceAccess, { origin, visibility }: Provenance) =>
  access.canRead({ origin, visibility });

function countQueued(access: AudienceAccess, mailbox: Mailbox) {
  const requests = mailbox();
  if (!requests) throw new Error("Mailbox unavailable");
  let count = 0;
  for (const request of requests) {
    if (visible(access, request) && request.state === "queued") count++;
  }
  return count;
}

export function readInFlight(access: AudienceAccess, live: Iterable<LiveInput>, selfTurnId?: string):
  readonly (ActiveTurn & { readonly pending: number })[] {
  const rows = [];
  for (const input of live) {
    if (!visible(access, input) || input.turnId === selfTurnId || !input.current()) continue;
    const { sessionId, turnId, startedAt, session } = input;
    if (sessionId !== session.sessionId || !opaque(sessionId) || !opaque(turnId) || !Number.isFinite(startedAt)) continue;
    const progress = input.progress ?? (session.isStreaming ? "streaming" : undefined);
    rows.push(Object.freeze({
      sessionId, turnId, startedAt,
      ...(input.intent === "tool" && { intent: "tool" }),
      ...(progress && ["streaming", "retrying", "compacting", "tool completed", "tool failed"].includes(progress)
        && { progress }),
      touched: refs(input.touched), held: refs(input.held),
      pending: countQueued(access, input.mailbox),
    }));
  }
  return Object.freeze(rows);
}

// Call inside a TurnTailSource for the current dispatch. No SDK queue depth is added.
export function mailboxContext(access: AudienceAccess, mailbox: Mailbox, previous?: Result) {
  const pending = countQueued(access, mailbox);
  const handoff = previous && visible(access, previous) && opaque(previous.source)
    && (previous.outcome === "verified" || previous.outcome === "failed")
    ? { source: previous.source, outcome: previous.outcome, remaining: refs(previous.remaining) }
    : undefined;
  return pending || handoff ? JSON.stringify({ pending, handoff }) : undefined;
}

type Dispatch = Provenance & Pick<ActiveTurn, "turnId" | "startedAt"> & {
  session: LiveInput["session"] & Pick<AgentSession, "subscribe">;
  mailbox: Mailbox;
  current(): boolean;
  held(): readonly string[];
  confirmedTouches(callId: string): readonly string[];
  lost: AbortSignal;
};

/** Run around the host's existing prompt promise. Signal loss on abort, disposal or worker replacement. */
export async function observeDispatch<T>(owner: Dispatch, run: (input: LiveInput) => Promise<T>): Promise<T> {
  const { session, lost } = owner;
  const sessionId = session.sessionId;
  const calls = new Set<string>();
  const touched = new Set<string>();
  let progress: string | undefined;
  let closed = false;
  const current = () => !closed && !lost.aborted && owner.current() && session.sessionId === sessionId;
  if (!current()) throw new Error("Dispatch unavailable");
  const unsubscribe = session.subscribe(event => {
    if (!current()) return;
    switch (event.type) {
      case "auto_retry_start": progress = "retrying"; break;
      case "auto_compaction_start": progress = "compacting"; break;
      case "auto_retry_end":
      case "auto_compaction_end":
      case "stream_request_start": progress = undefined; break;
      case "tool_execution_start":
        calls.add(event.toolCallId);
        progress = undefined;
        break;
      case "tool_execution_end":
        if (!calls.delete(event.toolCallId)) return;
        for (const ref of owner.confirmedTouches(event.toolCallId)) if (opaque(ref)) touched.add(ref);
        progress = event.isError ? "tool failed" : "tool completed";
        break;
    }
  });
  function close() {
    if (closed) return;
    closed = true;
    lost.removeEventListener("abort", close);
    unsubscribe();
    calls.clear();
    touched.clear();
    progress = undefined;
  }
  lost.addEventListener("abort", close, { once: true });
  try {
    return await run({
      origin: owner.origin, visibility: owner.visibility, session, sessionId,
      startedAt: owner.startedAt, turnId: owner.turnId, current, mailbox: owner.mailbox,
      get held() { return owner.held(); },
      get touched() { return [...touched]; },
      get intent() { return calls.size ? "tool" : undefined; },
      get progress() { return progress; },
    });
  } finally {
    close();
  }
}
