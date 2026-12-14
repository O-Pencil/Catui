# E02 Package resolution

Workspace links mask missing declarations in the SDK archive. Keep declarations alongside embedded JavaScript and omit maps. Resolve the SDK's protocol references locally while the public 0.1.1 archive lacks its entry points. Keep the public dependency and the protocol contracts in their existing workspace.

The composite protocol build can reuse stale build info after deleting dist. Rebuild it when packing and test from an external project with library checks enabled. The additional archive size buys a complete type graph.
