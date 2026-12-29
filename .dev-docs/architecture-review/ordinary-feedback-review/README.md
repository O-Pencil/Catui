# Ordinary request feedback

Decision before implementation. Reduce irrelevant verification advice and
help the assistant correct observable mistakes in an existing turn. The
[Polyglot comparison](../grub-polyglot-review/experiment.md) found better
filtering and mixed generation results. Preserve the unmodified first
request. Avoid default calls to another model or project commands.

The Grub extension already owns /verify and direct request attribution.
Keep the new rules local to its verification directory. Use effective tool
inputs, successful completion events and the existing transient context
hook. Share only an unresolved-check fact from the private receipt recorder.
Avoid changes to the host, published types, dependencies, other extensions,
Grub task contracts and CLI output-schema validation.

Accept with real SDK and isolated event tests for ordinary documents,
strict JSON, coding, stale receipts, cancellation and opt-out. Compare the
same scripted event traces with the old behavior and run all local gates.
See [feedback boundaries](findings/OF01-feedback.md) and [closure](closure.md).
