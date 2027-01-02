# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.2.41] - 2027-01-02

### Maintenance
- chore(deps): publish catui-mem 1.1.3 and depend on it (#47)


## [1.2.40] - 2027-01-02

### Added
- feat(runtime): add read-only in-flight projection and opt-in embedded memory (#46)


## [1.2.39] - 2027-01-02

### Added
- feat(runtime): add host turn-tail context and audience-scoped memory (plan 020 R1, R2) (#45)

### Documentation
- docs(plans): add Catui reserves plan for Catnip plan 020


## [1.2.38] - 2027-01-02

### Added
- feat(harness): port heuristic-learning phase 0/1 prototype into Catui scripts (#42) - self-contained `scripts/heuristic-learning/` runner and `heuristic-learning-e2e` CLI, codex CLI model channel, pricing/redaction helpers, 15-test suite and plan doc; adds `quickjs-emscripten-core` and `@jitl/quickjs-wasmfile-release-sync` devDependencies.
- docs(plans): harness-innovation follow-up, cost-estimation design, token-usage baseline sources and live pricing plan entries for H-01/H-02.

### Fixed
- fix(byok): raise default custom-model limits (#43) - custom/BYOK model defaults now 1,000,000 context / 65,536 output; setup fallback 128,000 / 16,384 when `/models` omits limits; default request output reserve 131,072. Docs and tests updated.

## [1.2.37] - 2026-12-30

### Added
- feat(grub): verify ordinary tasks and guide repairs with public counterexamples (#41)
- feat(memory): add event-driven recall and verified adaptive repair guidance (#39)
- feat(release): add stable tarball alias and install READMEs from GitHub Releases (#38)
- feat(release): publish GitHub Release tarballs and update from them (#37)

### Fixed
- Replace 74 fork-residue references from `O-Catui/Catui` / `O-Catui/catui` to `O-Pencil/Catui` across docs, source code comments, test fixtures, package metadata, theme JSON `$schema` fields, and user-visible download URLs in `config.ts`.

### Changed
- refactor: consolidate configuration, execution and session workflows (#40)
- Update CONTRIBUTING.md project-structure section to match the current layout (agent-core / ai / tui now live under `core/lib/`, plus the full `core/` / `modes/` / `extensions/` / `packages/` breakdown).
- Update AGENTS.md P1 Built-in Extensions table: previously listed 13 extensions while the directory actually contains 33; the table now lists all 33 so newcomers can see what's available without scanning the filesystem.

### Documentation
- Translate AGENTS.md mandatory workflow section (FEATURE WORKFLOW block), `.dev-docs/feature-workflow.md`, the entire `charter/` directory (9 files), and `extensions/builtin/{link-world,security-audit}/README.md` from Chinese to English.
- Translate persona files (`assets/personas/{aria,lucy,rem,sage,vex,pencil}/CATUI.md` plus 6 `SKILL.md` files) from Chinese to English; persona voices preserved.
- Translate `issues/0013-cron-tasks-path-mismatch.md` and `tests/characterization/README.md` from Chinese to English.
- Add Japanese (`README_JA.md`) and Russian (`README_RU.md`) README translations; add Japanese / Russian links to the README / README_CN nav; add all three localized READMEs to `package.json` `files` so they ship in the npm package.
- Strip emojis from the docs translated in this batch (AGENTS.md, charter/*, feature-workflow.md, link-world, security-audit, etc.) and from persona / charter tables — prefer text labels over pictographs.
- Translate `learning-framework/` (7 files: README, framework, wizard, teaching-method, kb-integration, ecosystem-map, catui-course-pack) from Chinese to English so the portable learning methodology can move out to a sibling repo without re-translation. Replaced the star-rating emoji in `teaching-method.md`'s source-credibility table with plain text.
- Translate all 11 remaining `.dev-docs/` files that were kept after the docs-cleanup commit (REFACTOR-LEDGER.md, evolution/dev-conventions.md, bash ADR + HANDOFF, the 4 interactive-ui-review analysis docs) from Chinese to English. Stripped status-marker emoji from the kept files too. The mandatory-reading `dev-conventions.md` is now English.
- Repair dead links surfaced by the docs cleanup: removed 23 broken `.dev-docs/architecture-review/{findings,execution-plan,handoff}/...` refs from `core/runtime/AGENT.md` (replaced links with stable review-card labels like `CW01`, `AS02`–`AS11`, `RC01` plus a one-paragraph note explaining where to find the underlying content — git history), `charter/README.md` (replaced 4 dead maintainer-doc links with a "consult git history" pointer), `AGENTS.md` (one line about `session-bridge-review/`), and `packages/protocol/AGENT.md` (the `sdk-surface-review/protocol-inventory.md` link).
- Add `.catea/` and `.obsidian/` to `.gitignore` (defense in depth — they were untracked but could be added by an overzealous `git add -A`).
- Translate `extensions/builtin/link-world/internet-search/internet-search.md` from Chinese to English (this file ships in the npm package; was the largest remaining non-deleted user-facing Chinese file in the project).
- Repair the 11 remaining broken `.md` links surfaced by the audit: `.dev-docs/feature-workflow.md` (4 — `target-architecture.md`, `beta-smoke-checklist.md`, `methodology.md`), `.dev-docs/architecture-review/interactive-ui-review/extension-ui-analysis.md` (1), `.dev-docs/architecture-review/interactive-ui-review/feature-inventory.md` (3 — `refactor-plan.md`, `UI06-input-submit-pipeline.md`, `gates.md`), `extensions/builtin/link-world/linkworld.md` (1 — `troubleshooting.md`), `learning-framework/kb-integration.md` (2 — `C2-session-context.md`).
- Fix hardcoded local author path in `packages/mem-core/test-dream.ts:9` (`/Users/cunyu666/.catui/agent/memory` → `join(homedir(), ".catui", "agent", "memory")`).
- Add real contact email `security@o-pencil.org` to `SECURITY.md` (the email branch was previously empty — only GitHub Private Reporting was actionable).
- Add `bugs` and `funding` fields to `package.json` (npm page previously had no "Report a bug" link and no funding link).
- Fix the wrong AGENTS.md description of `sal` (was "Stale-Aware Loop" — actually Structural Anchor Localization).
- Replace the empty `FUNDING.yml` template with the real `github: [O-Pencil]` target (the file had all-empty arrays; npm / GitHub was displaying a no-op).
- Add CI / npm / license / Node-version badges to `README.md` (was zero badges).
- Rewrite `.dev-docs/README.md` to match the post-cleanup directory state (it still pointed at deleted `CLAUDE.md` / `.PENCIL.md` / `sal/` / `diagnosis/` / `self-awareness/` / `data/` / `scripts/self-diagnosis/` and the removed `extensions/defaults/` rule).
- Delete `.dev-docs/OPEN-SOURCE-CLEANUP.md` (the working checklist that drove this round — its own header says "delete after cleanup; don't leave it in the published surface").
- Translate the last two Chinese-in-prose files: `modes/interactive/AGENT.md` (20 P2 member-list annotations — `纯搬`→pure move, `重写`→rewrite, `合一`→merge, `mount 接线/分支委托`→mount wiring / branch delegation) and `llm-wiki/README.md` (bilingual Chinese-first headers and table flipped to English-first).
- Add an explicit language note to `extensions/builtin/browser/agent-workspace/domain-skills/xiaohongshu/scraping.md`: its 27 Chinese strings are verbatim xiaohongshu.com UI labels and DOM selectors (`最新`, `筛选`, `排序依据`, `搜索小红书`, …) that the skill's selectors must match byte for byte. Deliberately left untranslated, with a header note so a later reader (or agent) does not "fix" it and break the skill.

### Maintenance
- Remove 32 process / stub / dead files from `docs/`:
  - 6 Chinese reverse-engineering notes for Claude Code / Codex (cc-agent-design, cc-tui-design, codex-goal-command-impl, codex-goal-vs-grub, planmode, scan-report)
  - 16 internal plan/spec files under `docs/superpowers/` and `docs/compose/`
  - 10 27-line stub docs that were Obsidian-style AI-agent navigation templates (custom-provider, extensions, keybindings, models, packages, prompt-templates, providers, skills, themes, tui)
  - Empty `.codex` file and the dead `charter-sync-notify.yml` workflow that pointed at a non-existent file
- Correct `.github/CODEOWNERS` per-package paths (`/packages/agent-core/`, `/packages/ai/`, `/packages/tui/` moved to `core/lib/` long ago, so PR-review auto-routing was silently broken).
- Fix `feature_request.yml` line 99 URL typo (`github.com-O-Pencil` → `github.com/O-Pencil`).

## [1.2.36] - 2026-12-27

### Added
- Inspect and restore recorded edits with `/changes`, `/diff`, `/review`, `/checkpoint` and `/undo`. Preview three-way merges before applying isolated work.
- Use `/tasks` to supervise local workflows and `/context` to inspect the prompt, tool schemas and remaining capacity.
- Choose opt-in permission profiles and deferred tool loading. Automate print runs with piped context, JSON Schema validation and explicit failure exit codes.

### Fixed
- Keep teammates scoped to their checkout and check that verification results still match the work being accepted.
- Report MCP progress, handle cancellation and recover server tasks when supported.

## [1.2.35] - 2026-12-14

### Added
- Connect remote MCP accounts via `McpConnection` from `catui-agent/runtime`, with host-mediated OAuth or API keys and revocable per-session tool grants.

### Fixed
- Honor SDK storage and agent directory for configured MCP; negotiate SSE, discover tools without descriptions and release servers on session disposal.
- Align the terminal composer frame with message backgrounds (#31).

## [1.2.34] - 2026-10-06

### Added
- feat(tui): apply cat theme to interactive terminal (#29)

### Fixed
- fix: harden session events and npm publication (#28)


## [1.2.33] - 2026-10-06

### Added
- feat(local-model): add opt-in evidence-preserving enhancement
- feat(models): simplify local server setup in the TUI
- feat(evolution): serialize the budget reservation across processes
- feat(evolution): reserve the model call against a daily budget before making it
- feat(evolution): refuse a copied skill body and warn on a mere rewording
- feat(evolution): update a skill in place and bound a refinement to four changes
- feat(evolution): retrieve existing skills and require a usable skill body

### Fixed
- fix(structure): type the readdirSync results as Dirent[], not ReturnType
- fix(structure): make the DIP and file-size gates able to fail, then pay them down
- fix(docs): translate last 2 Chinese-in-prose files + unignore browser source dir
- fix(docs): close P1 release-blocker leftovers + repair last 3 dead refs
- fix(docs): translate remaining kept .dev-docs files and repair 23 dead links
- fix(docs): repair leftover dead refs and partial Chinese in three files
- fix(repo): replace fork residue O-Catui/Catui refs with O-Pencil/Catui
- fix(evolution): never remove a budget lock this process did not take
- fix(evolution): the budget lock is broken only for a provably dead owner
- fix(evolution): make budget reporting read-only, and persist the turn cursor
- fix(evolution): give the redaction test a real temp dir, not a synthetic path
- fix(evolution): rate limit every turn-end branch that can create a candidate
- fix(evolution): refuse a candidate whose scope contradicts its scope root
- fix(evolution): close a dedup bypass and feed rejections back as untrusted history
- fix(evolution): record turn-end provenance instead of a verified flag
- fix(evolution): bind the benchmark CLI to the store-captured baseline
- fix(evolution): capture the promotion baseline in the store, not the caller
- fix(evolution): withdraw rolled-back revisions and bind the promotion baseline
- fix(evolution): redact session evidence before it reaches the model

### Changed
- refactor(presence): drop the dead Soul reads and gate the awakening candidate
- refactor(prompt): cut duplicated routing prose from the five default bootstraps
- refactor(registry): derive metadata and load paths from one ordered list

### Documentation
- docs(learning-framework): translate the 7-file learning methodology to English
- docs(i18n): add Japanese + Russian READMEs and drop emojis from new docs
- docs: update P1 + CONTRIBUTING + CHANGELOG to reflect docs cleanup
- docs(personas): translate Chinese-only persona files to English
- docs: translate Chinese-only user-facing docs to English
- docs(review): record final aggregate acceptance results
- docs(review): close offline learning scope and record unrun experiments
- docs(evolution): align the budget lock documentation with what it now does
- docs(review): correct gate receipts to head fd46a3f only
- docs(review): record the simplification and learning batch with its evidence

### Maintenance
- chore(ci): add verify-structure gate (file size + P3 header) and Dependabot
- chore(docs): remove internal team process records from .dev-docs/
- chore(github): correct CODEOWNERS paths and fix issue-template typo
- chore(docs): remove process records and stub placeholders from docs/


## [1.2.32] - 2026-10-02

### Added
- feat(session-bridge): let Codex supervise Catui workflows


## [1.2.31] - 2026-10-02

### Added
- Default decision-loop and TypeSafe integration skills, with no mandatory external API calls.
- Shared README header artwork and current architecture guidance.

### Changed
- Split AgentSession message queues, events, traces, queries and extension resources into focused owners.
- Suspend NanoSoul in the host; retain selectable personas and existing Soul data.
- Consolidate the agent loop and improve Grub loop-state recovery.
- Refresh output guidance for clear writing, diagrams, interactive HTML and optional video explainers; shrink the fixed default prompt by 7.7%.
- Remove obsolete product naming and documentation while preserving upstream provenance.

### Fixed
- Restore npm 10 clean-install compatibility for workspace Node type dependencies.

## [1.2.30] - 2026-09-12

### Added
- feat(humanizer): bundle humanizer writing-quality skill as default extension
- feat(grub): report completion stats in one line
- feat: add remote mode, RPC mode, mobile app (Capacitor/Android), and architecture review docs

### Fixed
- fix(changelog): scope last-tag lookup to the current minor line
- fix(self-update): respect user's update choice and surface failures
- fix(grub): stop loop-state protocol after task terminates
- fix(tui): hide HTML comments in markdown rendering

### Changed
- refactor(goal): remove unused blocked-turn accounting and dead helpers


## [1.2.29] - 2026-09-10

### Added
- feat(interactive): add Evolution remote push toggle to /settings
- feat: local self-evolution, model list update, fix duplicate Grub message
- feat(evolution): independently verify and measure recursive improvements (#19)
- feat(evolution): close the autonomous source improvement loop (#15)
- feat(evolution): implement verified recursive source delivery
- feat(evolution): implement verified recursive source delivery
- feat(context): enable default context handoffs and history recall
- feat(evolution): add offline PawBench CLI
- feat(evolution): cluster PawBench failure evidence
- feat(evolution): import attested PawBench evidence
- feat(evolution): require held-out benchmark evidence
- feat(harness): harden executable evaluation foundation
- feat(persona): rename Vera to Athena
- feat(persona): add Vera scientific workflow
- feat(catail): evolve into professional scientific agent
- feat(catail): add auditable research workflow
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(test): force transient delivery failure test to reach run stage
- fix(context-management): keep budget hints silent unless handoff is actionable
- fix(evolution): backfill allowRemotePush default when loading legacy configs
- fix(goal): isolate autonomous task lifecycle and resume
- fix(evolution): reconcile PR updates and existing releases (#17)
- fix(evolution): include final isolation and release review fixes
- fix(security): harden trusted skill clone detection
- fix(warnings): stop suppressing MaxListeners and DEP0190; mirror to diagnostics instead
- fix(windows): harden path and process handling
- fix(catail): normalize fixture line endings
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(runtime): extract SessionSettingsAccessors mixin from AgentSession
- refactor(interactive): extract editor/buddy/timer/status/queue controllers from InteractiveMode (C-3d)
- refactor(interactive): extract command handlers and chat renderer from InteractiveMode (C-3a + C-3c)
- refactor(interactive): extract pure resource-listing formatters to services/loaded-resources-view.ts (C-3b)
- refactor(runtime): split agent-session.ts into recovery/events/compaction modules
- refactor(cli): split main.ts into focused cli/ modules
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(deps): drop dead deps (mistralai, pdfjs-dist) and slim @catui/ai barrel
- perf(loader): load root @catui/ai barrel lazily in virtual modules
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs: move Chinese-named docs from docs/ to .dev-docs/arch
- docs(evolution): design PawBench evidence ingest
- docs(harness): design durable approval resume
- docs(pawbench): plan safety and cron compatibility
- docs(pawbench): design safety and cron compatibility
- docs: align README and license claims with reality
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: stop tracking local trace file (regenerable runtime artifact)
- chore: ignore local .tmp scratch directory
- chore(wiki): regenerate pages with flat single-level layout
- chore(scripts): exclude .tmp from verify and wiki scans
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.28] - 2026-09-08

### Added
- feat(interactive): add Evolution remote push toggle to /settings
- feat: local self-evolution, model list update, fix duplicate Grub message
- feat(evolution): independently verify and measure recursive improvements (#19)
- feat(evolution): close the autonomous source improvement loop (#15)
- feat(evolution): implement verified recursive source delivery
- feat(evolution): implement verified recursive source delivery
- feat(context): enable default context handoffs and history recall
- feat(evolution): add offline PawBench CLI
- feat(evolution): cluster PawBench failure evidence
- feat(evolution): import attested PawBench evidence
- feat(evolution): require held-out benchmark evidence
- feat(harness): harden executable evaluation foundation
- feat(persona): rename Vera to Athena
- feat(persona): add Vera scientific workflow
- feat(catail): evolve into professional scientific agent
- feat(catail): add auditable research workflow
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(context-management): keep budget hints silent unless handoff is actionable
- fix(evolution): backfill allowRemotePush default when loading legacy configs
- fix(goal): isolate autonomous task lifecycle and resume
- fix(evolution): reconcile PR updates and existing releases (#17)
- fix(evolution): include final isolation and release review fixes
- fix(security): harden trusted skill clone detection
- fix(warnings): stop suppressing MaxListeners and DEP0190; mirror to diagnostics instead
- fix(windows): harden path and process handling
- fix(catail): normalize fixture line endings
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(interactive): extract editor/buddy/timer/status/queue controllers from InteractiveMode (C-3d)
- refactor(interactive): extract command handlers and chat renderer from InteractiveMode (C-3a + C-3c)
- refactor(interactive): extract pure resource-listing formatters to services/loaded-resources-view.ts (C-3b)
- refactor(runtime): split agent-session.ts into recovery/events/compaction modules
- refactor(cli): split main.ts into focused cli/ modules
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(deps): drop dead deps (mistralai, pdfjs-dist) and slim @catui/ai barrel
- perf(loader): load root @catui/ai barrel lazily in virtual modules
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(evolution): design PawBench evidence ingest
- docs(harness): design durable approval resume
- docs(pawbench): plan safety and cron compatibility
- docs(pawbench): design safety and cron compatibility
- docs: align README and license claims with reality
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.27] - 2026-09-08

### Added
- feat: local self-evolution, model list update, fix duplicate Grub message
- feat(evolution): independently verify and measure recursive improvements (#19)
- feat(evolution): close the autonomous source improvement loop (#15)
- feat(evolution): implement verified recursive source delivery
- feat(evolution): implement verified recursive source delivery
- feat(context): enable default context handoffs and history recall
- feat(evolution): add offline PawBench CLI
- feat(evolution): cluster PawBench failure evidence
- feat(evolution): import attested PawBench evidence
- feat(evolution): require held-out benchmark evidence
- feat(harness): harden executable evaluation foundation
- feat(persona): rename Vera to Athena
- feat(persona): add Vera scientific workflow
- feat(catail): evolve into professional scientific agent
- feat(catail): add auditable research workflow
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(goal): isolate autonomous task lifecycle and resume
- fix(evolution): reconcile PR updates and existing releases (#17)
- fix(evolution): include final isolation and release review fixes
- fix(security): harden trusted skill clone detection
- fix(warnings): stop suppressing MaxListeners and DEP0190; mirror to diagnostics instead
- fix(windows): harden path and process handling
- fix(catail): normalize fixture line endings
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(interactive): extract editor/buddy/timer/status/queue controllers from InteractiveMode (C-3d)
- refactor(interactive): extract command handlers and chat renderer from InteractiveMode (C-3a + C-3c)
- refactor(interactive): extract pure resource-listing formatters to services/loaded-resources-view.ts (C-3b)
- refactor(runtime): split agent-session.ts into recovery/events/compaction modules
- refactor(cli): split main.ts into focused cli/ modules
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(deps): drop dead deps (mistralai, pdfjs-dist) and slim @catui/ai barrel
- perf(loader): load root @catui/ai barrel lazily in virtual modules
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(evolution): design PawBench evidence ingest
- docs(harness): design durable approval resume
- docs(pawbench): plan safety and cron compatibility
- docs(pawbench): design safety and cron compatibility
- docs: align README and license claims with reality
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.26] - 2026-09-08

### Added
- feat: local self-evolution, model list update, fix duplicate Grub message
- feat(evolution): independently verify and measure recursive improvements (#19)
- feat(evolution): close the autonomous source improvement loop (#15)
- feat(evolution): implement verified recursive source delivery
- feat(evolution): implement verified recursive source delivery
- feat(context): enable default context handoffs and history recall
- feat(evolution): add offline PawBench CLI
- feat(evolution): cluster PawBench failure evidence
- feat(evolution): import attested PawBench evidence
- feat(evolution): require held-out benchmark evidence
- feat(harness): harden executable evaluation foundation
- feat(persona): rename Vera to Athena
- feat(persona): add Vera scientific workflow
- feat(catail): evolve into professional scientific agent
- feat(catail): add auditable research workflow
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(goal): isolate autonomous task lifecycle and resume
- fix(evolution): reconcile PR updates and existing releases (#17)
- fix(evolution): include final isolation and release review fixes
- fix(security): harden trusted skill clone detection
- fix(warnings): stop suppressing MaxListeners and DEP0190; mirror to diagnostics instead
- fix(windows): harden path and process handling
- fix(catail): normalize fixture line endings
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(interactive): extract editor/buddy/timer/status/queue controllers from InteractiveMode (C-3d)
- refactor(interactive): extract command handlers and chat renderer from InteractiveMode (C-3a + C-3c)
- refactor(interactive): extract pure resource-listing formatters to services/loaded-resources-view.ts (C-3b)
- refactor(runtime): split agent-session.ts into recovery/events/compaction modules
- refactor(cli): split main.ts into focused cli/ modules
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(deps): drop dead deps (mistralai, pdfjs-dist) and slim @catui/ai barrel
- perf(loader): load root @catui/ai barrel lazily in virtual modules
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(evolution): design PawBench evidence ingest
- docs(harness): design durable approval resume
- docs(pawbench): plan safety and cron compatibility
- docs(pawbench): design safety and cron compatibility
- docs: align README and license claims with reality
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.25] - 2026-09-08

### Added

- Independent source-evolution review, private generalization and compatibility tests, and daily task-quality retrospectives.
- Matched completed-run adoption measurements and opt-in evolution of detection and repair methods.


## [1.2.24] - 2026-09-08

### Fixed

- Update autonomous pull requests through REST to support GitHub CLI installations
  whose `pr edit` command still requests retired Projects fields.
- Reconcile source/integrity provenance in tag workflows so an autonomous release
  does not start a second npm publisher for the same version.

## [1.2.23] - 2026-09-08

### Added

- Configurable recursive source evolution with live observation, isolated repair,
  executable baseline/candidate verification and daily CI-gated pull requests.
- Autonomous merge, verified publication, managed self-update and post-adoption
  measurement with rollback, plus macOS/Linux supervisor service commands.

## [1.2.22] - 2026-09-06

### Added
- feat(harness): harden executable evaluation foundation
- feat(persona): rename Vera to Athena
- feat(persona): add Vera scientific workflow
- feat(catail): evolve into professional scientific agent
- feat(catail): add auditable research workflow
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(security): harden trusted skill clone detection
- fix(warnings): stop suppressing MaxListeners and DEP0190; mirror to diagnostics instead
- fix(windows): harden path and process handling
- fix(catail): normalize fixture line endings
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(interactive): extract editor/buddy/timer/status/queue controllers from InteractiveMode (C-3d)
- refactor(interactive): extract command handlers and chat renderer from InteractiveMode (C-3a + C-3c)
- refactor(interactive): extract pure resource-listing formatters to services/loaded-resources-view.ts (C-3b)
- refactor(runtime): split agent-session.ts into recovery/events/compaction modules
- refactor(cli): split main.ts into focused cli/ modules
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(deps): drop dead deps (mistralai, pdfjs-dist) and slim @catui/ai barrel
- perf(loader): load root @catui/ai barrel lazily in virtual modules
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(harness): design durable approval resume
- docs(pawbench): plan safety and cron compatibility
- docs(pawbench): design safety and cron compatibility
- docs: align README and license claims with reality
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.21] - 2026-09-02

### Added
- feat(persona): rename Vera to Athena
- feat(persona): add Vera scientific workflow
- feat(catail): evolve into professional scientific agent
- feat(catail): add auditable research workflow
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension
- feat(p6): add ai package subpath exports
- feat(p4.0b): inject theme into AgentSession (S2) — drop the runtime->modes value dep
- feat(p4.0a): theme type seam — core references Theme via core/theme-contract (U2)
- feat(p3.4): declare real @pencil-agent workspace deps on the host
- feat(p3.3): add npm extension discovery tier (4-tier loader)
- feat(p3.2b): extension-sdk lifecycle contract + invert mem-core off the host (S3)
- feat(p3.2a): expose SessionManager.countTouchedSince as an instance method
- feat(p3.1): host ToolDefinition adopts extension-sdk S1 seam
- feat(p3.0): scaffold @pencil-agent/extension-sdk + S1 tool seam
- feat(status): show loop transition history
- feat(agent-core): record loop transition history
- feat(status): show loop policy in status
- feat(agent-core): report loop policy in results
- feat(cli): expose tool result budget control
- feat(cli): expose recovery loop controls
- feat(print): add loop failure exit policies
- feat(cli): add output budget loop controls
- feat(cli): add loop control flags
- feat(print): expose loop result summaries
- feat(acp): show last loop result in session status
- feat(rpc): support loop policy updates
- feat(runtime): expose loop policy updates
- feat(rpc): expose last loop result in state
- feat(sal): record loop outcome in tool traces
- feat(tui): show last loop result in status
- feat(extensions): expose agent result events
- feat(agent-core): support runtime loop policy updates
- feat(agent-core): report limit transitions
- feat(agent-core): store last agent result
- feat(agent-core): expose loop policy options
- feat(agent-core): summarize standard loop tool batches
- feat(agent-core): bound standard tool result batches
- feat(agent-core): continue standard loop outputs
- feat(agent-core): recover standard loop model errors
- feat(agent-core): emit standard loop result telemetry
- feat(agent-core): add standard stop hook continuations
- feat(agent-core): align standard tool lifecycle
- feat(commands): describe model completions
- feat(commands): describe login completions
- feat(commands): describe persona completions
- feat(commands): describe agent loop choices
- feat(commands): clarify builtin argument hints
- feat(runtime): enable default tool result budget
- feat(commands): clarify loop completions
- feat(commands): clarify subagent hints
- feat(agent-core): cap aggregate tool results
- feat(commands): clarify team command hints
- feat(agent-core): strengthen structured adaptive loop
- feat(commands): describe diagnostic completions
- feat(commands): add optional command hints
- feat(commands): clarify interview command labels
- feat(commands): humanize sal command hints
- feat(commands): describe browser link completions
- feat(memory): personalize insights voice and language
- feat(diagnostics): add report issue completions
- feat(recap): add mode completions
- feat(figma): add command completions
- feat(memory): generate sectioned insights report
- feat(plan): add root action completions
- feat(security): add command completions
- feat(grub): add command completions
- feat(commands): pass argument completion context
- feat(core): P3 — ext_hook_events writer + per-hook sampling
- feat(core): P2 — ext_llm_calls writer + caller-context bus (idle-thinking detector)
- feat(core): P1 — ext_command_events writer + invokeCommand chokepoint
- feat(core): extract telemetry base layer (P0 of extension telemetry)
- feat(team): add command completions
- feat(subagent): add command completions
- feat(loop): add scheduler command completions
- feat(commands): restore thinking command
- feat(commands): complete current argument token
- feat(commands): improve command discoverability
- feat(discipline): add default workflow skills
- feat(wiki): add human-first llm wiki
- feat(extensions): recap M2 — Free path becomes default, Smart via --smart
- feat(extensions): recap M1 — on-demand ※ recap with cost-aware Smart synthesis
- feat(extensions): add completeSimpleWithUsage for cost-aware LLM calls
- feat: multi-agent infrastructure and auto-migration tool (N1-N12)
- feat: add loop adaptation and token saving
- feat: multi-agent infrastructure and migration tool (N1-N12)
- feat(ai): update generated model definitions and costs
- docs: 多 Agent 核心文档 v2.1 — 修正 callsite 数据 + 新增分工总览 + ws_id URL 归一化
- feat(team): add named agent workbench orchestration
- feat(interactive): animate welcome banner
- feat(providers): add Ali Cloud Token Plan team edition
- feat(interview): add grill mode
- feat(interview): add grill mode
- feat(perf): add startup benchmark infrastructure
- feat(link-world): gate web_search/web_fetch on agent-reach capabilities
- feat(extensions): add browser automation and link-world enhancements
- feat(mem-core): unify llm json parsing and throttle diagnostics
- feat(agent-core): add turn and tool-call limits to agent loop
- feat(diagnostics): wire issue auto-upload to shared SAL InsForge instance
- feat(diagnostics): unified reportDiagnostic + isDevRuntime helper
- feat(diagnostics,sal): silent auto-upload + on_conflict upserts
- feat(diagnostics): add extension-owned issue reporting
- feat(idle-think): add idle exploration extension with 3-phase architecture
- feat(team,grub,sub-agent): harness streaming, auto-team, grub locale
- feat(team): harness psyche presets dashboard and subagent hooks
- feat: show session resume hint on exit
- feat: add zai provider support with search and auto thinking level
- feat(sal): add legacy-schema fallback for tool_trace on PGRST204 drift
- feat(sal): add bounded tool trace analytics
- feat(update): add confirmation dialog before auto-update on startup
- feat(sal): avoid blocking startup with async eval maintenance
- feat(sal): add build metadata to eval runs
- feat(debug): add /set-locale command
- feat(debug): add /debug preferences command
- feat(grub): feature list, persistence layer, and controller/parser upgrades
- feat(plan): refine exit-plan-mode tool and extension wiring
- feat(interactive): optimistic user chat bubble and working elapsed timer
- feat(extensions): add default debug extension with /debug diagnostics
- feat(docs): add DIP verification script and integrate into P1 CLAUDE.md
- feat(dip): add verification script and strengthen covenant
- feat(tui): weighted fuzzy autocomplete and editor placeholder
- feat(tui): add stall animation and tips to pencil loader
- feat(btw): wire BTW extension into builtin list and loader
- feat(btw): add /btw command for side questions without interrupting main task
- feat(plan): complete plan mode workflow
- feat(plan): add TUI status indicators for plan mode
- feat(plan): add Plan Mode extension for read-only planning
- feat(sal): collect recall anchor eval snapshots
- feat(buddy): increase animation frequency for more visible motion
- feat(buddy): remove name and speech bubble below pet sprite
- feat(models): add qwen3.6-plus to DashScope Coding Plan provider
- feat(sal): streamline eval to run_start/turn_anchor/run_end + /sal:setup command
- feat(sdk): add PencilAgent wrapper + SDKLogger interface + console cleanup
- feat(interactive): add /status command for agent status card
- feat(interactive): buddy beside input, ASCII cats, steadier cursor
- feat: buddy pet system, tools dedup, build config and docs updates
- feat(sal): add run-local experiment reporting
- feat(tui): role labels, message backgrounds, theme schema updates
- feat(core): add typed error hierarchy and streaming retry with backoff
- feat(interactive): suggest vision model variants when images are dropped
- feat(interactive): suggest vision model variants when images are dropped
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(presence): integrate soul personality hints and recent lines history
- feat(presence): integrate soul personality hints and recent lines history
- feat(extensions): split grub from loop, refactor scheduler
- feat(extensions): split grub from loop, refactor scheduler
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(presence): AI-driven personalized greetings with memory context
- feat(presence): AI-driven personalized greetings with memory context
- feat(subagent): add isolated workspace review and apply flow
- feat(subagent): add isolated workspace review and apply flow
- feat(update): add /reinstall command and force update flag
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating
- feat(dream): add abortable consolidation and auto-dream gating
- feat(acp): improve zed agent parity
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(windows): harden path and process handling
- fix(catail): normalize fixture line endings
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types
- fix(release): 2.0.0-beta.2 — publish first-party packages instead of stripping refs
- fix(release): 2.0.0-beta.1 — move extension-sdk to devDependencies
- fix(p1): align builtin extension paths
- fix(p6): import schema type from ai schema subpath
- fix(p6): import ai stream helper from stream subpath
- fix(p6): erase lazy provider loader storage type
- fix(interactive): remove duplicate settings slash handler requirement
- fix(interactive): resolve model overlay compile errors
- fix(p5): commit custom-overlay-host.ts (was untracked, host 3/4)
- fix(p5/image): enter attachments bar from the first visual line, incl. multi-line
- fix(p5/image): reach bar with single-line input; delete clipboard files on clear
- fix(p5/image): clear attachments on turn end; arrow keys enter the bar (GB-2)
- fix(p5/image): clear pending attachments on session new/switch/fork/tree
- fix(runtime): require auto compaction result field
- fix(p4.0a): fix 2 missed Theme type refs in globalThis cast
- fix(p4.0a): unify Theme on the contract — class is ThemeImpl, exported Theme = contract
- fix(baseline): make collect-baseline cross-platform (Windows)
- fix(ai): reconcile event-stream contract return types (P2 build regression)
- fix(p2): allow pending mem-core host test inversion
- fix(p2): make verify-quality a real cycle gate + track host reverse-dep
- fix(characterization): avoid replay timeout without cassette
- fix(p1): exclude core lib packages from root build
- fix(p1): commit core/platform/config files swallowed by .gitignore
- fix(agent-core): abort pending follow-up checks
- fix(agent-core): abort pending stop hooks
- fix(agent-core): abort pending initial steering
- fix(agent-core): abort pending request preparation
- fix(agent-core): abort pending stream creation
- fix(agent-core): reject empty stream completions
- fix(agent-core): trust final stream events
- fix(agent-core): recover custom stream failures
- fix(agent-core): abort hung custom streams
- fix(ai): retry stream iterator failures
- fix(ai): abort hung provider streams
- fix(ai): abort retry backoff promptly
- fix(ai): retry empty stream completions
- fix(ai): recover stream factory failures
- fix(ai): honor eventless stream results
- fix(ai): emit retry abort stream errors
- fix(agent-core): finalize stream end results
- fix(agent-core): record standard follow-up transitions
- fix(agent-core): record standard tool-result transitions
- fix(ai): prune empty replay assistant messages
- fix(ai): ignore duplicate replay tool results
- fix(ai): drop orphan replay tool results
- fix(ai): close trailing replay tool calls
- fix(agent-core): close skipped limit tool calls
- fix(agent-core): prune recovered standard result messages
- fix(agent-core): prune recovered streaming result messages
- fix(agent-core): tombstone recovered streaming tool denials
- fix(runtime): prune recoverable retry error tails
- fix(ai): drop interrupted orphan tool results
- fix(print): require continuation transition for joined output
- fix(print): join automatic continuation output
- fix(agent-core): close interrupted tool calls
- fix(agent-core): retain loop transition history in state
- fix(print): emit loop result before error exit
- fix(agent-core): clear stale run results
- fix(tui): stabilize terminal render loop
- fix(commands): match language names
- fix(commands): match mcp server names
- fix(commands): match login provider names
- fix(presence): preserve identity style preferences
- fix(tui): clamp viewport cursor rows
- fix(commands): preserve extension-backed completions
- fix(rpc): share slash command catalog metadata
- fix(commands): align debug and resources discovery
- fix(tui): prevent render overflow regressions
- fix(commands): align extension command UX
- fix(debug): scope diagnostic prompt injection
- fix(ai): resolve TS2536 generic index error for TypeScript 5.9
- fix: stabilize extension quality gates
- fix(agent-core): update default model to available gemini-2.5-flash-lite
- fix(test): use non-adaptive sonnet variant for interleaved-thinking test
- fix(test): pass mock ExtensionContext to security-audit tool_call handler
- fix(test): align github-copilot test with current model registry
- fix(cron): unify durable task storage to agentDir instead of cwd
- fix(self-diagnosis): add shell:true to npx spawn so Windows can resolve npx.cmd
- fix(self-diagnosis): use pathToFileURL for cross-platform entry-point check
- fix(self-diagnosis): strip framework noise from output.md, record MCP-on-host gap
- fix(self-diagnosis): land variant via SAL whitelist, drop redundant PATCH, record gaps
- fix(tools): validate bash timeout
- fix(tools): validate search window inputs
- fix(tools): validate read window inputs
- fix(runtime): keep default write tools inside workspace
- fix(security): block dangerous tool calls before execution
- fix(team): use correct agent directory environment variable
- fix(idle-think): default to OFF and reset idle timer after exploration
- fix(workspace): unify browser/link-world workspace to global ~/.nanopencil/
- fix(diagnostics): include package version in issue reports
- fix(update): avoid shell args warning on windows
- fix(team): improve collaboration stream and browser packaging
- fix(diagnostics): keep memory fallbacks silent
- fix: harden memory and team agent behavior
- fix(diagnostics): keep memory fallbacks silent
- fix(team): improve runtime status streaming and dashboard rendering
- fix(soul-core): atomic tmp+rename writes for concurrent SoulStore safety
- fix(soul-core): silence corrupted-JSON load failures via diagnostic bus
- fix(runtime,main): stronger MaxListeners silence + plug sleep() listener leak
- fix(runtime,main): plug abort-listener leak + silence MaxListeners noise
- fix(sdk): forward PencilAgent provider/model into createAgentSession
- fix(soul,diagnostics): silence Soul evolution console flood, gate auto-upload by severity
- fix(mem-core): route fallback noise through diagnostics
- fix(diagnostics): reduce non-fatal background noise
- fix(sal): harden eval reporting and gate ab sidecars
- fix(sal): disable stale cleanup by default
- fix(presence): correct memory dir fallback path
- fix(presence): only send opening when idle without pending messages
- fix(loop): persist durable cron task removal to disk
- fix(sal): yield before before_agent_start work and prewarm snapshot
- fix(sal): build terrain index asynchronously for TUI responsiveness
- fix(release): remove tag push from postversion to avoid GitHub rule violations
- fix(release): decouple changelog from prepublishOnly to fix circular release flow
- fix(nanopencil-defaults): skip coding plan prompt only when remote provider has auth
- fix(main): add anthropic-custom and ollama to allowOptionalApiKeyForProvider
- fix(tui): correct tip cooldown calculation
- fix(package-manager): remove duplicate param; improve error logging across codebase
- fix(main): restore accidentally removed imports
- fix: restore chalk import; add missing weightedFuzzyFilter import and type annotation
- fix(settings): use readStorageAsync for plain reads; add clarifying comment
- fix(sal,mem-core): improve structural scoring accuracy and eval data quality
- fix(mem-core): structural boost path matching across absolute/relative formats
- fix(shutdown): ensure session_shutdown fires on all exit paths
- fix: suppress debug output and DEP0190 warning in production
- fix(plan): fix TypeScript errors for AgentToolResult details field
- fix(sink): change flush to serial execution and add flushInFlight protection
- fix(mcp): Optimize startup performance by removing built-in MCP from Puppeteer.
- fix(sal): flush print-mode eval uploads
- fix(extensions): prioritize local mem-core source over node_modules to avoid conflicts
- fix(tui): disable Kitty keyboard protocol on Wave Terminal
- fix(presence): clarify that presence messages are NOT generated by main agent
- fix(tui): disable synchronized output on Wave Terminal
- fix(sal): add allowSelfSigned option for private CA endpoints
- fix(sal): adapt eval sink to InsForge PostgREST API (/api/database/records/eval_events)
- fix(sal): surface HTTP errors in eval sink + connectivity probe on /sal:setup
- fix(sal): batch eval events for InsForge, sanitize tool_args, fix credentials reading
- fix(interactive): unblock new users with no API key configured
- fix(sal): add missing eval.ts, make eval opt-in, restore sidecar writes, fix PencilAgent.reset()
- fix(interactive): flush user messages before prompt start
- fix(tui): disable synchronized output on Warp terminal
- fix(tui): revert beautification changes causing display bugs, add rebuild safeguards
- fix(session): persist user-only turns before assistant replies
- fix(retry): reset attempt counter on abort in RetryCoordinator
- fix(extensions): dispose extension runner on session shutdown
- fix(tui): align viewport scroll when chat content grows
- fix(tui): emit UI events before awaiting extension handlers for responsive streaming
- fix(scripts): generate changelog on Windows without head command
- fix(scripts): generate changelog on Windows without head command
- fix(interactive): reset clipboard image sequence counter after sending
- fix(interactive): reset clipboard image sequence counter after sending
- fix(build): correct build:deps order — ai must precede agent-core
- fix(build): correct build:deps order — ai must precede agent-core
- fix(sal): stabilize structural anchor bridge
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager
- fix(presence): pass SoulOptions to SoulManager
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(subagent): normalize Windows paths to forward slashes
- fix(subagent): normalize Windows paths to forward slashes
- fix(loop): update duration parsing and help messages
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow
- fix(interview): stabilize trigger and clarification flow
- fix(acp): improve zed loop and team progress visibility
- fix(acp): improve zed loop and team progress visibility
- fix(mcp): load runtime config from the active MCP path
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model
- fix: extract clipboard image data before sending to model

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety
- refactor(p6): migrate ai stream helper imports
- refactor(p6): migrate ai events and schema imports
- refactor(p6): migrate ai registry imports to subpath
- refactor(p6): migrate ai oauth imports to subpath
- refactor(p6): migrate ai model imports to subpath
- refactor(p6): migrate ai type imports to subpath
- refactor(interactive): extract stream-render-controller (P5 UI04, scope A)
- refactor(interactive): extract interrupt-controller (P5 cancellation, scope B)
- refactor(interactive): extract input-submit-controller (P5 UI06)
- refactor(interactive): extract slash dispatcher controller
- refactor(interactive): extract settings overlay controller
- refactor(interactive): extract tree overlay controller
- refactor(interactive): extract auth provider config controller
- refactor(interactive): extract model-overlay-controller (P5 UI08)
- refactor(interactive): guard model selection provider config
- refactor(p5): slash-dispatcher — 33-branch if-chain to dispatch table (UI02, rewrite)
- refactor(p5): EditorComponentAdapter — extension-ui host 4/4 (UI02, 纯搬)
- refactor(p5): PromptHost — extension-ui host 2/4, the core rewrite (UI02)
- refactor(p5): extract PersistentSurfaceRegistry — extension-ui host 1/4 (UI02, 纯搬)
- refactor(p5): state 合一 — consolidate render/turn state into InteractiveState (UI02, 纯搬)
- refactor(p5): extract self-update-controller from interactive-mode (UI02, 纯搬)
- refactor(p5): extract image-pipeline-controller from interactive-mode (UI02, first slice)
- refactor(runtime): extract session lifecycle identity flow
- refactor(runtime): extract SessionTreeController (AS10)
- refactor(runtime): extract extension event bridge
- refactor(runtime): extract export bridge
- refactor(runtime): extract prompt assembly
- refactor(runtime): close agent session facade review
- refactor(runtime): finish compaction controller split
- refactor(runtime): extract manual CompactionController (P4.x-a, AS04)
- refactor(runtime): extract tool runtime controller
- refactor(runtime): consolidate tool registry boundary
- refactor(runtime): remove shallow compaction coordinator
- refactor(runtime): move session thinking restore into model controller
- refactor(runtime): extract model controller context
- refactor(p4.2): extract the session listener registry to a reusable Listeners<T>
- refactor(p4.2): extract model-cycle decisions + dedup the apply sequence
- refactor(p4.2): dedup the 3 abort controllers behind a reusable AbortSlot
- refactor(p4.2): extract pure thinking-level logic to thinking-levels.ts
- refactor(p4.1): extract BashRunner from AgentSession (first god-split slice)
- refactor(p3): relocate mem-core integration test to host side; clear S3 gate exception
- refactor(p2): break import cycles
- refactor(p1b): move phase one architecture skeleton
- refactor(p1a): move internal packages to core/lib
- refactor(agent-core): centralize aborted loop finalization
- refactor(extensions): split large runtime boundaries
- refactor(grub): harden autonomous task runner
- refactor(interactive): consolidate ExtensionContext for shortcut handlers
- refactor(subagent): type runner model option
- refactor(subagent): use typed context model
- refactor(idle-think): use typed settings access
- refactor(soul): type persisted state hydration
- refactor(soul): type evolution reasoning deltas
- refactor(soul): type personality deltas
- refactor(ai): type aborted retry messages
- refactor(mem): type host extension events
- refactor(ai): type env provider lookup
- refactor(agent-dir): tighten metadata extension state
- refactor(cli): type warning interception
- refactor(agent-core): type proxy tool call state
- refactor(ai): type browser extension detection
- refactor(ai): type validation errors
- refactor(ai): type event stream completion
- refactor(ai): type string enum schema
- refactor(soul): type evolution updates
- refactor(subagent): use session message accessor
- refactor(workspace): type patch diff errors
- refactor(mem): type structural file scoring
- refactor(utils): type logger context
- refactor(session): guard session headers
- refactor(tools): type search tool errors
- refactor(tools): type caught tool errors
- refactor(runtime): type extension completions
- refactor(runtime): share slash command catalog
- refactor(runtime): isolate extension core bindings
- refactor(runtime): isolate default tool wiring
- refactor(footer): extract renderContextProgressBar with clamp-safe handling
- refactor(docs): remove [POS] block headers, standardize on P3 CLAUDE.md format
- refactor(plan): make writePlan async with atomic temp-file rename
- refactor(loop): unify /loop to cron scheduler architecture
- refactor(sal): decouple SAL+InsForge via turn-context bus and pluggable eval adapters
- refactor(sal): InsForge-native eval sink with typed table routing
- refactor(runtime): extract RetryCoordinator and add structured logging
- refactor(mem-core): split engine into modules
- refactor(mem-core): split engine into modules
- refactor: unify config paths, env vars, and extension API surface
- refactor: unify config paths, env vars, and extension API surface
- refactor(i18n): translate all Chinese comments and strings to English
- refactor(i18n): translate all Chinese comments and strings to English

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps
- perf(p6): lazy load ai provider runtimes
- perf(p6): make browser extension opt-in
- perf(p6): lazy mode dispatch in main.ts (EV02)
- perf(cli,theme): defer main.ts and cli-highlight imports until needed
- perf(main): remove unused imports; style placeholder with dim ANSI
- perf(cli): add --version/--help fast path; add startup profiler

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)
- docs(ledger): record D5 (beta install 404 / extension-sdk dep)
- docs(ledger): expand gate-A validation checklist (path A; defer P7/P8)
- docs(arch-review): archive beta smoke checklist + 2.0.0-beta.0 results
- docs(changelog): add 2.0.0-beta.0 release notes
- docs(ledger): record V6-1 cold-start result (mean -63% / min -76%)
- docs(ledger): fix cold-start metric — use --list-models not --version
- docs(arch-review): add REFACTOR-LEDGER + record dist-growth root cause
- docs(p6): record ai import migration validation
- docs(p6): review ai package layers
- docs(p6): review ai package surface
- docs(p6): record provider lazy validation
- docs(p6): define provider lazy loading matrix
- docs(arch-review): fix mislabel — interactive post-P5 cleanup is not phase P6
- docs(arch-review): close P5 interactive-ui review (scope C); correct #8 target
- docs(arch-review): add input submit controller review
- docs(arch-review): add P6 entry volume review
- docs(arch-review): define model overlay reuse boundary
- docs(arch-review): add P5 acceptance gates
- docs(arch-review): calibrate P5 mode boundaries
- docs(arch-review): slash-dispatcher rewrite analysis (pre-implementation)
- docs(arch-review): extension-ui behavior review PASS — record results
- docs(arch-review): extension-ui behavior-review test matrix (4 hosts)
- docs(arch-review): rewrite-acceptance rubric — detection lenses double as the metric
- docs(arch-review): extension-ui rewrite analysis (pre-implementation)
- docs(arch-review): formalize behavior review as the third review layer
- docs(arch-review): feature-inventory v1 — extension verification = A (contract) + C (built-in manual)
- docs(arch-review): resolve P5 open items — UI06 card, hybrid final, D granularity, esc ownership
- docs(arch-review): feature-inventory v0.5 — code-scanned editor keys, submit pipeline, dead-branch smell
- docs(arch-review): P5 review fixes — sync task list, coupling-move guard, perf scope
- docs(arch-review): P5 hybrid decision draft v0 — move vs rewrite per cluster
- docs(arch-review): P5 validation = feature-acceptance (accept rewrites), not characterization
- docs(arch-review): create interactive-ui-review, formalize UI01-UI05 cards
- docs(arch-review): P5 reconnaissance — cluster map + 5 findings (UI-1..UI-5)
- docs(arch-review): P4 complete — C4 behavior baseline green, all 6 gates pass
- docs(arch-review): note harness imports verified to resolve on main
- docs(arch-review): reaffirm no-merge-to-main gate in P4 checklist
- docs(arch-review): record P4 sign-off run — 5/6 green, C4 behavior baseline suspended
- docs(arch-review): add P4-signoff-checklist; scope wiki to merge-to-main only
- docs(arch-review): close runtime-session review, prep P4 sign-off
- docs(runtime): backfill card resolutions + capability ownership map + wiki plan
- docs(runtime): record AS09-AS12 boundary decisions
- docs(runtime): add session lifecycle review card
- docs(runtime): add event bridge review card
- docs(architecture): add runtime session review workflow
- docs(p4): record runtime split decomposition + theme U2 decision gate
- docs(p0): mark P0 complete (baseline recorded, symbol snapshot in)
- docs(p0): commit pre-refactor public API symbol snapshot(296 names)
- docs(p0): record main baseline numbers (symbols 296, dist 3.61MB)
- docs(gates): finalize Gate Set B (GB-1 import whitelist, GB-4 criterion, per-domain)
- docs(p3): mark P3 complete — verified green on maintainer machine
- docs(p1): list relocated U-files in their new module P2 member lists
- docs(p2): align privacy telemetry wording
- docs(plan): require main baseline before core splits
- docs(p1): record phase A light validation
- docs(arch): place 10 unplaced core/ files into §4 (close P0 §4 gap)
- docs(execution-plan): restructure into two macro-stages (directory → function)
- docs(arch-review): split refactor/evolution groups and phase execution plan
- docs(arch-review): add industry protocol survey aligning PARP with ACP/MCP/A2A
- docs(diagnosis): SOP v5 — add LEDGER.md as cross-day cluster index
- docs: unify charter with .dev-docs, archive pencil-platform-charter.md
- docs(arch-review): align architecture review documents
- docs(arch-review): define PARP and continuity boundaries
- docs(agent-core): align loop framework capabilities
- docs(arch-review): add Phase 2 synthesis and Phase 3a top-level decisions
- docs(self-awareness): extension telemetry smoke test + operating guide
- docs(diagnosis): SOP v4 — single rolling branch + Review Agent SOP
- docs(wiki): restructure as bilingual directory with en/zh-CN pages
- docs(diagnosis): migrate runs out of gitignored docs/issues into tracked .dev-docs/
- docs(diagnosis,arch-review): agent-driven SOP + architecture review handbook
- docs(charter): note that sync-notification automation is live
- docs(recap): add Recap扩展.md design record (-f past .gitignore)
- docs: charter — make nanoPencil the canonical source-of-truth for ecosystem
- docs: propose RemoteToolTransport SDK contract (gateway v0.2 M-tools-2)
- docs: v2.4 — P0.5 与 P1 落地，§10.4 路线表打 ✅、§10.5 补 P1 行为变化
- docs: v2.3 — Agent 三种形态分类（SuperAgent/Derived/Custom）+ P0–P5 演进路线
- docs: add project structure and build optimization plan
- docs: add multi-agent local file system design spec
- docs: add startup performance optimization plan
- docs(eval): add evaluation framework
- docs(sal): sync P2 eval/types.ts description with tool_trace event type
- docs: polish 1.13.4 changelog and SAL Warp compatibility notes
- docs(extensions): refresh CLAUDE maps for defaults and optional paths
- docs: update CHANGELOG for v1.13.1 and v1.13.2
- docs: enrich P2 CLAUDE.md entries; inject Soul traits into presence prompts
- docs(changelog): update for recent changes
- docs(package-manager): correct JSDoc for npmNeedsUpdate after startup optimization
- docs(sal): add worktree-based experiment evaluation guide
- docs(sal): consolidate outline and prune legacy docs
- docs: merge AGENT.md into AGENTS.md, remove duplicate file
- docs(changelog): add release notes for v1.11.41
- docs: attribute repo guidance to @o-pencil-agent; add git msg filter helper
- docs(experiment): add SAL experiment results report
- docs(test): add SAL experiment template
- docs(test): add SAL experiment template
- docs(dip): migrate AGENT.md files to WHO/FROM/TO/HERE format
- docs(dip): migrate CLAUDE.md files to WHO/FROM/TO/HERE format
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs(changelog): add v1.11.39 release notes
- docs(changelog): add v1.11.39 release notes
- docs(memory): add cognitive map and SAL experiment drafts
- docs(memory): add cognitive map and SAL experiment drafts
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(claude): expand CLAUDE.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation
- docs(dip): add P3 file headers and layered CLAUDE.md navigation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits
- docs(agents): require English for code strings and commits

### Maintenance
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries
- chore(release): 2.0.0-beta.0
- chore(runtime): drop unused modelsAreEqual import after model extraction
- chore(tsconfig): map @pencil-agent/{ai,agent-core,tui} to core/lib src
- chore(p3.4): sync lockfile
- chore(p0): baseline collection script + finalize P0 placement decisions
- chore(release): 1.14.6
- chore(release): 1.14.5
- chore(ai): refresh generated model catalog
- chore(release): 1.14.4
- chore(ai): refresh generated model catalog
- chore(release): 1.14.3
- chore(ai): refresh generated model catalog
- chore: normalize npm package metadata
- chore(ai): refresh generated model catalog
- chore(dev-docs): bootstrap maintainer handbook and self-diagnosis scaffold
- chore(dip): verify AGENT maps in CI
- chore: add development and audit scripts
- chore: update .gitignore to exclude .history and .npmrc
- chore: remove legacy memory-experiments directory
- chore(ai): update generated models
- chore(release): 1.13.12
- chore: ignore project-local .nanopencil workspace
- chore: ignore Python bytecode and __pycache__
- chore: update grub state
- chore: update generated model list (kimi-k2.6, gemini context fix)
- chore(ai): regenerate models catalog
- chore: bump version to 1.12.0 - add Plan Mode extension
- chore(models): add MiniMax-M2.7 and Qwen3.5 Plus models
- chore: update changelog for v1.11.45 release
- chore: update changelog for release
- chore: update gitignore for AI agent configs and fix monorepo build scripts
- chore: gitignore .mcp.json (may contain API keys)
- chore(release): 1.11.44
- chore: changelog 1.11.44, gitignore memory-experiments
- chore(ai): remove canvas devDependency for Windows installs
- chore(release): 1.11.43
- chore(ai): sync generated model metadata after release build
- chore(release): 1.11.41
- chore: add experiment memory data to main branch
- chore(changelog): regenerate before release
- chore(changelog): regenerate before release
- chore: add SAL experiment output files
- chore: add SAL experiment output files
- chore(release): v1.11.39
- chore(release): v1.11.39
- chore(release): v1.11.38
- chore(release): v1.11.38
- chore(models): update generated model catalog
- chore(models): update generated model catalog
- chore: remove old /agent team extension
- chore: remove old /agent team extension
- chore(release): 1.11.35
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): publish v1.11.18
- chore(release): v1.11.17
- chore(release): v1.11.17
- chore(release): prepare 1.11.16 changelog
- chore(release): prepare 1.11.16 changelog
- chore(release): prepare 1.11.15 changelog
- chore(release): prepare 1.11.15 changelog
- chore(release): publish 1.11.15
- chore(release): publish 1.11.15
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5
- chore(release): publish 1.11.5


## [1.2.20] - 2026-08-22

### Added
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(trace): include tool inputs in run traces
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.19
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.19] - 2026-08-22

### Added
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: prepare for 1.2.19 release
- chore(release): 1.2.18
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.18] - 2026-08-22

### Added
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(print): remove tokensave transcript dependency
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.17] - 2026-08-22

### Added
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(eval): restore PawBench evidence surfaces
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.16] - 2026-08-21

### Added
- feat(models): add qwen3.8 max to ali token plan
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.15] - 2026-08-14

### Added
- feat(evolution): activate proposals automatically
- feat(tui): show cache hit rate percentage
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): complete residual rollup tasks in panel
- fix(sal): bound workspace terrain scans
- fix(cli): handle closed output pipes
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning): refine prototype metaphor notes
- docs(learning): annotate prototype tui entry
- docs(learning): annotate prototype tool layer
- docs(learning): capture agent loop annotations
- docs(learning): add phase one loop prototype notes
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(repo): keep learning prototypes local
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.14] - 2026-08-12

### Fixed
- fix(sal): bound workspace terrain scans so oversized directories degrade to a partial index instead of exhausting the Node.js heap
- fix(sal): filter non-source files before stat collection and cap P2/P3 header reads
- fix(sal): stop background terrain work after five seconds and keep the partial index usable
- fix(sal): refuse broad filesystem and home-directory roots that are not valid code workspaces

## [1.2.13] - 2026-08-12

### Fixed
- fix(cli): exit cleanly when stdout or stderr consumers disconnect

## [1.2.12] - 2026-08-12

### Added
- feat(evolution): expand controlled self-development assets
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.11] - 2026-08-11

### Added
- feat(evolution): default-enable controlled self-evolution
- feat(sdk): expose evolution extension factories via @catui/agent/extensions
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.10] - 2026-08-09

### Added
- feat(evolution): add controlled self-evolution harness
- feat(catpaw): vendor UI/UX design craft skill as catpaw extension
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(release): align generated model fallbacks
- fix(bash-tool): disable Layer 2 pre-execution approval by default (#11)
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(simplify): modular architecture with caching and concurrency
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(architecture): add pi migration survey
- docs(evolution): align optional evolution module map
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.9
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.9] - 2026-08-09

### Added
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(session): stream history metadata with bounded concurrency and bounded search indexes to prevent heap exhaustion on large session stores
- fix(tools): validate provider-facing MCP tool names independently of the synthetic `functions.` namespace prefix
- fix(runtime): prevent builtin skill tool collision (#9)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 1.2.8
- chore(release): 1.2.7
- chore: ignore local worktrees
- chore(release): 1.2.6
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.8] - 2026-08-09

### Fixed
- fix(runtime): prevent the default discipline and Skill extensions from colliding on `functions.skill` during startup

## [1.2.7] - 2026-08-09

### Added
- feat(evolution): add guarded harness refinement
- feat(evolution): verify and approve candidates
- feat(evolution): load promoted declarative resources
- feat(evolution): add controlled refine workflow
- feat(evolution): enforce candidate evidence gates
- feat(evolution): add versioned atomic store
- feat(evolution): validate declarative candidates

### Fixed
- fix(bash-tool): disable Layer 2 pre-execution approval by default (opt-in via settings.bashApproval)
- fix(evolution): reject leaf symlinks and credential variants
- fix(evolution): close review security findings
- fix(evolution): harden activation boundaries
- fix(evolution): preserve safe skill reloads
- fix(evolution): require promotion evidence

### Documentation
- docs(evolution): record security review closure
- docs(harness): plan self-evolution delivery
- docs(harness): design controlled self-evolution

## [1.2.6] - 2026-08-07

### Added
- feat(harness): complete traced tool replay
- feat(harness): add deterministic eval regression gate
- feat(runtime): persist run traces as secure jsonl
- feat(harness): trace agent loop lifecycles
- feat(harness): add deterministic trace replay
- feat(harness): add redacted trace recorder
- feat(harness): add versioned run trace protocol
- feat(harness): add policy progress and approval controls
- feat(bash-approval): wire main.ts + sdk.ts to expose Layer 2 CLI approval client
- feat(bash-tool): Layer 2 pre-execution approval gate (TUI selector + spawn hook + 60s fail-closed)
- feat(bash-tool): add Layer 2 dangerous command pattern recognition
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(release): align simplify fallback models with generated catalog
- fix(ci): build publishable workspace packages
- fix(ci): synchronize workspace lockfile
- fix(harness): make approval resume fail closed
- fix(ui): make built-in provider API keys reachable from provider selector
- fix(bash-tool): keep stdin pipe with 30s grace timer for interactive commands
- fix(models): align dashscope glm-4.7 context window to 169984
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(tools): add transactional collision registry
- refactor(token-save): fold stream filtering into runner and entry
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(harness): plan trace replay and eval implementation
- docs(harness): specify run trace replay and eval
- docs(harness): design policy progress and checkpoint runtime
- docs(adr): reopen bash-stdin-pipe-decision + draft pre-execution approval ADR
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(models): sync regenerated model catalog snapshot
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.5] - 2026-07-01

### Added
- feat(persona-sage): integrate grilling skill (forked from mattpocock/skills, rewired for Sage)
- feat(persona): add Sage persona — slow thinker, pairs with vex
- feat(persona): drop "assistant" self-description, add Self-Awareness contract to non-pencil personas
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.4] - 2026-07-01

### Added
- feat(persona): expand Aria self-awareness section
- feat(mcp): warmup hint CustomMessage after MCP tools load
- feat(prompt): MCP Tools Awareness paragraph + Project Context guard
- feat(mcp): schema-driven scenario inference
- feat(mcp): server-level scenario vocabulary
- feat(mcp): scenario-enriched tool descriptions
- feat(plan): soft-exit plan mode on agent abort
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(token-save): passthrough shell builtins + rewrite recovery paths on migration
- fix(mem): clear status after memory refresh completes
- fix(tui): simplify plan mode banner and align spinners
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs: CHANGELOG entry for token-save bug fixes
- docs(mcp): awareness guide + CHANGELOG + test:mcp script
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(token-save): one-shot history path repair script
- chore(gitignore): exclude .grub harness state
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [Unreleased]

### Added
- feat(mcp): per-tool scenario phrases in MCP tool descriptions (`createMCPTool` now emits a `guidance` field plus a scenario-enriched `description` suffix, drawing from a per-server hint map and a schema-driven inference pass)
- feat(mcp): system-prompt "MCP Tools Awareness" paragraph (auto-injected by `buildSystemPrompt` when at least one `mcp_*` tool is active; ≤800 chars even with 20+ tools)
- feat(mcp): warmup-time MCP capabilities hint (`buildMcpCapabilitiesHint` writes a hidden CustomMessage into the session after MCP tools finish loading, so the LLM sees the full roster at the start of every turn)

### Removed
- refactor(mcp): drop the `mcp-suggest` builtin extension, its `/mcp:suggest status|on|off` slash command, and its per-turn keyword matcher. Layer 1 (scenario-enriched `description`) + Layer 3 (warmup hint) already cover the same ground at lower prompt cost and without the default-off opt-in UX confusion

### Fixed
- fix(token-save): `cd` / `pwd` / `export` / `unset` / `shopt` / `alias` / `which` / etc. no longer go through the filter pipeline. They produce empty or session-only stdout, so the filter was running for nothing and writing ~280 `mode=filtered savedTokens=0` history records in a typical session that diluted `/tokensave summary`. Both `planCommand` (rewrite.ts) and `classifyCommand` (filters.ts) now short-circuit these shell builtins to `passthrough` via the new `no-output-builtins.ts` shared helper
- fix(token-save): `migrateLegacyTokenSave` now also rewrites `rawRecoveryPath` fields inside `history.jsonl` after moving raw recovery files. The earlier one-shot migration renamed files but left history entries pointing at the empty legacy directory, so agent footer links for migrated records hit ENOENT and the user could not see the full underlying output. The same one-shot fix-up script lives at `scripts/fix-token-save-history-paths.mjs` for projects whose marker file was already written before this fix landed

### Tests
- test(token-save): 34 cases in `test/token-save-routing.test.ts` covering `NO_OUTPUT_BUILTINS` membership, `planCommand` routing for cd/pwd/export/echo/git/npm/pytest/rg, `classifyCommand` agreeing with `planCommand` on routing, and the disabled-by-env / heredoc / write-redirection guards still passthrough

### Documentation
- docs(mcp-awareness): new `docs/mcp-awareness.md` describing the four-layer nudge (description / system-prompt paragraph / warmup hint / per-turn hint), the corresponding code owners, and the test coverage matrix

### Tests
- test(mcp): 21 cases in `test/mcp-tool-description.test.ts` (description / guidance format, schema inference, server-hint fallback)
- test(mcp): 13 cases in `test/mcp-hint-injection.test.ts` (hint builder shape + end-to-end pipeline through `convertToLlm`)
- test(prompt): 8 cases in `test/system-prompt.test.ts` (regression guard for the Project Context block in the main template; covers the case where the block was once silently removed leaving only the customPrompt branch with the injection)
- test(token-save): 34 cases in `test/token-save-routing.test.ts` (no-output shell builtin short-circuit + planCommand/classifyCommand routing agreement)

---

## [1.2.3] - 2026-06-29

### Added
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(install): restore executable bit on dist/cli.js after build and on install
- fix(tui): render full UI on first frame
- fix(update): use template literal so latestVersion interpolates
- fix(tui): refresh pending-queue display when a queued message starts
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(skills): clarify skill priority order in prompt
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: sync regenerated model catalog + npm install postinstall hook
- chore(models): sync model catalog snapshot
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.2] - 2026-06-22

### Added
- feat(persona): add Aria, a GPT-4o-flavored universal companion
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loop): move durable cron state from project .claude/ to agent dir
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(token-save): move runtime data out of project tree
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(models): sync generated catalog after release
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.1] - 2026-06-21

### Added
- feat(persona): add lucy frontend specialist persona
- feat(next-step): default-on builtin extension for post-task suggestion rule
- feat(grub): show run summary and recap on completion
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): suppress completed task panel resurrection
- fix(tui): eliminate task panel flicker after completion
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(persona): refine lucy tone with occasional question-mark pause
- chore(models): regenerate known-models catalog post-1.2.0
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.2.0] - 2026-06-21

### Added
- feat(presence): persona-locked identity + layered persona/global memory
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): stabilize task panel spinner rendering
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(models): regenerate known-models catalog post-1.1.16
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.16] - 2026-06-21

### Added
- feat(grub): raise default iteration limit from 25 to 99
- feat(interactive): user query dedupe + @-mention context reaches main loop
- feat(model): custom provider context window + max output overrides
- feat(models): add minimax m3 to coding plan defaults
- feat(interactive): migrate footer + transcript components through NextLegacy
- feat(tui): add NextBox/NextText/NextLegacy + legacy adapter bridge
- feat(input): @-mention file references in user input
- feat(task): per-session task list isolation + cross-terminal live updates
- feat(grub): terminal snapshot shows passing/pending IDs, JSON errors get context
- feat(runtime): circuit breaker for auto-compaction failures
- feat(sub-agent): wire shared InProcessSubAgentBackend with real SendMessage
- feat(mcp): complete SSE transport implementation
- feat(mcp): add SSESession interface and connection state to MCPClient
- feat(mcp): add sseUrl field to MCPServerConfig
- feat(prompt): absorb Fable 5 prompt improvements
- feat(discipline): absorb 3 new skills + enhance debugging and TDD
- feat(discipline): add interview skill for structured decision interrogation
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loader): CatuiLoader tip timeout leak + initial-frame render dedup
- fix(tui): hardware cursor tracking, force render, paste buffer, select-list no-match truncation
- fix(editor): narrow full-width cursor no longer overflows; bracket-paste recovery
- fix: recurring cron tasks firing immediately on startup when overdue
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(discipline): consolidate skills, remove redundancy, add cross-references
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(codex-goal-vs-grub): reflect grub 99-iteration default
- docs: design docs + external catui docs review
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(gitignore): exclude token-save runtime cache from version control
- chore(dev-loop): add verification loop tooling
- chore(verify-package-boundary): resolve internal libs via execFileSync
- chore(prompt): drop hard-coded creator identity from default opening
- chore: v1.1.15 — PawBench prompt optimizations, overthinking guard, soul dedup
- chore: v1.1.14 — persona switch fix, skill validation, slash shortcuts
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.14] - 2026-06-16

### Added
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix: persona switch failure and skill name mismatch warnings
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.13] - 2026-06-16

### Added
- feat(prompt): absorb Codex prompt improvements
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: enable working trace by default
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.12] - 2026-06-16

### Added
- feat(update): silent background auto-update every 30 minutes
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): never crash on an over-width rendered line at narrow widths
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(learning-framework): add reusable "learn-a-codebase" framework + catui course pack
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.11] - 2026-06-16

### Added
- feat(prompt): absorb Claude Code system prompt into Catui
- feat(update): auto-download and restart on new version detected
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: add dev-loop handoff script and update dev-docs
- chore: v1.1.10 — session listing, session_state_changed event, stats getters
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.10] - 2026-06-14

### Added
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(v1.1.10): replace nanoPencil with catui in docs, add dev-loop infra
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.10] - 2026-06-14

### Added
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: bump version to 1.1.9
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.9] - 2026-06-14

### Added
- feat(v1.1.8): session listing API, session_state_changed event, stats getters
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.8] - 2026-06-14

### Added
- feat(v1.1.7): expose settings API on AgentSession for GUI consumption
- feat(v1.1.6): align remaining CC tools, session tag API, and new extensions
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(loop): replace "Claude" with generic terms in cron tool descriptions
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.7] - 2026-06-14

### Added
- feat(sdk): expose 42 settings getter/setter methods on AgentSession for GUI consumption
- feat(sdk): add CronCreate/CronDelete/CronList and TeamCreate/TeamDelete tool mappings
- feat(sdk): session tag API (tagSession/getSessionTags)

## [1.1.6] - 2026-06-14

### Added
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.6] - 2026-06-14

### Added
- feat(tools): add CronCreate/CronDelete/CronList to OAuth tool mapping (loop extension already implements)
- feat(tools): add TeamCreate/TeamDelete LLM-callable tools wrapping TeamRuntime
- feat(session): add TagEntry type and tagSession/getSessionTags API
- feat(tools): add NotebookEdit tool for Jupyter notebook cell editing
- feat(tools): add Skill tool for LLM-callable skill invocation
- feat(tools): add KillShell alias and background bash process kill to TaskStop
- feat(tools): enhance TaskOutput to support background bash task output with blocking

## [1.1.5] - 2026-06-14

### Added
- feat(sdk): systemPrompt object format and thinkingBudgets option
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.4] - 2026-06-14

### Added
- feat(sdk): tool parameter field name compatibility and persona injection priority
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.3] - 2026-06-14

### Added
- feat(sdk): sdk:mcp_ready enrichment, parentToolCallId, and new session options
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.2
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.2] - 2026-06-14

### Added
- feat(sdk): streaming tool input, structuredPatch, and sub-agent event details
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.1
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.1] - 2026-06-13

### Added
- feat(sdk): add permissionMode option for plan mode
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.1.0
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [1.1.0] - 2026-06-13

### Added
- feat(sdk): align with anthropic-sdk for GUI consumption
- feat: bundle preset personas, add qwen3.7-plus to dashscope-coding
- feat(tui): replace welcome banner ASCII art
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(tui): restore startup cats banner
- fix(goal): guard debug filesystem writes
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @pencil-agent/protocol (Phase B sample)
- refactor(protocol): rename @pencil-agent/extension-sdk → @pencil-agent/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @pencil-agent/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): bump catui-agent to 1.0.0
- chore(release): publish catui-agent packages
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [2.0.3] - 2026-06-13

### Fixed
- fix(goal): guard debug filesystem writes


## [2.0.2] - 2026-06-13

### Added
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(config): mkdir -p before writing models.json (defensive, fresh-install safety)
- fix(interactive): debug logging must never crash on a fresh install (P0, 2.0.0)
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @catui/protocol (Phase B sample)
- refactor(protocol): rename @catui/extension-sdk → @catui/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @catui/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 2.0.0
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [2.0.1] - 2026-06-13

### Added
- feat(sdk): `mcpConfigPath` option — load MCP config from external path (e.g. ~/.claude.json)
- feat(sdk): `additionalSkillPaths` option — extra skill search directories without symlink
- feat(sdk): `additionalAgentDirs` option — extra AGENT.md/CLAUDE.md search directories
- feat(sdk): `debugLevel` option + structured debug events (`session.subscribe` debug channel)
- feat(goal): stronger continuation/completion/blocked audit prompts, higher limits (10/30)
- fix(goal): timer shows sub-second precision (0.1s granularity)
- fix(persona): always set all 4 env vars on persona load, force reload session

### Changed
- goal status bar tick rate: 200ms (was 1000ms)
- continuation limits: 10 consecutive / 30 total (was 5 / 15)

---

## [2.0.0] - 2026-06-12

### Added
- feat(goal): strengthen continuation prompts and raise limits
- feat(p8)!: narrow public SDK surface
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(protocol): re-export extension flag types
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add extension flag contract
- refactor(protocol): add hook event vocabulary
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @catui/protocol (Phase B sample)
- refactor(protocol): rename @catui/extension-sdk → @catui/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(protocol): update README with usage examples and API docs
- docs(p8): record protocol candidate deferrals
- docs(conventions): type/protocol placement rule + rename extension-sdk → @catui/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 2.0.0-beta.10
- chore(release): 2.0.0-beta.9
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries

## [2.0.0-beta.9] - 2026-06-12

### Added
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @catui/protocol (Phase B sample)
- refactor(protocol): rename @catui/extension-sdk → @catui/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(conventions): type/protocol placement rule + rename extension-sdk → @catui/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [2.0.0-beta.8] - 2026-06-12

### Added
- feat(goal): pull-model continuation + clean terminal stop
- feat: extension clearFollowUpQueue API, persona startup env fix, remove streaming preview
- feat(tui): persistent task status panel and streaming output preview
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix: ai subpath aliases, plan shortcut conflict, persona switch without fork
- fix: cat message carousel 3s interval, persona env on startup
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(protocol): add command contract slice
- refactor(protocol): consolidate ExtensionFlag into @catui/protocol (Phase B sample)
- refactor(protocol): rename @catui/extension-sdk → @catui/protocol (Phase B B0)
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs(conventions): type/protocol placement rule + rename extension-sdk → @catui/protocol
- docs(p8): add executable P8 scope — per-symbol export matrix + migration
- docs(p7): close the size line — record BR02 measured/kept-bundled
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(workflow): verify:all rebuilds internal libs before tsc
- chore(release): 2.0.0-beta.8
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [2.0.0-beta.8] - 2026-06-11

### Added
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(persona): set NANO_PERSONA_DIR on startup for default persona
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore(release): 2.0.0-beta.7
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [2.0.0-beta.7] - 2026-06-11

### Added
- feat(persona): persona system hardening, presence style switching, slash command highlighting
- feat(models): add remote model discovery + fix loader accent bleed
- feat(models): remote model discovery with known-model fallback
- feat(ui): rate-limit cat working message rotation
- feat(ui): TUI debug logging, loader polish, and plan progress panel
- feat(plan): interview phase workflow and config
- feat(grub): blocked signal detection and task state improvements
- feat(models): auto-probe custom provider context window
- feat(tools): find sort by modified time
- feat(tools): grep output modes, multiline, and type filter
- feat(tools): bash background tasks and configurable timeout
- feat(tools): add PDF document support across type system and providers
- feat(ui): add Ctrl+K to reconfigure API key from model selector
- feat(models): add 13 models to Ali Token Plan provider
- feat(sub-agent): wire TUI panel with tree layout and braille spinner
- feat: CachedContainer render cache, notification queue, presence/goal/soul enhancements
- feat(tools): add renderCall/renderResult to task, plan, goal, ask-user-question tools
- feat(link-world): expand MCP bridge — WebFetch, WebSearch, LSP integration
- feat(plan): enhance plan mode — ExitPlanMode tool, workflow prompts, context cleanup
- feat(lsp): add LSP client extension — goToDefinition, findReferences, hover
- feat(insights): add session insights engine with HTML report generation
- feat(ask-user-question): add interactive question dialog extension
- feat(goal): add /goal long-running task extension — controller, store, prompts
- feat(loop): 1:1 port CC cron/loop system — parser, tasks, scheduler, lock, tools
- feat(task): add TaskCreate/Get/Update/List/Stop/Output + ToolSearch extension
- feat(teach): add guided knowledge teaching extension

### Fixed
- fix(ui): shorten cat working messages to single words
- fix(ui): declare missing highlightInput property on CustomEditor
- fix(models): type discovery API response
- fix(goal): update timer format assertions for 0.1s precision
- fix(ui): wire promptForProviderApiKey in ProviderConfigPort
- fix(goal): prevent infinite continuation loop and improve TUI feedback
- fix(sub-agent): break agent-registry import cycle + repair SendMessage tool
- fix(dip): list send-message-tool.ts in core/sub-agent AGENT.md
- fix(sub-agent): improve MCP availability check + add SendMessage tool + custom agent loading
- fix(dip): add missing P3 headers to insights/loop extensions + list file-state-cache
- fix(grub): port auto-sanitize initializer hygiene from main (0eea985)
- fix(release): loosen mem-core extension sdk shim
- fix(release): make mem-core publish build self-contained
- fix(release): require republished mem-core for beta.5
- fix(release): add default exports for bundled internal libs
- fix(release): bundle internal runtime libs for beta.3
- fix(build): resolve extension sdk workspace types

### Changed
- refactor(docs): split shipped user manuals from internal dev docs; scaffold feature-skill manuals
- refactor(tools): improve edit/read/write tools + add file state cache
- refactor(sub-agent): port CC agent architecture — definitions, registry, filtering, safety

### Performance
- perf(build): minify shipped JS per-file (esbuild transform, no bundle) — BR04
- perf(build): strip embedded runtime-lib .d.ts/.map from the published tarball
- perf(startup): load MCP off the critical path + parallel/incremental build:deps

### Documentation
- docs: add design docs for goal, loop refactor, and plan mode
- docs: add CC architecture analysis — agent design, TUI design, goal comparison
- docs: update AGENT.md files and add architecture review notes
- docs(agents): make feature-workflow MANDATORY in root project instructions
- docs(arch-review): archive/triage the review corpus (#4)
- docs(workflow): add layer-placement decision + per-layer MUST/CAN/MUST-NOT
- docs(workflow): graduate feature workflow into canonical .dev-docs/feature-workflow.md
- docs(refactor): summarize outcomes and feature workflow
- docs(signoff): record sign-off + cutover; honestly mark P7/P8 incomplete
- docs(signoff): fill S-1 through S-6 acceptance results
- docs(p8): review sdk surface boundaries
- docs(signoff): add readiness runbook
- docs(p7): close bundle redesign review
- docs(p7): defer esbuild bundling
- docs(p7): gate model metadata chunking
- docs(p7): review browser extension packaging
- docs(p7): review bundle redesign boundary
- docs(ledger): update D5 — fix via publishing first-party packages (beta.2)

### Maintenance
- chore: fix DIP header for discovery-cache test
- chore: fix DIP headers and AGENT.md member lists for new files
- chore(models): add generated known-models metadata
- chore(workflow): add pre-push gate so workflow checks run before code leaves the machine
- chore: remove local review docs from tracking (already in .gitignore)
- chore: register new extensions, update deps, add config module
- chore: remove deprecated interview extension
- chore(dip): remove CLAUDE.md duplicates, keep AGENT.md as canonical P2
- chore(p7): guard package boundaries


## [2.0.0-beta.6] - 2026-06-05

### Fixed
- fix(packaging): `mem-core` publish builds could fail before publish when the local workspace link
  for `@catui/extension-sdk` was absent. `mem-core` now carries a type-only build shim for the
  SDK contract while still declaring `extension-sdk` as its peer dependency; publish `mem-core@1.1.2`
  before this host beta.

## [2.0.0-beta.5] - 2026-06-05

### Fixed
- fix(packaging): beta.4 still loaded the published `@catui/mem-core@1.1.0`, whose npm
  tarball is missing at least `dist/config.js` even though the repository build output contains it.
  `mem-core` must be republished as `1.1.1`, then the host beta depends on `^1.1.1` so extension
  loading resolves to the corrected public package.

## [2.0.0-beta.4] - 2026-06-05

### Fixed
- fix(packaging): beta.3 bundled the private internal runtime libraries, but extension loading still
  failed because the loader resolves aliases through `require.resolve()`. The bundled
  `@catui/ai` package exports now include `default` conditions that point at the ESM entry
  files, allowing both ESM imports and loader resolution to find the same internal package.

## [2.0.0-beta.3] - 2026-06-05

### Fixed
- fix(packaging): beta.2 installed but failed at runtime because compiled host files still import
  private internal libraries by package name (`@catui/ai`, `@catui/agent-core`,
  `@catui/tui`). These are not public runtime dependencies in candidate D; they are now copied
  into `dist/node_modules/@catui/*` during the host build so Node can resolve them from the
  published tarball. Public first-party packages (`extension-sdk`, `mem-core`, `soul-core`) continue
  to resolve from npm.

## [2.0.0-beta.2] - 2026-06-05

### Fixed
- fix(packaging): `npm install` of beta.1 still 404'd on `@catui/soul-core` (and would warn on
  `@catui/extension-sdk` via mem-core's peer). These are first-party packages that simply had
  not been published to npm yet. The complete fix publishes them as the standalone packages they are
  (matching `@catui/mem-core`, already on npm) and restores all three as normal `dependencies`
  of the host — no reference rewrite. Install `beta.2`; `beta.0`/`beta.1` are unusable.
  - Required publish: `@catui/soul-core@0.1.0`, `@catui/extension-sdk@0.1.0`.

## [2.0.0-beta.1] - 2026-06-05

### Fixed
- fix(packaging): `npm install` of the beta failed with a 404 for
  `@catui/extension-sdk`. That package is an internal workspace package used only for
  **types** in the host (`import type` only — erased at runtime) and is not published to npm. It was
  incorrectly listed in `dependencies`, so installs tried to fetch it from the registry. Moved to
  `devDependencies` (the host has no runtime dependency on it). `beta.0` is unusable; install `beta.1`.

## [2.0.0-beta.0] - 2026-06-05

> **Beta of a large internal architecture refactor.** This release decomposes the two biggest
> "god files" (the runtime session manager and the interactive TUI) into focused, single-owner
> modules, and makes startup pay only for what you use. Public SDK API is unchanged; one user-facing
> default changes (browser is now opt-in — see Changed). **Behavior parity has not yet been formally
> validated end-to-end** — please report any regression. Installed only via `npm i catui@beta`.

### Changed
- **Browser automation is now opt-in (behavior change).** The browser harness no longer auto-loads
  by default. A lightweight `/browser` command remains and explains how to enable it. Re-enable the
  full extension with `--extension extensions/builtin/browser` or by adding it to your config
  `extensions:` list. (Privacy/terminal-first charter intact; browser stays a user-initiated capability.)
- refactor(runtime): split the AgentSession god file into model / tool-runtime / session-tree
  controllers behind a stable `AgentSession` facade (public API unchanged).
- refactor(interactive): split `interactive-mode.ts` into 12 single-owner controllers
  (image pipeline, self-update, extension UI hosts, model/auth/tree/settings overlays, slash
  dispatcher, input submit, interrupt, stream render) + a consolidated UI state holder.

### Performance
- perf(startup): CLI cold start is substantially faster — only the selected mode and the
  first-used provider load at boot (interactive TUI and unused provider runtimes are no longer
  eagerly imported on `--print`/`--rpc`/`--list-models`). Measured ~60–75% faster boot on
  `--list-models` versus the pre-refactor entry path.
- perf(ai): provider runtimes load lazily on first use by `model.api`; `stream()` stays a
  synchronous EventStream return and token accounting/model availability are unchanged.

### Added
- feat(ai): explicit `@catui/ai/*` subpath exports (`/types`, `/schema`, `/events`,
  `/models`, `/registry`, `/stream`, `/oauth`) alongside the unchanged root export, for lighter
  type-only and capability-scoped imports.

### Fixed
- fix(packaging): built-in extension runtime assets (including the ~1.6 MB browser harness
  workspace) are now correctly copied into `dist/` and published. A path-alignment regression had
  been silently skipping them, so prior packages could ship an incomplete browser harness.

### Documentation
- docs(arch-review): add `REFACTOR-LEDGER.md` — a living summary of what was designed, solved,
  found, and still open across the refactor.

### Known limitations (beta)
- Full provider behavior smoke matrix, all-mode end-to-end validation, and the cross-branch
  sign-off (functional-parity diff, user-state compatibility) are still pending. Treat this build
  as a functional-test beta, not a stability release.
- Install/package size has not decreased in this beta (browser assets still ship); a follow-up
  slice may move browser to a separate optional package.


## [1.14.6] - 2026-05-28

### Fixed
- fix(agent-core): abort pending follow-up checks
- fix(agent-core): abort pending stop hooks
- fix(agent-core): abort pending initial steering
- fix(agent-core): abort pending request preparation
- fix(agent-core): abort pending stream creation
- fix(agent-core): reject empty stream completions
- fix(agent-core): trust final stream events
- fix(agent-core): recover custom stream failures
- fix(agent-core): abort hung custom streams
- fix(ai): retry stream iterator failures
- fix(ai): abort hung provider streams
- fix(ai): abort retry backoff promptly

### Changed
- refactor(agent-core): centralize aborted loop finalization

### Documentation
- docs(arch-review): align architecture review documents


## [1.14.5] - 2026-05-28

### Added
- feat(status): show loop transition history
- feat(agent-core): record loop transition history
- feat(status): show loop policy in status
- feat(agent-core): report loop policy in results
- feat(cli): expose tool result budget control
- feat(cli): expose recovery loop controls
- feat(print): add loop failure exit policies
- feat(cli): add output budget loop controls
- feat(cli): add loop control flags
- feat(print): expose loop result summaries
- feat(acp): show last loop result in session status
- feat(rpc): support loop policy updates
- feat(runtime): expose loop policy updates
- feat(rpc): expose last loop result in state
- feat(sal): record loop outcome in tool traces
- feat(tui): show last loop result in status
- feat(extensions): expose agent result events
- feat(agent-core): support runtime loop policy updates
- feat(agent-core): report limit transitions
- feat(agent-core): store last agent result
- feat(agent-core): expose loop policy options
- feat(agent-core): summarize standard loop tool batches
- feat(agent-core): bound standard tool result batches
- feat(agent-core): continue standard loop outputs
- feat(agent-core): recover standard loop model errors
- feat(agent-core): emit standard loop result telemetry
- feat(agent-core): add standard stop hook continuations
- feat(agent-core): align standard tool lifecycle
- feat(commands): describe model completions
- feat(commands): describe login completions

### Fixed
- fix(ai): retry empty stream completions
- fix(ai): recover stream factory failures
- fix(ai): honor eventless stream results
- fix(ai): emit retry abort stream errors
- fix(agent-core): finalize stream end results
- fix(agent-core): record standard follow-up transitions
- fix(agent-core): record standard tool-result transitions
- fix(ai): prune empty replay assistant messages
- fix(ai): ignore duplicate replay tool results
- fix(ai): drop orphan replay tool results
- fix(ai): close trailing replay tool calls
- fix(agent-core): close skipped limit tool calls
- fix(agent-core): prune recovered standard result messages
- fix(agent-core): prune recovered streaming result messages
- fix(agent-core): tombstone recovered streaming tool denials
- fix(runtime): prune recoverable retry error tails
- fix(ai): drop interrupted orphan tool results
- fix(print): require continuation transition for joined output
- fix(print): join automatic continuation output
- fix(agent-core): close interrupted tool calls
- fix(agent-core): retain loop transition history in state
- fix(print): emit loop result before error exit
- fix(agent-core): clear stale run results
- fix(tui): stabilize terminal render loop
- fix(commands): match language names
- fix(commands): match mcp server names
- fix(commands): match login provider names

### Documentation
- docs(agent-core): align loop framework capabilities
- docs(arch-review): add Phase 2 synthesis and Phase 3a top-level decisions
- docs(self-awareness): extension telemetry smoke test + operating guide
- docs(diagnosis): SOP v4 — single rolling branch + Review Agent SOP

### Maintenance
- chore(ai): refresh generated model catalog


## [1.14.4] - 2026-05-27

### Added
- feat(commands): describe persona completions
- feat(commands): describe agent loop choices
- feat(commands): clarify builtin argument hints
- feat(runtime): enable default tool result budget
- feat(commands): clarify loop completions
- feat(commands): clarify subagent hints
- feat(agent-core): cap aggregate tool results
- feat(commands): clarify team command hints
- feat(agent-core): strengthen structured adaptive loop
- feat(commands): describe diagnostic completions
- feat(commands): add optional command hints
- feat(commands): clarify interview command labels
- feat(commands): humanize sal command hints
- feat(commands): describe browser link completions
- feat(memory): personalize insights voice and language
- feat(diagnostics): add report issue completions
- feat(recap): add mode completions
- feat(figma): add command completions
- feat(memory): generate sectioned insights report
- feat(plan): add root action completions
- feat(security): add command completions
- feat(grub): add command completions
- feat(commands): pass argument completion context
- feat(core): P3 — ext_hook_events writer + per-hook sampling
- feat(core): P2 — ext_llm_calls writer + caller-context bus (idle-thinking detector)
- feat(core): P1 — ext_command_events writer + invokeCommand chokepoint
- feat(core): extract telemetry base layer (P0 of extension telemetry)
- feat(team): add command completions
- feat(subagent): add command completions
- feat(loop): add scheduler command completions
- feat(commands): restore thinking command

### Fixed
- fix(presence): preserve identity style preferences
- fix(tui): clamp viewport cursor rows
- fix(commands): preserve extension-backed completions
- fix(rpc): share slash command catalog metadata
- fix(commands): align debug and resources discovery

### Documentation
- docs(wiki): restructure as bilingual directory with en/zh-CN pages
- docs(diagnosis): migrate runs out of gitignored docs/issues into tracked .dev-docs/
- docs(diagnosis,arch-review): agent-driven SOP + architecture review handbook

### Maintenance
- chore(ai): refresh generated model catalog


## [1.14.3] - 2026-05-27

### Added
- feat(commands): complete current argument token
- feat(commands): improve command discoverability

### Fixed
- fix(tui): prevent render overflow regressions
- fix(commands): align extension command UX
- fix(debug): scope diagnostic prompt injection
- fix(ai): resolve TS2536 generic index error for TypeScript 5.9

### Changed
- refactor(extensions): split large runtime boundaries

### Maintenance
- chore(ai): refresh generated model catalog
- chore: normalize npm package metadata
- chore(ai): refresh generated model catalog


## [1.14.2] - 2026-05-26

### Added
- feat(discipline): add default workflow skills
- feat(wiki): add human-first llm wiki
- feat(extensions): recap M2 — Free path becomes default, Smart via --smart
- feat(extensions): recap M1 — on-demand ※ recap with cost-aware Smart synthesis
- feat(extensions): add completeSimpleWithUsage for cost-aware LLM calls
- feat: multi-agent infrastructure and auto-migration tool (N1-N12)
- feat: add loop adaptation and token saving
- feat: multi-agent infrastructure and migration tool (N1-N12)
- feat(ai): update generated model definitions and costs
- docs: 多 Agent 核心文档 v2.1 — 修正 callsite 数据 + 新增分工总览 + ws_id URL 归一化

### Fixed
- fix: stabilize extension quality gates
- fix(agent-core): update default model to available gemini-2.5-flash-lite
- fix(test): use non-adaptive sonnet variant for interleaved-thinking test
- fix(test): pass mock ExtensionContext to security-audit tool_call handler
- fix(test): align github-copilot test with current model registry
- fix(cron): unify durable task storage to agentDir instead of cwd
- fix(self-diagnosis): add shell:true to npx spawn so Windows can resolve npx.cmd
- fix(self-diagnosis): use pathToFileURL for cross-platform entry-point check
- fix(self-diagnosis): strip framework noise from output.md, record MCP-on-host gap
- fix(self-diagnosis): land variant via SAL whitelist, drop redundant PATCH, record gaps
- fix(tools): validate bash timeout
- fix(tools): validate search window inputs
- fix(tools): validate read window inputs
- fix(runtime): keep default write tools inside workspace
- fix(security): block dangerous tool calls before execution
- fix(team): use correct agent directory environment variable
- fix(idle-think): default to OFF and reset idle timer after exploration
- fix(workspace): unify browser/link-world workspace to global ~/.nanopencil/
- fix(diagnostics): include package version in issue reports
- fix(update): avoid shell args warning on windows
- fix(team): improve collaboration stream and browser packaging

### Changed
- refactor(grub): harden autonomous task runner
- refactor(interactive): consolidate ExtensionContext for shortcut handlers
- refactor(subagent): type runner model option
- refactor(subagent): use typed context model
- refactor(idle-think): use typed settings access
- refactor(soul): type persisted state hydration
- refactor(soul): type evolution reasoning deltas
- refactor(soul): type personality deltas
- refactor(ai): type aborted retry messages
- refactor(mem): type host extension events
- refactor(ai): type env provider lookup
- refactor(agent-dir): tighten metadata extension state
- refactor(cli): type warning interception
- refactor(agent-core): type proxy tool call state
- refactor(ai): type browser extension detection
- refactor(ai): type validation errors
- refactor(ai): type event stream completion
- refactor(ai): type string enum schema
- refactor(soul): type evolution updates
- refactor(subagent): use session message accessor
- refactor(workspace): type patch diff errors
- refactor(mem): type structural file scoring
- refactor(utils): type logger context
- refactor(session): guard session headers
- refactor(tools): type search tool errors
- refactor(tools): type caught tool errors
- refactor(runtime): type extension completions
- refactor(runtime): share slash command catalog
- refactor(runtime): isolate extension core bindings
- refactor(runtime): isolate default tool wiring

### Performance
- perf(cli,theme): defer main.ts and cli-highlight imports until needed

### Documentation
- docs(charter): note that sync-notification automation is live
- docs(recap): add Recap扩展.md design record (-f past .gitignore)
- docs: charter — make catui the canonical source-of-truth for ecosystem
- docs: propose RemoteToolTransport SDK contract (gateway v0.2 M-tools-2)
- docs: v2.4 — P0.5 与 P1 落地，§10.4 路线表打 ✅、§10.5 补 P1 行为变化
- docs: v2.3 — Agent 三种形态分类（SuperAgent/Derived/Custom）+ P0–P5 演进路线
- docs: add project structure and build optimization plan
- docs: add multi-agent local file system design spec

### Maintenance
- chore(dev-docs): bootstrap maintainer handbook and self-diagnosis scaffold
- chore(dip): verify AGENT maps in CI
- chore: add development and audit scripts
- chore: update .gitignore to exclude .history and .npmrc
- chore: remove legacy memory-experiments directory


## [1.14.1] - 2026-05-23

### Added
- feat(extensions): recap M2 — Free path becomes default, Smart via --smart
- feat(extensions): recap M1 — on-demand ※ recap with cost-aware Smart synthesis
- feat(extensions): add completeSimpleWithUsage for cost-aware LLM calls
- feat: multi-agent infrastructure and auto-migration tool (N1-N12)
- feat: add loop adaptation and token saving
- feat: multi-agent infrastructure and migration tool (N1-N12)
- feat(ai): update generated model definitions and costs
- docs: 多 Agent 核心文档 v2.1 — 修正 callsite 数据 + 新增分工总览 + ws_id URL 归一化

### Fixed
- fix(test): use non-adaptive sonnet variant for interleaved-thinking test
- fix(test): pass mock ExtensionContext to security-audit tool_call handler
- fix(test): align github-copilot test with current model registry
- fix(cron): unify durable task storage to agentDir instead of cwd
- fix(self-diagnosis): add shell:true to npx spawn so Windows can resolve npx.cmd
- fix(self-diagnosis): use pathToFileURL for cross-platform entry-point check
- fix(self-diagnosis): strip framework noise from output.md, record MCP-on-host gap
- fix(self-diagnosis): land variant via SAL whitelist, drop redundant PATCH, record gaps
- fix(tools): validate bash timeout
- fix(tools): validate search window inputs
- fix(tools): validate read window inputs
- fix(runtime): keep default write tools inside workspace
- fix(security): block dangerous tool calls before execution
- fix(team): use correct agent directory environment variable
- fix(idle-think): default to OFF and reset idle timer after exploration
- fix(workspace): unify browser/link-world workspace to global ~/.nanopencil/
- fix(diagnostics): include package version in issue reports
- fix(update): avoid shell args warning on windows
- fix(team): improve collaboration stream and browser packaging

### Changed
- refactor(interactive): consolidate ExtensionContext for shortcut handlers
- refactor(subagent): type runner model option
- refactor(subagent): use typed context model
- refactor(idle-think): use typed settings access
- refactor(soul): type persisted state hydration
- refactor(soul): type evolution reasoning deltas
- refactor(soul): type personality deltas
- refactor(ai): type aborted retry messages
- refactor(mem): type host extension events
- refactor(ai): type env provider lookup
- refactor(agent-dir): tighten metadata extension state
- refactor(cli): type warning interception
- refactor(agent-core): type proxy tool call state
- refactor(ai): type browser extension detection
- refactor(ai): type validation errors
- refactor(ai): type event stream completion
- refactor(ai): type string enum schema
- refactor(soul): type evolution updates
- refactor(subagent): use session message accessor
- refactor(workspace): type patch diff errors
- refactor(mem): type structural file scoring
- refactor(utils): type logger context
- refactor(session): guard session headers
- refactor(tools): type search tool errors
- refactor(tools): type caught tool errors
- refactor(runtime): type extension completions
- refactor(runtime): share slash command catalog
- refactor(runtime): isolate extension core bindings
- refactor(runtime): isolate default tool wiring

### Performance
- perf(cli,theme): defer main.ts and cli-highlight imports until needed

### Documentation
- docs(charter): note that sync-notification automation is live
- docs(recap): add Recap扩展.md design record (-f past .gitignore)
- docs: charter — make catui the canonical source-of-truth for ecosystem
- docs: propose RemoteToolTransport SDK contract (gateway v0.2 M-tools-2)
- docs: v2.4 — P0.5 与 P1 落地，§10.4 路线表打 ✅、§10.5 补 P1 行为变化
- docs: v2.3 — Agent 三种形态分类（SuperAgent/Derived/Custom）+ P0–P5 演进路线
- docs: add project structure and build optimization plan
- docs: add multi-agent local file system design spec

### Maintenance
- chore(dev-docs): bootstrap maintainer handbook and self-diagnosis scaffold
- chore(dip): verify AGENT maps in CI
- chore: add development and audit scripts
- chore: update .gitignore to exclude .history and .npmrc
- chore: remove legacy memory-experiments directory


## [1.14.0] - 2026-05-11

### Added
- **Multi-Agent Infrastructure**: Full support for `--agent <id>` to isolate configurations, sessions, and logs.
- **Auto-Migration Tool**: Automatic, safe migration from legacy `~/.nanopencil` to new `~/.pencils` layout on startup.
- **Agent Metadata**: Added `agent.json` support for rich agent identity management.
- **Isolated Security Audit**: Audit logs are now correctly scoped per-agent.

### Changed
- Rebranded default configuration directory to `~/.pencils/`.
- Enhanced `SessionManager` and `AuthStorage` with full `AgentDirContext` awareness.

### Fixed
- Fixed 401 errors caused by incorrect provider selection after migration.
- Resolved circular dependencies in configuration loading.

## [1.13.15] - 2026-05-07

### Added
- docs: 多 Agent 核心文档 v2.1 — 修正 callsite 数据 + 新增分工总览 + ws_id URL 归一化

### Fixed
- fix(idle-think): default to OFF and reset idle timer after exploration
- fix(workspace): unify browser/link-world workspace to global ~/.nanopencil/
- fix(diagnostics): include package version in issue reports
- fix(update): avoid shell args warning on windows
- fix(team): improve collaboration stream and browser packaging

### Performance
- perf(cli,theme): defer main.ts and cli-highlight imports until needed

### Documentation
- docs: add project structure and build optimization plan
- docs: add multi-agent local file system design spec

### Maintenance
- chore: remove legacy memory-experiments directory


## [1.13.14] - 2026-05-03

### Fixed
- fix(workspace): unify browser/link-world workspace to global ~/.nanopencil/
- fix(diagnostics): include package version in issue reports
- fix(update): avoid shell args warning on windows
- fix(team): improve collaboration stream and browser packaging


## [1.13.13] - 2026-05-02

### Added
- feat(team): add named agent workbench orchestration
- feat(interactive): animate welcome banner
- feat(providers): add Ali Cloud Token Plan team edition
- feat(interview): add grill mode
- feat(interview): add grill mode
- feat(perf): add startup benchmark infrastructure
- feat(link-world): gate web_search/web_fetch on agent-reach capabilities
- feat(extensions): add browser automation and link-world enhancements
- feat(mem-core): unify llm json parsing and throttle diagnostics

### Fixed
- fix(diagnostics): keep memory fallbacks silent
- fix: harden memory and team agent behavior
- fix(diagnostics): keep memory fallbacks silent

### Documentation
- docs: add startup performance optimization plan
- docs(eval): add evaluation framework

### Maintenance
- chore(ai): update generated models
- chore(release): 1.13.12
- chore: ignore project-local .nanopencil workspace
- chore: ignore Python bytecode and __pycache__


## [1.13.12] - 2026-05-02

### Added
- feat(interactive): animate welcome banner
- feat(providers): add Ali Cloud Token Plan team edition
- feat(interview): add grill mode
- feat(interview): add grill mode
- feat(perf): add startup benchmark infrastructure
- feat(link-world): gate web_search/web_fetch on agent-reach capabilities
- feat(extensions): add browser automation and link-world enhancements
- feat(mem-core): unify llm json parsing and throttle diagnostics
- feat(agent-core): add turn and tool-call limits to agent loop
- feat(diagnostics): wire issue auto-upload to shared SAL InsForge instance
- feat(diagnostics): unified reportDiagnostic + isDevRuntime helper
- feat(diagnostics,sal): silent auto-upload + on_conflict upserts
- feat(diagnostics): add extension-owned issue reporting

### Fixed
- fix(diagnostics): keep memory fallbacks silent
- fix: harden memory and team agent behavior
- fix(diagnostics): keep memory fallbacks silent
- fix(team): improve runtime status streaming and dashboard rendering
- fix(soul-core): atomic tmp+rename writes for concurrent SoulStore safety
- fix(soul-core): silence corrupted-JSON load failures via diagnostic bus
- fix(runtime,main): stronger MaxListeners silence + plug sleep() listener leak
- fix(runtime,main): plug abort-listener leak + silence MaxListeners noise
- fix(sdk): forward PencilAgent provider/model into createAgentSession
- fix(soul,diagnostics): silence Soul evolution console flood, gate auto-upload by severity
- fix(mem-core): route fallback noise through diagnostics
- fix(diagnostics): reduce non-fatal background noise

### Documentation
- docs: add startup performance optimization plan
- docs(eval): add evaluation framework

### Maintenance
- chore: ignore project-local .nanopencil workspace
- chore: ignore Python bytecode and __pycache__


## [1.13.11] - 2026-05-01

### Added
- feat(agent-core): add turn and tool-call limits to agent loop
- feat(diagnostics): wire issue auto-upload to shared SAL InsForge instance
- feat(diagnostics): unified reportDiagnostic + isDevRuntime helper
- feat(diagnostics,sal): silent auto-upload + on_conflict upserts
- feat(diagnostics): add extension-owned issue reporting
- feat(idle-think): add idle exploration extension with 3-phase architecture
- feat(team,grub,sub-agent): harness streaming, auto-team, grub locale
- feat(team): harness psyche presets dashboard and subagent hooks
- feat: show session resume hint on exit
- feat: add zai provider support with search and auto thinking level
- feat(sal): add legacy-schema fallback for tool_trace on PGRST204 drift
- feat(sal): add bounded tool trace analytics
- feat(update): add confirmation dialog before auto-update on startup
- feat(sal): avoid blocking startup with async eval maintenance
- feat(sal): add build metadata to eval runs

### Fixed
- fix(team): improve runtime status streaming and dashboard rendering
- fix(soul-core): atomic tmp+rename writes for concurrent SoulStore safety
- fix(soul-core): silence corrupted-JSON load failures via diagnostic bus
- fix(runtime,main): stronger MaxListeners silence + plug sleep() listener leak
- fix(runtime,main): plug abort-listener leak + silence MaxListeners noise
- fix(sdk): forward PencilAgent provider/model into createAgentSession
- fix(soul,diagnostics): silence Soul evolution console flood, gate auto-upload by severity
- fix(mem-core): route fallback noise through diagnostics
- fix(diagnostics): reduce non-fatal background noise
- fix(sal): harden eval reporting and gate ab sidecars
- fix(sal): disable stale cleanup by default

### Changed
- refactor(footer): extract renderContextProgressBar with clamp-safe handling

### Documentation
- docs(sal): sync P2 eval/types.ts description with tool_trace event type

### Maintenance
- chore: update grub state
- chore: update generated model list (kimi-k2.6, gemini context fix)


## [1.13.10] - 2026-04-27

### Added
- feat(diagnostics): wire issue auto-upload to shared SAL InsForge instance
- feat(diagnostics): unified reportDiagnostic + isDevRuntime helper
- feat(diagnostics,sal): silent auto-upload + on_conflict upserts
- feat(diagnostics): add extension-owned issue reporting
- feat(idle-think): add idle exploration extension with 3-phase architecture
- feat(team,grub,sub-agent): harness streaming, auto-team, grub locale
- feat(team): harness psyche presets dashboard and subagent hooks
- feat: show session resume hint on exit
- feat: add zai provider support with search and auto thinking level
- feat(sal): add legacy-schema fallback for tool_trace on PGRST204 drift

### Fixed
- fix(sdk): forward PencilAgent provider/model into createAgentSession
- fix(soul,diagnostics): silence Soul evolution console flood, gate auto-upload by severity
- fix(mem-core): route fallback noise through diagnostics
- fix(diagnostics): reduce non-fatal background noise
- fix(sal): harden eval reporting and gate ab sidecars

### Changed
- refactor(footer): extract renderContextProgressBar with clamp-safe handling

### Documentation
- docs(sal): sync P2 eval/types.ts description with tool_trace event type

### Maintenance
- chore: update grub state
- chore: update generated model list (kimi-k2.6, gemini context fix)


## [1.13.9] - 2026-04-26

### Added
- feat(idle-think): add idle exploration extension with 3-phase architecture
- feat(team,grub,sub-agent): harness streaming, auto-team, grub locale

### Maintenance
- chore: update grub state
- chore: update generated model list (kimi-k2.6, gemini context fix)


## [1.13.8] - 2026-04-26

### Added
- feat(team): harness psyche presets dashboard and subagent hooks
- feat: show session resume hint on exit
- feat: add zai provider support with search and auto thinking level
- feat(sal): add legacy-schema fallback for tool_trace on PGRST204 drift
- feat(sal): add bounded tool trace analytics
- feat(update): add confirmation dialog before auto-update on startup
- feat(sal): avoid blocking startup with async eval maintenance
- feat(sal): add build metadata to eval runs

### Fixed
- fix(sal): harden eval reporting and gate ab sidecars
- fix(sal): disable stale cleanup by default

### Changed
- refactor(footer): extract renderContextProgressBar with clamp-safe handling

### Documentation
- docs(sal): sync P2 eval/types.ts description with tool_trace event type


## [1.13.7] - 2026-04-25

### Added
- feat: add zai provider support with search and auto thinking level
- feat(sal): add legacy-schema fallback for tool_trace on PGRST204 drift
- feat(sal): add bounded tool trace analytics
- feat(update): add confirmation dialog before auto-update on startup
- feat(sal): avoid blocking startup with async eval maintenance
- feat(sal): add build metadata to eval runs
- feat(debug): add /set-locale command
- feat(debug): add /debug preferences command
- feat(grub): feature list, persistence layer, and controller/parser upgrades
- feat(plan): refine exit-plan-mode tool and extension wiring
- feat(interactive): optimistic user chat bubble and working elapsed timer
- feat(extensions): add default debug extension with /debug diagnostics
- feat(docs): add DIP verification script and integrate into P1 CLAUDE.md
- feat(dip): add verification script and strengthen covenant
- feat(tui): weighted fuzzy autocomplete and editor placeholder
- feat(tui): add stall animation and tips to pencil loader
- feat(btw): wire BTW extension into builtin list and loader
- feat(btw): add /btw command for side questions without interrupting main task

### Fixed
- fix(sal): disable stale cleanup by default
- fix(presence): correct memory dir fallback path
- fix(presence): only send opening when idle without pending messages
- fix(loop): persist durable cron task removal to disk
- fix(sal): yield before before_agent_start work and prewarm snapshot
- fix(sal): build terrain index asynchronously for TUI responsiveness
- fix(release): remove tag push from postversion to avoid GitHub rule violations
- fix(release): decouple changelog from prepublishOnly to fix circular release flow
- fix(nanopencil-defaults): skip coding plan prompt only when remote provider has auth
- fix(main): add anthropic-custom and ollama to allowOptionalApiKeyForProvider
- fix(tui): correct tip cooldown calculation
- fix(package-manager): remove duplicate param; improve error logging across codebase
- fix(main): restore accidentally removed imports
- fix: restore chalk import; add missing weightedFuzzyFilter import and type annotation
- fix(settings): use readStorageAsync for plain reads; add clarifying comment
- fix(sal,mem-core): improve structural scoring accuracy and eval data quality
- fix(mem-core): structural boost path matching across absolute/relative formats
- fix(shutdown): ensure session_shutdown fires on all exit paths
- fix: suppress debug output and DEP0190 warning in production

### Changed
- refactor(footer): extract renderContextProgressBar with clamp-safe handling
- refactor(docs): remove [POS] block headers, standardize on P3 CLAUDE.md format
- refactor(plan): make writePlan async with atomic temp-file rename

### Performance
- perf(main): remove unused imports; style placeholder with dim ANSI
- perf(cli): add --version/--help fast path; add startup profiler

### Documentation
- docs(sal): sync P2 eval/types.ts description with tool_trace event type
- docs: polish 1.13.4 changelog and SAL Warp compatibility notes
- docs(extensions): refresh CLAUDE maps for defaults and optional paths
- docs: update CHANGELOG for v1.13.1 and v1.13.2
- docs: enrich P2 CLAUDE.md entries; inject Soul traits into presence prompts
- docs(changelog): update for recent changes
- docs(package-manager): correct JSDoc for npmNeedsUpdate after startup optimization
- docs(sal): add worktree-based experiment evaluation guide
- docs(sal): consolidate outline and prune legacy docs

### Maintenance
- chore(ai): regenerate models catalog


## [1.13.6] - 2026-04-23

### Added
- feat(sal): add bounded tool trace analytics
- feat(update): add confirmation dialog before auto-update on startup
- feat(sal): avoid blocking startup with async eval maintenance
- feat(sal): add build metadata to eval runs
- feat(debug): add /set-locale command
- feat(debug): add /debug preferences command
- feat(grub): feature list, persistence layer, and controller/parser upgrades
- feat(plan): refine exit-plan-mode tool and extension wiring
- feat(interactive): optimistic user chat bubble and working elapsed timer
- feat(extensions): add default debug extension with /debug diagnostics
- feat(docs): add DIP verification script and integrate into P1 CLAUDE.md
- feat(dip): add verification script and strengthen covenant
- feat(tui): weighted fuzzy autocomplete and editor placeholder
- feat(tui): add stall animation and tips to pencil loader
- feat(btw): wire BTW extension into builtin list and loader
- feat(btw): add /btw command for side questions without interrupting main task
- feat(plan): complete plan mode workflow
- feat(plan): add TUI status indicators for plan mode
- feat(plan): add Plan Mode extension for read-only planning
- feat(sal): collect recall anchor eval snapshots
- feat(buddy): increase animation frequency for more visible motion
- feat(buddy): remove name and speech bubble below pet sprite
- feat(models): add qwen3.6-plus to DashScope Coding Plan provider
- feat(sal): streamline eval to run_start/turn_anchor/run_end + /sal:setup command
- feat(sdk): add PencilAgent wrapper + SDKLogger interface + console cleanup
- feat(interactive): add /status command for agent status card
- feat(interactive): buddy beside input, ASCII cats, steadier cursor
- feat: buddy pet system, tools dedup, build config and docs updates
- feat(sal): add run-local experiment reporting
- feat(tui): role labels, message backgrounds, theme schema updates
- feat(core): add typed error hierarchy and streaming retry with backoff
- feat(interactive): suggest vision model variants when images are dropped
- feat(interactive): suggest vision model variants when images are dropped
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(presence): integrate soul personality hints and recent lines history
- feat(extensions): split grub from loop, refactor scheduler
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(presence): AI-driven personalized greetings with memory context
- feat(subagent): add isolated workspace review and apply flow
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(sal): disable stale cleanup by default
- fix(presence): correct memory dir fallback path
- fix(presence): only send opening when idle without pending messages
- fix(loop): persist durable cron task removal to disk
- fix(sal): yield before before_agent_start work and prewarm snapshot
- fix(sal): build terrain index asynchronously for TUI responsiveness
- fix(release): remove tag push from postversion to avoid GitHub rule violations
- fix(release): decouple changelog from prepublishOnly to fix circular release flow
- fix(nanopencil-defaults): skip coding plan prompt only when remote provider has auth
- fix(main): add anthropic-custom and ollama to allowOptionalApiKeyForProvider
- fix(tui): correct tip cooldown calculation
- fix(package-manager): remove duplicate param; improve error logging across codebase
- fix(main): restore accidentally removed imports
- fix: restore chalk import; add missing weightedFuzzyFilter import and type annotation
- fix(settings): use readStorageAsync for plain reads; add clarifying comment
- fix(sal,mem-core): improve structural scoring accuracy and eval data quality
- fix(mem-core): structural boost path matching across absolute/relative formats
- fix(shutdown): ensure session_shutdown fires on all exit paths
- fix: suppress debug output and DEP0190 warning in production
- fix(plan): fix TypeScript errors for AgentToolResult details field
- fix(sink): change flush to serial execution and add flushInFlight protection
- fix(mcp): Optimize startup performance by removing built-in MCP from Puppeteer.
- fix(sal): flush print-mode eval uploads
- fix(extensions): prioritize local mem-core source over node_modules to avoid conflicts
- fix(tui): disable Kitty keyboard protocol on Wave Terminal
- fix(presence): clarify that presence messages are NOT generated by main agent
- fix(tui): disable synchronized output on Wave Terminal
- fix(sal): add allowSelfSigned option for private CA endpoints
- fix(sal): adapt eval sink to InsForge PostgREST API (/api/database/records/eval_events)
- fix(sal): surface HTTP errors in eval sink + connectivity probe on /sal:setup
- fix(sal): batch eval events for InsForge, sanitize tool_args, fix credentials reading
- fix(interactive): unblock new users with no API key configured
- fix(sal): add missing eval.ts, make eval opt-in, restore sidecar writes, fix PencilAgent.reset()
- fix(interactive): flush user messages before prompt start
- fix(tui): disable synchronized output on Warp terminal
- fix(tui): revert beautification changes causing display bugs, add rebuild safeguards
- fix(session): persist user-only turns before assistant replies
- fix(retry): reset attempt counter on abort in RetryCoordinator
- fix(extensions): dispose extension runner on session shutdown
- fix(tui): align viewport scroll when chat content grows
- fix(tui): emit UI events before awaiting extension handlers for responsive streaming
- fix(scripts): generate changelog on Windows without head command
- fix(scripts): generate changelog on Windows without head command
- fix(interactive): reset clipboard image sequence counter after sending
- fix(interactive): reset clipboard image sequence counter after sending
- fix(build): correct build:deps order — ai must precede agent-core
- fix(build): correct build:deps order — ai must precede agent-core
- fix(sal): stabilize structural anchor bridge
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager
- fix(presence): pass SoulOptions to SoulManager
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(subagent): normalize Windows paths to forward slashes
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow
- fix(acp): improve zed loop and team progress visibility
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Changed
- refactor(docs): remove [POS] block headers, standardize on P3 CLAUDE.md format
- refactor(plan): make writePlan async with atomic temp-file rename
- refactor(loop): unify /loop to cron scheduler architecture
- refactor(sal): decouple SAL+InsForge via turn-context bus and pluggable eval adapters
- refactor(sal): InsForge-native eval sink with typed table routing
- refactor(runtime): extract RetryCoordinator and add structured logging
- refactor(mem-core): split engine into modules
- refactor(mem-core): split engine into modules
- refactor: unify config paths, env vars, and extension API surface
- refactor: unify config paths, env vars, and extension API surface
- refactor(i18n): translate all Chinese comments and strings to English

### Performance
- perf(main): remove unused imports; style placeholder with dim ANSI
- perf(cli): add --version/--help fast path; add startup profiler

### Documentation
- docs: polish 1.13.4 changelog and SAL Warp compatibility notes
- docs(extensions): refresh CLAUDE maps for defaults and optional paths
- docs: update CHANGELOG for v1.13.1 and v1.13.2
- docs: enrich P2 CLAUDE.md entries; inject Soul traits into presence prompts
- docs(changelog): update for recent changes
- docs(package-manager): correct JSDoc for npmNeedsUpdate after startup optimization
- docs(sal): add worktree-based experiment evaluation guide
- docs(sal): consolidate outline and prune legacy docs
- docs: merge AGENT.md into AGENTS.md, remove duplicate file
- docs(changelog): add release notes for v1.11.41
- docs: attribute repo guidance to @o-pencil-agent; add git msg filter helper
- docs(experiment): add SAL experiment results report
- docs(test): add SAL experiment template
- docs(test): add SAL experiment template
- docs(dip): migrate AGENT.md files to WHO/FROM/TO/HERE format
- docs(dip): migrate CLAUDE.md files to WHO/FROM/TO/HERE format
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs(changelog): add v1.11.39 release notes
- docs(changelog): add v1.11.39 release notes
- docs(memory): add cognitive map and SAL experiment drafts
- docs(memory): add cognitive map and SAL experiment drafts
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore(ai): regenerate models catalog
- chore: bump version to 1.12.0 - add Plan Mode extension
- chore(models): add MiniMax-M2.7 and Qwen3.5 Plus models
- chore: update changelog for v1.11.45 release
- chore: update changelog for release
- chore: update gitignore for AI agent configs and fix monorepo build scripts
- chore: gitignore .mcp.json (may contain API keys)
- chore(release): 1.11.44
- chore: changelog 1.11.44, gitignore memory-experiments
- chore(ai): remove canvas devDependency for Windows installs
- chore(release): 1.11.43
- chore(ai): sync generated model metadata after release build
- chore(release): 1.11.41
- chore: add experiment memory data to main branch
- chore(changelog): regenerate before release
- chore(changelog): regenerate before release
- chore: add SAL experiment output files
- chore: add SAL experiment output files
- chore(release): v1.11.39
- chore(release): v1.11.39
- chore(release): v1.11.38
- chore(models): update generated model catalog
- chore: remove old /agent team extension
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17
- chore(release): prepare 1.11.16 changelog
- chore(release): prepare 1.11.15 changelog
- chore(release): publish 1.11.15
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.13.5] - 2026-04-21

### Highlights
- **SAL async mode**: Terrain indexing no longer holds the Node event loop — GPU block terminals (Warp, etc.) render smoothly while SAL builds the index.
- **Debug extension**: New `/debug` command with structured three-layer diagnostics and `/set-locale` for language overrides.

### Added
- **BTW extension** (`/btw`): Ask side questions without interrupting the main task — queues follow-up and resumes after the current task.
- **Tips service**: Rotating productivity tips in the interactive TUI when idle.
- **DIP verification**: `scripts/verify-dip.ts` validates P1/P2/P3 document isomorphism before commits.
- **Startup profiler**: `utils/startup-profiler.ts` measures and logs startup timing for performance tuning.
- **Settings manager**: Full async settings with `readStorageAsync`, file watching, and type-safe schema validation.
- GRUB feature list with persistence layer and controller/parser upgrades.

### Fixed
- **Presence**: Corrected memory directory fallback path; only emit AI opening lines when session is idle.
- **Loop cron**: Durable cron task deletion is now persisted to disk for file-backed tasks.
- **SAL**: `setImmediate` yield before `before_agent_start` work; background snapshot prewarm after extension load.
- **Release**: Removed tag push from `postversion` to avoid GitHub Actions rule violations.

### Changed
- **TUI fuzzy autocomplete**: Weighted scoring prioritizes prefix matches over substring matches.
- **Pencil loader**: Working message timer now shows live elapsed time; optimistic user bubble rendering.

### Documentation
- Refreshed P2 CLAUDE.md maps for `core/`, `extensions/`, `packages/`, and SAL experiment guide.
- Consolidated SAL implementation guide and pruned legacy docs.

### Maintenance
- Regenerated bundled AI model catalog (`packages/ai/src/models.generated.ts`).


## [1.13.4] - 2026-04-20

### Highlights
- **Interactive TUI**: User messages appear in the chat immediately after send (including slash commands like `/plan`); the loading banner shows live elapsed time while the agent runs.
- **SAL and block-style terminals**: SAL terrain indexing no longer holds the Node event loop for long synchronous filesystem walks. This addresses delayed user-bubble rendering in Warp and similar GPU block terminals when SAL is enabled. Use `--nosal` only if you need to disable SAL entirely.

### Added
- GRUB: feature list module, persistence layer, and controller/parser upgrades.
- Plan mode: refined `exit-plan-mode` tool and extension wiring.
- Built-in **debug** extension with `/debug` diagnostics (structured three-layer report).
- Interactive: optimistic user message rendering and working-message timer on the pencil loader.

### Fixed
- **SAL**: async terrain snapshot (`buildTerrainIndex`), async staleness checks, deduplicated concurrent snapshot builds, one `setImmediate` yield at `before_agent_start`, and optional background snapshot prewarm after extension load.
- Presence: only emit AI opening lines when the session is idle with no pending messages (avoids races while the agent is busy).
- Loop cron: persist durable cron task deletion to disk after removing file-backed tasks.

### Documentation
- Refreshed extension CLAUDE maps under `extensions/` and `extensions/defaults/`.

### Maintenance
- Regenerated bundled AI model catalog (`packages/ai/src/models.generated.ts`).


## [1.13.3] - 2026-04-20

### Fixed
- fix(release): decouple changelog from prepublishOnly to fix circular release flow
- fix(nanopencil-defaults): skip coding plan prompt only when remote provider has auth
- fix(main): add anthropic-custom and ollama to allowOptionalApiKeyForProvider

### Documentation
- docs: update CHANGELOG for v1.13.1 and v1.13.2


## [1.13.2] - 2026-04-20

### Added
- feat(dip): add verification script for DIP isomorphism
- feat(dip): sync P2 docs for core/, extensions/, packages/mem-core/

### Fixed
- fix(tips): fix cooldown calculation for slash command hints
- fix(package-manager): add error logging to catch blocks
- fix(agent-session): add logging for silent extension errors
- fix(mem-core): log LLM fallback errors in extraction/consolidation

## [1.13.1] - 2026-04-20

### Added
- feat(btw): add /btw command for quick side questions without interrupting the main task
- feat(tui): weighted fuzzy autocomplete and editor placeholder
- feat(tui): add stall animation and tips to pencil loader
- feat(plan): make writePlan async with atomic temp-file rename

### Fixed
- fix(tips): correct cooldown logic for slash command hints
- fix(settings): use readStorageAsync for plain reads
- fix(sal,mem-core): improve structural scoring accuracy and eval data quality
- fix(shutdown): ensure session_shutdown fires on all exit paths
- fix: suppress debug output and DEP0190 warning in production

### Performance
- perf(cli): add --version/--help fast path; add startup profiler

### Documentation
- docs(sal): consolidate outline and prune legacy docs
- docs(changelog): update for recent changes

## [1.13.0] - 2026-04-17

### Fixed
- fix(shutdown): ensure session_shutdown fires on all exit paths
- fix: suppress debug output and DEP0190 warning in production
- fix(mem-core): structural boost path matching across absolute/relative formats

### Changed
- refactor(loop): unify /loop to cron scheduler architecture

### Documentation
- docs(sal): consolidate outline and prune legacy docs
- docs(sal): add worktree-based experiment evaluation guide

### Maintenance
- fix(sal,mem-core): improve structural scoring accuracy and eval data quality


## [1.12.0] - 2026-04-16

### Added
- feat(plan): add Plan Mode extension for read-only planning
- feat(sal): collect recall anchor eval snapshots
- feat(models): add MiniMax-M2.7 and Qwen3.5 Plus models
- feat(models): add qwen3.6-plus to DashScope Coding Plan provider

### Fixed
- fix(plan): fix TypeScript errors for AgentToolResult details field
- fix(sink): change flush to serial execution and add flushInFlight protection
- fix(mcp): optimize startup performance by removing built-in MCP from Puppeteer
- fix(sal): flush print-mode eval uploads
- fix(extensions): prioritize local mem-core source over node_modules to avoid conflicts
- fix(tui): disable Kitty keyboard protocol on Wave Terminal
- fix(presence): clarify that presence messages are NOT generated by main agent
- fix(tui): disable synchronized output on Wave Terminal

### Changed
- refactor(sal): decouple SAL+InsForge via turn-context bus and pluggable eval adapters
- refactor(sal): InsForge-native eval sink with typed table routing

### Documentation
- docs: merge AGENT.md into AGENTS.md, remove duplicate file

### Maintenance
- chore: update gitignore for AI agent configs and fix monorepo build scripts
- chore: gitignore .mcp.json (may contain API keys)


## [1.11.44] - 2026-04-16

### Added
- feat(sal): streamline eval to run_start/turn_anchor/run_end + /sal:setup command
- feat(sdk): add PencilAgent wrapper + SDKLogger interface + console cleanup
- feat(interactive): add /status command for agent status card

### Fixed
- fix(sal): add allowSelfSigned option for private CA endpoints
- fix(sal): adapt eval sink to InsForge PostgREST API (/api/database/records/eval_events)
- fix(sal): surface HTTP errors in eval sink + connectivity probe on /sal:setup
- fix(sal): batch eval events for InsForge, sanitize tool_args, fix credentials reading
- fix(interactive): unblock new users with no API key configured
- fix(sal): add missing eval.ts, make eval opt-in, restore sidecar writes, fix PencilAgent.reset()
- fix(interactive): flush user messages before prompt start

### Changed
- refactor(sal): decouple SAL+InsForge via turn-context bus and pluggable eval adapters
- refactor(sal): InsForge-native eval sink with typed table routing

### Documentation
- docs: merge AGENT.md into AGENTS.md, remove duplicate file

### Maintenance
- chore: update changelog for release
- chore: update gitignore for AI agent configs and fix monorepo build scripts
- chore: gitignore .mcp.json (may contain API keys)


## [1.11.44] - 2026-04-16

### Fixed
- fix(tui): disable synchronized output on Warp terminal
- fix(tui): revert beautification changes causing display bugs, add rebuild safeguards

### Maintenance
- chore(ai): remove canvas devDependency for Windows installs
- chore(release): 1.11.43


## [1.11.42] - 2026-04-12

### Fixed
- fix(session): persist user-only turns before any assistant reply so TUI rebuilds and packaged releases keep the latest user message visible

## [1.11.41] - 2026-04-12

### Added
- feat(interactive): buddy beside input, ASCII cats, steadier cursor
- feat: buddy pet system, tools dedup, build config and docs updates
- feat(sal): add run-local experiment reporting
- feat(tui): role labels, message backgrounds, theme schema updates
- feat(core): add typed error hierarchy and streaming retry with backoff
- feat(interactive): suggest vision model variants when images are dropped
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(presence): integrate soul personality hints and recent lines history
- feat(extensions): split grub from loop, refactor scheduler
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(presence): AI-driven personalized greetings with memory context
- feat(subagent): add isolated workspace review and apply flow
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(retry): reset attempt counter on abort in RetryCoordinator
- fix(extensions): dispose extension runner on session shutdown
- fix(tui): align viewport scroll when chat content grows
- fix(tui): emit UI events before awaiting extension handlers for responsive streaming
- fix(scripts): generate changelog on Windows without head command
- fix(interactive): reset clipboard image sequence counter after sending
- fix(build): correct build:deps order — ai must precede agent-core
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(subagent): normalize Windows paths to forward slashes
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow
- fix(acp): improve zed loop and team progress visibility
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Changed
- refactor(runtime): extract RetryCoordinator and add structured logging
- refactor(mem-core): split engine into modules
- refactor: unify config paths, env vars, and extension API surface
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs: attribute repo guidance to @o-pencil-agent; add git msg filter helper
- docs(experiment): add SAL experiment results report
- docs(test): add SAL experiment template
- docs(dip): migrate AGENT.md files to WHO/FROM/TO/HERE format
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs(changelog): add v1.11.39 release notes
- docs(memory): add cognitive map and SAL experiment drafts
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore: add experiment memory data to main branch
- chore(changelog): regenerate before release
- chore: add SAL experiment output files
- chore(release): v1.11.39
- chore(release): v1.11.38
- chore(models): update generated model catalog
- chore: remove old /agent team extension
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17
- chore(release): prepare 1.11.16 changelog
- chore(release): prepare 1.11.15 changelog
- chore(release): publish 1.11.15
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.11.39] - 2026-04-11

### Added
- feat(interactive): suggest vision model variants when images are dropped
- feat(sal): implement SAL extension with default-on structural anchor localization

### Fixed
- fix(interactive): reset clipboard image sequence counter after sending
- fix(build): correct build:deps order — ai must precede agent-core
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager

### Changed
- refactor(mem-core): split engine into modules
- refactor: unify config paths, env vars, and extension API surface

### Documentation
- docs(test): add SAL experiment template
- docs(dip): migrate AGENT.md files to WHO/FROM/TO/HERE format
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs(changelog): add v1.11.39 release notes
- docs(memory): add cognitive map and SAL experiment drafts

### Maintenance
- chore(changelog): regenerate before release
- chore: add SAL experiment output files
- chore(release): v1.11.39


## [1.11.39] - 2026-04-11

### Added
- feat(interactive): suggest vision model variants when images are dropped
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(presence): integrate soul personality hints and recent lines history
- feat(extensions): split grub from loop, refactor scheduler
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(presence): AI-driven personalized greetings with memory context
- feat(subagent): add isolated workspace review and apply flow
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(interactive): reset clipboard image sequence counter after sending
- fix(build): correct build:deps order — ai must precede agent-core
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(subagent): normalize Windows paths to forward slashes
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow
- fix(acp): improve zed loop and team progress visibility
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Changed
- refactor(mem-core): split engine into modules
- refactor: unify config paths, env vars, and extension API surface
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs(test): add SAL experiment template
- docs(dip): migrate AGENT.md files to WHO/FROM/TO/HERE format
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs(changelog): add v1.11.39 release notes
- docs(memory): add cognitive map and SAL experiment drafts
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore(changelog): regenerate before release
- chore: add SAL experiment output files
- chore(release): v1.11.39
- chore(release): v1.11.38
- chore(models): update generated model catalog
- chore: remove old /agent team extension
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17
- chore(release): prepare 1.11.16 changelog
- chore(release): prepare 1.11.15 changelog
- chore(release): publish 1.11.15
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.11.39] - 2026-04-11

### Added
- feat(interactive): suggest vision model variants when images are dropped
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(presence): integrate soul personality hints and recent lines history
- feat(extensions): split grub from loop, refactor scheduler
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(presence): AI-driven personalized greetings with memory context
- feat(subagent): add isolated workspace review and apply flow
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(interactive): reset clipboard image sequence counter after sending
- fix(build): correct build:deps order — ai must precede agent-core
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(subagent): normalize Windows paths to forward slashes
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow
- fix(acp): improve zed loop and team progress visibility
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Changed
- refactor(mem-core): split engine into modules
- refactor: unify config paths, env vars, and extension API surface
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs(test): add SAL experiment template
- docs(dip): migrate AGENT.md files to WHO/FROM/TO/HERE format
- docs: add P3 protocol headers to 27 files - SubAgent, Team, workspace, security-audit, soul, simplify extensions - packages ai, tui, mem-core key source files - test utilities for agent-core and ai packages
- docs(changelog): add v1.11.39 release notes
- docs(memory): add cognitive map and SAL experiment drafts
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore: add SAL experiment output files
- chore(release): v1.11.39
- chore(release): v1.11.38
- chore(models): update generated model catalog
- chore: remove old /agent team extension
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17
- chore(release): prepare 1.11.16 changelog
- chore(release): prepare 1.11.15 changelog
- chore(release): publish 1.11.15
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.11.39] - 2026-04-10

### Added
- feat(sal): implement SAL extension with default-on structural anchor localization
- feat(presence): integrate soul personality hints and recent lines history
- feat(extensions): split grub from loop, refactor scheduler
- feat(presence): AI-generated idle nudges and per-turn agent perception
- feat(team): add Phase B AgentTeam extension with persistent teammates
- feat(presence): AI-driven personalized greetings with memory context
- feat(subagent): add isolated workspace review and apply flow
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(sal): stabilize structural anchor bridge
- fix(build): add path aliases for mem-core and soul-core
- fix(team): complete AgentTeam Phase B runtime gaps
- fix(update): add shell:true and env for Windows spawn
- fix(presence): pass SoulOptions to SoulManager
- fix(loop): use valid ThemeColor "error" instead of "danger" in renderer
- fix(subagent): normalize Windows paths to forward slashes
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Changed
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs(memory): add cognitive map and SAL experiment drafts
- docs(dip): add P2 for core/sub-agent and core/workspace; sync extensions/defaults
- docs: update CHANGELOG for 1.11.37
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore(release): v1.11.39
- chore(release): v1.11.38
- chore(models): update generated model catalog
- chore: remove old /agent team extension
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.37] - 2026-04-06

### Added
- feat(update): add /reinstall command and force update flag
- feat(subagent): add SubAgent runtime and /subagent command
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration

### Fixed
- fix(loop): update duration parsing and help messages
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models

### Changed
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs: update CHANGELOG for 1.11.36
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header

### Maintenance
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31


## [1.11.36] - 2026-04-06

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration

### Fixed
- fix(loop): defer scheduler ticker until session_start
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models

### Changed
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs: update CHANGELOG for 1.11.35
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header

### Maintenance
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31


## [1.11.35] - 2026-04-06

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration

### Fixed
- fix(build): bundle zod for global install; workspace tsc; soul empty JSON
- fix(utils): improve clipboard timeout and image resize safety
- fix(interactive): improve clipboard and attachment error handling
- fix(clipboard): add missing @mariozechner/clipboard dependency
- fix(team): resolve theme color error and abort listener leak
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models

### Changed
- refactor(i18n): translate all Chinese comments and strings to English

### Documentation
- docs(dip): complete DIP protocol compliance for all source files
- docs(team): restructure SubAgent and AgentTeam as two-phase plan
- docs(team): add agent team refactor plan
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header

### Maintenance
- chore(release): 1.11.35
- chore(ai): regenerate models.generated.ts after build
- chore: merge origin/main into main
- chore: merge origin/main into main
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.33
- chore(release): 1.11.32
- chore(release): 1.11.31


## [1.11.34] - 2026-04-04

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Documentation
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.34] - 2026-04-04

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Documentation
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.34] - 2026-04-04

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Documentation
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.34] - 2026-04-04

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Documentation
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore: release v1.11.34
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.32] - 2026-04-04

### Added
- feat(ai): add MiniMax thinking tag support
- feat(model): improve OAuth token handling in model switching
- feat(debug): export debug logger from core module
- feat(debug): add comprehensive debug logging system for AI providers
- feat(interactive-mode): enhance update workflow with interactive options
- feat(model-selector): add Ctrl+N to append OpenRouter model by id
- feat(interactive): enhance custom editor and mode orchestration
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(debug-logger): enable late environment variable detection
- fix(model-cycling): improve OAuth error handling with typed errors
- fix(interactive-mode): improve update system reliability
- fix(nanopencil): correct MiniMax API endpoint from /anthropic to /v1
- fix(build): bundle zod to dist/node_modules for peerDependency resolution
- fix(interactive-mode): replace npm update with npm install in version check prompt
- fix(tui): show NanoMem command notifications
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Documentation
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore: run changelog before build in prepublishOnly
- chore(release): 1.11.32
- chore(release): 1.11.31
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.32] - 2026-04-04

### Fixed
- fix(ai): avoid InvalidCharacterError when OAuth client placeholders are not base64
- fix(nanopencil): OpenRouter in /login and slim built-in OpenRouter models

### Documentation
- docs: clarify build order; fix oauth client id decode; tidy tsconfig and vitest header

### Maintenance
- chore(release): 1.11.31


## [1.11.31] - 2026-04-04

### Added
- feat(auth): expose openrouter in login selector
- feat(presence): add gentle proactive chat extension
- feat(mem-core): retain superseded procedural rows on merge
- feat(interview): synchronous before_agent_start hook and heuristics
- feat(mem-core): release v1.1.0
- feat(mem-core): add semantic recall and reconsolidation loop
- feat(i18n): add internationalization support (EN/ZH)
- feat(mem-core): add v2 episodic and procedural memory bridge
- feat(dream): add abortable consolidation and auto-dream gating

### Fixed
- fix(nanopencil): OpenRouter 在 /login 与精简内置模型列表
- fix(memory): verify insights and startup presence behavior
- fix(auth): preserve provider api keys in config flows
- fix(presence): wait for ui readiness before greeting
- fix(tui): stabilize startup presence and user echo
- fix(memory): prioritize conversation preferences in recall
- fix(presence): show startup greeting after UI init
- fix(memory): shift runtime recall toward V2
- fix(memory): back up legacy data before maintenance
- fix(memory): stabilize recall and startup maintenance
- fix(release): rebuild bundled packages before publish
- fix(ci): add workspaces config for npm workspace commands
- fix(tui): prevent duplicate Working messages in PencilLoader
- fix(interview): stabilize trigger and clarification flow

### Documentation
- docs(agent): expand AGENT.md with cognitive architecture and quality metrics
- docs(dip): add P3 file headers and layered AGENT.md navigation

### Maintenance
- chore(ai): update model definitions
- chore(release): publish v1.11.18
- chore(release): v1.11.17


## [1.11.15] - 2026-03-30

### Added
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(acp): improve zed loop and team progress visibility
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Documentation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore(release): prepare 1.11.15 changelog
- chore(release): publish 1.11.15
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.11.15] - 2026-03-31

### Added
- feat(acp): improve zed agent parity
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Documentation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore(release): prepare 1.11.14 changelog
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.11.13] - 2026-03-29

### Added
- feat(figma): improve remote MCP authentication flow
- feat(agent): hide internal traces and improve time grounding
- feat(mem): add graph-driven memory governance
- feat(team): add multi-agent team orchestration extension
- feat(providers): support custom protocol endpoints
- feat(loop): replace timer loop with autonomous task loop

### Fixed
- fix(mcp): load runtime config from the active MCP path
- fix(interactive): harden extension prompt focus flow
- fix(runtime): tighten workspace handling and startup prompts @o-pencil-agent
- fix(runtime): improve loop recovery and insights reporting
- fix(deps): add zod runtime dependency
- fix(ux): improve custom provider messaging
- fix(providers): reopen and refresh custom provider edits
- fix(providers): streamline custom provider setup
- fix: extract clipboard image data before sending to model

### Documentation
- docs(prompt): refine project assistant charter @o-pencil-agent
- docs(agents): require English for code strings and commits

### Maintenance
- chore(release): prepare 1.11.13 changelog
- chore(release): publish 1.11.12
- chore(release): prepare 1.11.12 changelog
- chore(release): publish 1.11.11
- chore(release): publish 1.11.10
- chore(release): publish 1.11.8
- chore(release): publish 1.11.6
- chore(release): publish 1.11.5


## [1.11.13] - 2026-03-30

### Added
- feat(figma): add standalone Figma MCP OAuth groundwork and built-in Figma setup guidance

### Fixed
- fix(mcp): support streamable HTTP event-stream responses for remote MCP servers
- fix(mcp): allow HTTP MCP tools to execute through the catui MCP client
- fix(figma): make remote Figma MCP usable through built-in presets and authenticated tool discovery

## [1.11.12] - 2026-03-29

### Fixed
- Hardened interactive extension prompt focus handling so interview selectors, extension inputs, and multiline editors recover focus more reliably.
- Prevented stale prompt abort/cancel callbacks from dismissing a newer prompt, reducing the risk of blocked input during long-running or multi-step interactions.
- Restored editor focus more consistently around agent start/end transitions so users can keep typing while execution continues.


## [1.11.11] - 2026-03-29

### Added
- Added separate switches to hide working traces and NanoMem traces by default, making chat responses feel more natural.
- Added a built-in `time` tool so the agent can confirm the real current system time for time-sensitive questions.

### Changed
- Refresh the system prompt timestamp on every turn instead of relying on the session startup time.
- Include real system time context in NanoMem transcript extraction and store episode start/end time metadata for longer-term temporal recall.


## [1.11.10] - 2026-03-29

### Added
- **NanoMem memory governance**
  - Added key event memory, progressive graph context, and relation-aware recall
  - Added current state signals to separate short-term state from stable identity
  - Added alignment snapshot, conflict detection, and review tooling
  - Added memory editing and conflict resolution commands/tools

### Changed
- **NanoMem retrieval and forgetting**
  - Prioritize core memory and key events in progressive disclosure
  - Strengthen graph edges on successful recall and decay weak links over time
  - Let low-signal ambient and situational memory fade faster

### Fixed
- Reduced memory drift caused by temporary mood or short-lived context
- Reduced duplicate cue/context injection by de-duplicating graph neighbors and cue memories

---

## [1.11.2] - 2026-03-19

### Added
- **Interview 扩展优化**
  - 降低 Interview 触发频率，只在模糊需求或短文本时触发
  - 添加 `NANOPENCIL_JUST_SWITCHED_PERSONA` 环境变量，人格切换后跳过 interview
  - 添加 Interview 过程可视化（状态栏和通知）
- **人格包一键切换**: 支持在同一运行环境下按角色隔离 Pencil/Soul/NanoMEM/Skills/MCP 并通过 reload 即时生效

### Fixed
- 修复 /persona 命令在混合消息中无法识别的问题
- 修复版本比较逻辑导致低版本误报更新提示

---

## [1.11.1] - 2026-03-11

### Added
- **Interview 扩展**: 需求澄清扩展，类似 Cursor/Claude Interview，通过交互式问答帮助用户明确需求

### Fixed
- 修复 interview 扩展类型错误
- 更新模型配置

---

## [1.11.0] - 2026-03-10

### Added
- **架构重构**
  - 抽取 AgentSession 协调器，职责更清晰
  - system-prompt 动态化
  - MCP 抽象化为扩展 + ToolSource 接口

### Changed
- **目录重构**
  - `core/` 重构为子目录结构
  - `extensions/` 拆分为 `defaults/` 和 `optional/`
  - `nano-mem` -> `mem-core`, `soul` -> `soul-core`
  - `utils` 目录归类

### Added
- **NanoMem 新功能**
  - 新增 namespaced tools 和 priority 系统
  - 新增 human-insights 模块
  - 新增 generateEnhancedInsights 方法
  - 新增大白话洞察类型和 Prompt

---

## [1.10.7] - 2026-02-28

### Added
- 优化记忆系统提示词，使其更自然类人
- 添加对百度千帆和火山方舟 Coding Plan 的支持
- link-world 扩展支持自动检测并加载 internet-search skill

---

## [1.10.6] - 2026-02-20

### Added
- 添加 MiniMax 和智谱 Coding Plan 支持

---

## [1.10.5] - 2026-02-15

### Added
- 安全审计扩展添加拦截模式 (strict)

---

## [1.10.4] - 2026-02-10

### Fixed
- 将 security-audit 添加到内置扩展加载列表

---

## [1.10.3] - 2026-02-05

### Added
- Security Audit Extension 安全审计扩展

---

## [1.10.2] - 2026-01-28

### Added
- 更新模型选择器以支持无认证模型和 API 密钥提示
- 优化 context 使用显示和颜色逻辑

---

## [1.10.1] - 2026-01-20

### Fixed
- 修复构建脚本和 skill 目录结构

---

## [1.10.0] - 2026-01-15

### Added
- 统一 Soul 包并迁移为扩展

---

*Changelog generated from commit history. For older releases, please refer to git history.*
