# cli/

> P2 | Parent: ../AGENTS.md

Member List
args.ts: Args, Mode, parseArgs(), printHelp(), two-pass CLI argument parsing, permission and schema flags, print and remote mode options
help.ts: printHelp(), static CLI reference shared with the help fast path without tool loading
config-selector.ts: ConfigSelectorOptions, ConfigSelector, runConfigSelector(), TUI config selector for the `catui config` command
file-processor.ts: ProcessedFiles, processFileArguments(), expands @file CLI arguments into text content and indexed image attachments with relative labels and dimensions
list-models.ts: listModels(), lists available models with fuzzy search for --list-models
output-disconnect.ts: process-level handling for closed CLI output consumers, installed by cli.ts before any fast-path or application output
package-command.ts: PackageCommand/PackageCommandOptions types, parsePackageCommand(), printPackageCommandHelp(), handlePackageCommand(), install/remove/update/list package subcommands
session-options.ts: buildSessionOptions(), maps permission and schema loading flags, CLI options and scoped models into CreateAgentSessionOptions for primary and ACP workspace sessions
session-picker.ts: selectSession(), TUI session selector for --resume
session-start.ts: applyPipedInput(), prepareInitialMessage(), resolveSessionPath(), promptConfirm(), createSessionManager(), resolves piped input, @file args and session flags into initial message + SessionManager
subcommands.ts: reportSettingsErrors(), handleConfigCommand(), handleMigrateCommand(), early-exit config/migrate subcommands plus shared settings error drain helper

Rule: Members complete, one item per line, parent links valid, precise terms first

[COVENANT]: Update this file header on changes and verify against parent AGENTS.md
