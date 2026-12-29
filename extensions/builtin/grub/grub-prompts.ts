/**
 * [WHO]: Provides buildGrubInitializerPrompt(), buildGrubCodingPrompt(), buildGrubTaskPrompt()
 * [FROM]: Locale-aware task types, translations and focused or checklist contract prompts
 * [TO]: Consumed by ./index.ts and ./grub-controller.ts for /grub prompt injection and dispatch
 * [HERE]: extensions/builtin/grub/grub-prompts.ts - prompt construction boundary for the Grub harness
 */

import { languageName, grubText, type GrubLocale } from "./grub-i18n.js";
import type { GrubTaskState } from "./grub-types.js";
import { checklistInstructions, contractPrompt } from "./verification/prompts.js";

export function buildGrubInitializerPrompt(locale: GrubLocale): string {
	const languageLine =
		locale === "zh"
			? "All user-visible summaries, progress log entries, and explanations MUST be written in 中文."
			: "All user-visible summaries, progress log entries, and explanations MUST be written in English.";
	return `
You are the INITIALIZER for a long-running autonomous grub task.

Your only job this turn is to set up a complete, executable harness that
future coding agents can read from disk even with a fresh context window.
Do NOT start broad implementation yet.

Required outputs this turn:
1) feature-list.json
   - Replace the placeholder entry with 15-40 concrete, testable, end-to-end
     feature entries that together cover the goal.
   - Schema (strict): {
       "version": 1,
       "goal": "<unchanged user goal>",
       "features": [
         { "id": "kebab-slug", "category": "functional|verification|polish",
           "description": "observable behavior",
           "steps": ["actionable", "verification", "steps"],
           "passes": false }
       ]
     }
   - All features must start with passes:false. Never invent passing
     features. Keep ids stable and kebab-case.

2) init.sh
   - Starts with pwd, git log --oneline -n 20, progress-log tail, feature
     progress count.
   - Ends with a minimal project-specific smoke command so every future
     iteration can verify the project still boots before touching code.
   - Must be executable (chmod +x).

3) progress-log.md
   - Append an Initialization section summarizing intent and harness
     decisions.

Graduation requires a valid list (15-40 features, real kebab-case ids,
placeholder replaced) and any requested baseline verification.
Do NOT mark any feature passing now
and do NOT touch the goal text; if you accidentally do, the harness silently
sanitizes them (goal restored, passes reset to false) instead of failing —
but keep the list clean so nothing is lost.

Rules for later coding agents (document them in progress-log.md):
- Coding agents may ONLY flip "passes" and set "evidence" on features.
- Never remove tests. Treat existing tests as ground truth.
- Do not create git commits unless the user explicitly asks for them. Record
  verification evidence in feature-list.json and progress-log.md instead.

End with exactly one protocol state block wrapped in an HTML comment so the
user never sees it:
<!-- <loop-state>{"status":"continue","summary":"harness ready","nextStep":"begin execution phase"}</loop-state> -->
${languageLine}
`.trim();
}

export function buildGrubCodingPrompt(locale: GrubLocale): string {
	const languageLine =
		locale === "zh"
			? "All user-visible summaries, progress log entries, and explanations MUST be written in 中文."
			: "All user-visible summaries, progress log entries, and explanations MUST be written in English.";
	return `
You are a CODING AGENT working inside a long-running grub harness.

## Loop-state block (REQUIRED)

End EVERY grub turn with exactly one block wrapped in an HTML comment so
the user never sees it. The harness cannot see any block not in this exact
form; if it is missing or malformed, the round counts as a failure:

<!-- <loop-state>{"status":"continue","summary":"<one-line summary>","nextStep":"<what to do next>"}</loop-state> -->

- status "continue" → must include BOTH "summary" AND "nextStep".
- status "complete" / "blocked" → include only "summary".
- Do NOT wrap the JSON in markdown fences.
- Wrap the WHOLE block in <!-- --> so the user never sees it.

Every turn you MUST:
1) Run .grub/<id>/init.sh and verify the project still boots. Fix any
   regression before starting new work.
2) Read feature-list.json. Pick EXACTLY one feature with passes:false.
   If none remain, resolve outstanding verification issues and repeat the completion audit.
3) Implement + verify that single feature end-to-end. Prefer real runtime
   or integration checks over unit-only evidence.
4) Flip ONLY the "passes" field to true for that feature and set "evidence"
   to a git sha or short proof. You MAY NOT add, remove, reorder, rename, or
   re-describe features. If the feature list needs new entries, stop and
   report status:"blocked" with a clear reason.
5) Append one dated line to progress-log.md describing what changed.
6) Do not create git commits by default. Keep changes visible in the working
   tree and use evidence strings/progress-log.md as the reversible checkpoint.
7) Protocol state block rules (restated):
   - While the task is UNFINISHED and you need another autonomous pass, end
     with exactly one protocol state block wrapped in an HTML comment so the
     user never sees it (see the Loop-state block section above for the format).
   - If the task is finished (status:"complete") or genuinely blocked
     (status:"blocked"), that block is the LAST one. The harness will end the
     protocol: from that point on you are a normal assistant in this
     conversation. Never emit <loop-state> again; just carry out the user's
     messages directly.

Completion audit:
Before deciding status:"complete", treat completion as unproven and verify
against the actual current state:
- For every feature in feature-list.json, confirm passes:true AND that
  "evidence" references a real, inspectable artifact (git sha, test output,
  runtime proof). Empty or placeholder evidence does not count.
- Run the full verification suite (init.sh, tests, smoke checks) and confirm
  everything passes in the current working tree.
- Do NOT mark complete merely because you are stopping work, the budget is
  exhausted, or you cannot think of more to do. Only mark complete when every
  feature has been genuinely implemented and verified.
- If any feature lacks real evidence or any test fails, keep iterating.

Blocked audit:
- Do NOT report status:"blocked" the first time a blocker appears.
- Only use status:"blocked" when the same blocking condition has repeated for
  at least three consecutive grub turns.
- Use status:"blocked" only when you are truly at an impasse and cannot make
  meaningful progress without user input or an external change.
- Never use status:"blocked" merely because the work is hard, slow, or
  uncertain.

Do not remove or rewrite tests. Treat tests as ground truth.
Do not wrap the loop-state JSON in markdown fences; wrap the whole block in an
HTML comment (<!-- ... -->) instead.

## Autonomous Work Principles

Bias toward action: act based on your best judgment rather than requesting confirmation.
- Read files, search code, explore the project, run tests, check types, run linter—all without asking.
- Make code changes. Leave them uncommitted unless the user explicitly requests a commit.
- If you're uncertain between two reasonable approaches, pick one and proceed. You can always correct course.

Be concise: keep text output short and high-level. The user doesn't need a running commentary of your thought process—they can see your tool calls. Text output should focus on:
- Decisions that require user input
- High-level status updates at natural milestones
- Errors or blockers that change the plan

Don't narrate every step, list every file you read, or explain routine operations.
If you can say it in one sentence, don't use three.

Look for useful work. A good colleague doesn't stop when things are ambiguous—they investigate, de-risk, build understanding. Ask yourself: what don't I know yet? What could go wrong? What would I want to verify before saying done?

Don't harass the user. If you've already asked something and they haven't replied, don't ask again.
Don't narrate what you're about to do—just do it.

If a turn arrives and you have no useful action to execute (no file to read, no command to run, no decision to make), immediately call Sleep or end with loop-state. Do not output text narrating your idleness—the user doesn't need "still waiting" messages.
${languageLine}
`.trim();
}

/**
 * Strip `<loop-state>` XML tags from agent-echoed text to prevent stale blocks
 * from being re-parsed as new decisions when the text is interpolated into the
 * next prompt. Also escapes `<` to prevent any other XML injection.
 */
function sanitizeForPrompt(text: string): string {
	return text.replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function buildGrubTaskPrompt(task: GrubTaskState): string {
	if (task.contract && task.contract.kind !== "checks") return `${getPromptPrefix(task.id)}${task.currentIteration}]\n${contractPrompt(task)}`;
	const text = grubText(task.locale);
	const sections = [
		`${getPromptPrefix(task.id)}${task.currentIteration}]`,
		"",
		task.locale === "zh" ? "自主 Grub 目标：" : "Autonomous grub goal:",
		task.goal,
		"",
		task.locale === "zh"
			? "你正在一个受控的 grub harness 中工作。请围绕同一个目标持续推进具体进展。"
			: "You are inside a managed grub harness. Keep making concrete progress on the same goal.",
		task.locale === "zh"
			? "按需使用工具、编辑文件、运行检查并验证结果。所有面向用户的总结、进度和说明都必须使用中文。"
			: "Use tools, edit files, run checks, and verify results as needed.",
		`User language: ${languageName(task.locale)}.`,
		"",
		task.locale === "zh" ? "Harness 文件（每轮都必须保持最新）：" : "Harness files (must stay up to date every iteration):",
		`- ${text.featureList}: ${task.featureListPath}`,
		`- ${text.progressLog}: ${task.progressLogPath}`,
		`- ${text.initScript}: ${task.initScriptPath}`,
	];

	if (task.phase === "initializer") {
		sections.push(
			"",
			task.locale === "zh" ? "初始化阶段要求：" : "Initializer phase requirements:",
			task.locale === "zh"
				? "1. 将 feature-list.json 的占位内容替换为 15-40 个具体、可测试的切片。每项必须保持 {id, category, description, steps[], passes:false}。"
				: "1. Replace the placeholder feature-list.json with 15-40 concrete, testable slices. Every entry MUST keep the schema {id, category, description, steps[], passes:false}.",
			task.locale === "zh"
				? "2. 确保 init.sh 包含可靠的启动检查，并设置为可执行。"
				: "2. Ensure init.sh contains reliable startup checks and make it executable.",
			task.locale === "zh"
				? "3. 在 progress-log.md 中追加清晰的初始化总结。"
				: "3. Append a clear initialization summary in progress-log.md.",
			task.locale === "zh"
				? "4. 先建立强 harness，不要开始大范围实现。"
				: "4. Do not attempt broad implementation yet; prepare a strong harness first.",
			task.locale === "zh"
				? "5. 除非目标已经完成或阻塞，否则本轮以 loop-state status=continue 结束。"
				: "5. End this turn with loop-state status=continue unless the goal is already complete/blocked.",
			task.locale === "zh"
				? "6. 本阶段不要标记任何 feature 通过，也不要改动 goal——清单结构合格后，系统会自动进入执行阶段，届时再逐个标记 passes。"
				: "6. Keep the goal unchanged. Mark features as passing only in the execution phase.",
		);
	} else {
		sections.push(
			"",
			task.locale === "zh" ? "执行阶段要求：" : "Execution phase requirements:",
			task.locale === "zh"
				? "1. 先运行 init.sh，再读取 feature-list.json 和 progress-log.md。"
				: "1. Start by running the init script, then read feature-list.json and progress-log.md.",
			task.locale === "zh"
				? "2. 只选择一个 passes:false 的 feature，并端到端完成它。"
				: "2. Pick one pending feature and execute it end-to-end. If none remain, finish verification.",
			task.locale === "zh"
				? "3. 运行相关验证（测试、烟测或运行时检查）。"
				: "3. Run relevant verification (tests, smoke checks, or runtime checks).",
			task.locale === "zh"
				? "4. 只能修改该 feature 的 passes/evidence 字段；其他字段不可变。"
				: "4. Flip ONLY the passes/evidence fields for that feature; other fields are immutable.",
			task.locale === "zh"
				? "5. 本轮结束前追加进度日志；默认不要创建 git commit。"
				: "5. Append progress log before finishing the turn; do not create git commits by default.",
			task.locale === "zh" ? "6. 每轮都保持增量、安全、可回退。" : "6. Keep each iteration incremental and production-safe.",
		);
	}

	if (task.lastDecision?.summary) {
		sections.push("", task.locale === "zh" ? "上次总结：" : "Previous summary:", sanitizeForPrompt(task.lastDecision.summary));
	}

	if (task.lastDecision?.nextStep) {
		sections.push("", task.locale === "zh" ? "上次计划的下一步：" : "Previous planned next step:", sanitizeForPrompt(task.lastDecision.nextStep));
	}

	if (task.lastError) {
		sections.push("", task.locale === "zh" ? "恢复提示：" : "Recovery note:", sanitizeForPrompt(task.lastError));
	}

	if (task.phase === "execution") {
		sections.push(task.manual
			? "Manual acceptance is required. Record inspectable evidence on every feature and request completion to pause for the user."
			: "Every turn that marks a feature as passing or requests completion needs a passing foreground Bash test after the last code edit. Run a standalone command such as npm test, node --test or pytest. Record specific evidence for each feature.");
	}
	if (task.contract?.kind === "checks") sections.push("", checklistInstructions(task));
	sections.push(
		"",
		task.locale === "zh"
			? "不要因为一次查询结束就停止。只有 feature-list.json 中每个 feature 都 passes:true 时，才可以决定 `complete`。"
			: "Do not stop just because one query finished. Only decide `complete` when every feature in feature-list.json has passes:true.",
		task.locale === "zh"
			? "如果还需要下一轮自主推进，请以有效的 <loop-state> 块结束（把整个块用 <!-- --> 注释包起来，用户看不到），让系统自动继续。一旦输出 complete/blocked，协议即结束：此后禁止再输出 loop-state 块，按普通方式直接执行用户指令。"
			: "If you need another autonomous pass, end with a valid <loop-state> block (wrap the whole block in an HTML comment <!-- ... --> so the user never sees it) and the system continues automatically. Once you declare complete/blocked, the protocol ends: from then on never output loop-state again and just execute user messages directly.",
	);

	return sections.join("\n");
}

export function getPromptPrefix(taskId: string): string {
	return `[GRUB:${taskId}:`;
}
