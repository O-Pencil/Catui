/**
 * [WHO]: Provides createDefaultRuntimeTools() with optional approval and system-only shell execution
 * [FROM]: Depends on SettingsManager and core/tools factories for default runtime tool wiring
 * [TO]: Consumed by AgentSession runtime construction
 * [HERE]: core/runtime/default-tools.ts - isolates default tool configuration from session orchestration
 */
import type { SettingsManager } from "../platform/config/settings-manager.js";
import { restrictedBashOperations, type ApprovalClient } from "../tools/bash.js";
import {
	createAllTools,
	createWorkspaceWriteGuard,
	type Tool,
	type ToolName,
} from "../tools/index.js";

export interface DefaultRuntimeToolsOptions {
	restricted?: boolean;
	bashApproval?: ApprovalClient;
}

export function createDefaultRuntimeTools(
	cwd: string,
	settingsManager: SettingsManager,
	options: DefaultRuntimeToolsOptions = {},
): Record<ToolName, Tool> {
	const workspaceWriteGuard = createWorkspaceWriteGuard(cwd, options.restricted);
	return createAllTools(cwd, {
		grep: { installedOnly: options.restricted },
		find: { installedOnly: options.restricted },
		read: { autoResizeImages: settingsManager.getImageAutoResize() },
		bash: {
			operations: options.restricted ? restrictedBashOperations : undefined,
			commandPrefix: options.restricted ? undefined : settingsManager.getShellCommandPrefix(),
			...(options.bashApproval ? { approval: options.bashApproval } : {}),
		},
		edit: { beforeWrite: workspaceWriteGuard },
		write: { beforeWrite: workspaceWriteGuard },
	});
}
