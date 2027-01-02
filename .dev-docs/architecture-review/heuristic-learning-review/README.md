# Heuristic learning phase 2

Design accepted before implementation, 2027-01-02. See [ownership](findings/HL01-ownership.md), [delivery](findings/HL02-delivery.md) and [closure](closure.md).

The default loop extension may suppress one durable recurring delivery after local approval. Workflow §2b step 5 places the command, feed contract, storage and isolated evaluator in loop. Experiment scripts consume that evaluator. No new host port, protocol, mode, model call, prompt text or task field is required. GB-2 impact includes two local commands and two QuickJS runtime dependencies plus their WASM asset. Old frozen runs must be regenerated.

Acceptance requires the repository gates, a packaged child with matching digest, offline correction and replay, real scheduler checks with zero provider attempts, failure and cancellation tests, and comparable cold and warm timings. Stop on incorrect suppression, duplicate delivery or failed isolation. Adoption economics and a production feed collector remain outside this pilot.
