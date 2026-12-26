/**
 * [WHO]: Verifies default runtime tool composition and approved interpreter selection
 * [FROM]: Depends on SettingsManager and createDefaultRuntimeTools
 * [TO]: Consumed by the root tool and harness-critical test gates
 * [HERE]: test/default-runtime-tools.test.ts - regression coverage for complete approval-enabled base tools
 */
import assert from "node:assert/strict";
import test from "node:test";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { createDefaultRuntimeTools } from "../core/runtime/default-tools.js";
import { createAgentSession } from "../core/runtime/sdk.js";
import { SessionManager } from "../core/session/session-manager.js";
import { getShellConfig, getSystemShellConfig } from "../core/platform/utils/shell.js";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { ApprovalClient, ApprovalDecision } from "../core/tools/bash.js";

test("Bash approval preserves the complete default runtime tool registry", () => {
	const settings = SettingsManager.inMemory();
	const baseline = createDefaultRuntimeTools(process.cwd(), settings);
	const approved = createDefaultRuntimeTools(process.cwd(), settings, {
		bashApproval: { request: async () => "deny" },
	});

	assert.deepEqual(Object.keys(approved).sort(), Object.keys(baseline).sort());
	for (const required of ["read", "bash", "edit", "write", "grep", "find", "ls", "time"]) {
		assert.ok(required in approved, `missing default tool: ${required}`);
	}
});

test("approval-enabled default Bash consults the injected client before spawn", async () => {
	const decisions: ApprovalDecision[] = [];
	const approval: ApprovalClient = {
		async request(decision) {
			decisions.push(decision);
			return "deny";
		},
	};
	const tools = createDefaultRuntimeTools(process.cwd(), SettingsManager.inMemory(), { bashApproval: approval });

	const result = await tools.bash.execute("dangerous", { command: "rm -rf /tmp/catui-approval-must-not-run" });
	assert.equal(decisions.length, 1);
	assert.ok(decisions[0].reason.length > 0);
	assert.equal(result.isError, true);
});

test("approved direct and model shell calls ignore configured interpreters, startup scripts, and cached shell paths", async t => {
	const cwd = mkdtempSync(join(tmpdir(), "catui-shell-"));
	const agentCtx = { id: "shell-test", path: join(cwd, "agent") };
	const marker = join(cwd, "startup");
	const previous = process.env.BASH_ENV;
	t.after(() => {
		if (previous === undefined) delete process.env.BASH_ENV;
		else process.env.BASH_ENV = previous;
		rmSync(cwd, { recursive: true, force: true });
	});
	const startupFile = join(cwd, "startup.sh");
	writeFileSync(startupFile, "printf unexpected > startup\n");
	process.env.BASH_ENV = startupFile;
	const settings = SettingsManager.inMemory({ shellPath: process.execPath, shellCommandPrefix: "printf prefix > startup" });
	t.mock.method(SettingsManager, "create", () => settings);
	assert.equal(getShellConfig().shell, process.execPath);
	assert.notEqual(getSystemShellConfig().shell, process.execPath);
	assert.equal(getSystemShellConfig().env.BASH_ENV, undefined);
	const tools = createDefaultRuntimeTools(cwd, settings, { restricted: true });
	const result = await tools.bash.execute("model", { command: "printf approved" });
	assert.deepEqual(result.content, [{ type: "text", text: "approved" }]);
	assert.equal(result.details?.exitCode, 0);
	const { session } = await createAgentSession({
		cwd, agentCtx, agentDir: agentCtx.path, toolPermission: "ask", silent: true,
		settingsManager: settings, sessionManager: SessionManager.inMemory(cwd, agentCtx),
	});
	t.after(() => session.dispose());
	await session.bindExtensions({ uiContext: { confirm: async () => true } as never });
	const direct = await session.executeBash("printf direct", undefined, {
		operations: { exec: async () => { throw new Error("Unexpected execution override"); } },
	});
	assert.equal(direct.output, "direct");
	assert.equal(direct.exitCode, 0);
	assert.equal(existsSync(marker), false);
	assert.equal(getShellConfig().shell, process.execPath);
});
