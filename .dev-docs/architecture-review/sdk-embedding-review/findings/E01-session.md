# E01 Session inputs

The SDK currently appends to transient agent state after construction. The next prompt replaces it. Keep host text on the session and append it once to each freshly rendered base before extension hooks. Hosts resupply options when opening a saved session. Shared loaders and history stay free of session-specific configuration.

Gate creation and registration of the three delegation tools with an optional `enableSubAgentTools` flag, default true. This keeps CLI behavior and independently supplied custom tools. Each request gains only the requested text and opting out saves three tool schemas. The changes require no extra model calls.
