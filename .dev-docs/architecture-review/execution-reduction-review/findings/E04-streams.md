# E04. Provider streams

The AI library repeats retry, abort and terminal-event decisions across failed factories, failed iterators, provider errors and eventless completion. Route them through one retry decision while retaining explicit events, suppressed retry partials, overload behavior, timer cleanup, abort results and lazy registration. Preserve the registry's distinct error shape, including absent versus undefined fields.

The OpenAI and Azure Responses adapters repeat SDK execution and portions of request construction. Share matching code in their provider directory. Keep deployment, headers, API keys, cache retention, pricing, compatibility and error metadata explicit. Compare simulated SDK streams, request bodies and event order on both revisions. No live credentials, eager SDK loads or new barrel exports. Keep other providers' protocol-specific logic with the current owners.

Eight adapters allocate the same message, usage and cost structures. Reuse a private factory with independent allocations and explicit API identity. Share matching terminal steps, preserving Bedrock partial JSON cleanup, OpenRouter metadata, Codex transport fallback and the distinct error headers of each adapter. Share OpenAI client construction only between Completions and Responses. Check lazy registration and runtime imports before and after.
