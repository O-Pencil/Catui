# Recovering a remote session

An authenticated phone that reconnects to the same running `catui --serve` instance requests current state, transcript and commands again. Open questions reappear in order. The server accepts the first valid response for each request ID. An answer on another device, cancellation or timeout closes that question everywhere. Reconnecting does not restart its timeout. Notifications are transient.

A dropped connection can leave a message in flight. The mobile app checks its receipt without sending it again. If a receipt is missing or failed, check the transcript. **Restore to empty draft** lets you edit the text before sending. **Dismiss** removes the local copy. Pending drafts and unconfirmed inputs live in memory. Closing the page, disconnecting manually or switching sessions clears them.

## Protocol

Authenticated WebSocket clients can read `get_state.data.recovery`. The snapshot contains the current session epoch, revision, open dialog requests and up to 256 receipt IDs with statuses. Receipt snapshots contain no message bodies, images, hashes or answers. Use the usual WebSocket pairing token. The epoch scopes receipts and conveys no permissions.

For `prompt`, `steer` and `follow_up`, send an optional `input` object with `epoch` from the snapshot and a random `inputId` per user action. The outer command ID only correlates the reply. While retained, identical inputs with the same key return the existing status. Conflicting content or a stale epoch is rejected. Pending receipts remain until settlement. The server evicts older settled receipts first.

- `pending` means the server has started the operation. For a prompt this may include the whole streaming turn.
- `accepted` means the session call resolved. A queued instruction can still be waiting for the agent.
- `failed` means the session call rejected. Earlier side effects may already have occurred.

Listen for `remote_input_settled`, `extension_ui_closed` and `remote_session_changed` between snapshots. Changing sessions cancels open questions and rotates the epoch. A process restart discards all receipts and dialogs. Clients should show missing receipts for manual review. Never automatically replay missing entries.

Existing clients may omit `input`. Stdio RPC keeps the original response and event shapes. The mobile app also supports older servers without receipt snapshots, where interrupted sends remain unconfirmed.

## Verification

From the repository root run `node --test --import tsx test/continuity-remote.test.ts`. With `apps/mobile` dependencies installed, run `node --test --import tsx apps/mobile/test/reconnect.test.ts` and `node scripts/build-mobile-web.js --strict`.
