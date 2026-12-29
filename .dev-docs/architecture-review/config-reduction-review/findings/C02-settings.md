# C02. Scoped settings

The public SettingsManager repeats dirty tracking and dispatch in each setter. Use private typed helpers for identical updates and shared loading or snapshot handling where the storage contract matches. Keep all method signatures, migrations, environment fallbacks, project masking and cloning, field deletion semantics, paired model updates, lock boundaries, queued snapshots and error handling. Check every setter, external edits between writes, failure recovery and sync and async loading against P1. No persistence or API change is authorized.
