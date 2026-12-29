# E02. Extension hook dispatch

The runner repeats live extension and handler walks. Use synchronous iteration to preserve mutation visibility and the existing awaits. Share identical error reporting and registry checks only. Keep each hook's context creation, handler receiver, short circuits and error policy. In particular tool-call exceptions must propagate, prompt timeouts must retain their sentinel, and resource ownership and prompt byte attribution must match. Check async failure, blocking, input composition, ordering, telemetry and late registration with real runner fixtures.
