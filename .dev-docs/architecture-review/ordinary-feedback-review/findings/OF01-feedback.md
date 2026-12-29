# OF01 Keep feedback specific to observable mistakes

A test prompt after a document write has little value. Inspect bounded
whole writes to plain data and Markdown locally. Track warnings by tool
call and target, discard stale feedback on a later edit, and never echo
untrusted values or parser messages. Partial edits cannot prove document
validity. Leave ordinary prose alone. A direct unambiguous request for
bare JSON can receive a syntax warning after the last assistant response.
Ignore quoted examples, mixed requests, interruptions and inconclusive
results. Never change history or certify semantic correctness.

For code, remind the model to cover a boundary after edits. Preserve
receipt invalidation even when a later edit touches documentation. Flag
an earlier unresolved check when an unrelated passing test could obscure
it. Cap transient hints within one request. A matching successful rerun
clears a failure through the existing recorder. No automatic command,
new provider request, response replacement or persistent reminder.

Ordinary status is advisory. Additional feedback must respect /verify off,
explicit policies, direct-input ownership and session resets.
