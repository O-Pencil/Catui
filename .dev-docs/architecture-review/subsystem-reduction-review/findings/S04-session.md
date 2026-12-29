# S04. Session journal and facade

SessionManager repeats the identity, parent, timestamp and persistence protocol across different entries. Centralize creation and commit while preserving serialized key order, journal validation, writer leases, migration, branching, labels, rollback and returned IDs. Retain discriminated payload typing and public signatures. Compare original and new journals, reconstruction, branch projections and injected failures.

AgentSession remains the SDK facade. Simplify repeated steering and follow-up paths and forwarding only when property descriptors, call timing, late binding and error delivery are retained. Keep session state and controller dependencies explicit. Do not directly expose SettingsManager internals or give a controller the entire facade. Recheck public declarations, queue effects, traces and model requests.

The manager owns file mutation. Two internal siblings may own read-only history projections and bounded listing respectively. Share one branch walk, retain explicit null versus missing leaves and the latest compaction cutoff. Preserve the picker index's head and tail limits, cancellation boundaries, timestamp fallback, order and progress. Do not make strict journal recovery and tolerant listing use the same parser. Keep the public session entry point stable and import its types only where internal readers need them.
