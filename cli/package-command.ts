/**
 * [WHO]: handlePackageCommand(), package command definitions, usage and argument parsing
 * [FROM]: Depends on chalk, config.ts, cli/subcommands, core/agent-dir/agent-dir-context, core/package-manager, core/platform/config/settings-manager
 * [TO]: Consumed by main.ts (early-exit install/remove/update/list dispatch)
 * [HERE]: cli/package-command.ts - package subcommands: arg parsing, help text, install/remove/update/list execution
 */
import chalk from "chalk";
import { APP_NAME } from "../config.js";
import type { AgentDirContext } from "../core/agent-dir/agent-dir-context.js";
import { DefaultPackageManager } from "../core/package-manager.js";
import { SettingsManager } from "../core/platform/config/settings-manager.js";
import { reportSettingsErrors } from "./subcommands.js";

const PACKAGE_COMMANDS = {
	install: {
		args: " <source> [-l]",
		help: () => `Install a package and add it to settings.

Options:
  -l, --local    Install project-locally (.catui/settings.json)

Examples:
  ${APP_NAME} install npm:@foo/bar
  ${APP_NAME} install git:github.com/user/repo
  ${APP_NAME} install git:git@github.com:user/repo
  ${APP_NAME} install https://github.com/user/repo
  ${APP_NAME} install ssh://git@github.com/user/repo
  ${APP_NAME} install ./local/path`,
	},
	remove: {
		args: " <source> [-l]",
		help: () => `Remove a package and its source from settings.

Options:
  -l, --local    Remove from project settings (.catui/settings.json)

Example:
  ${APP_NAME} remove npm:@foo/bar`,
	},
	update: {
		args: " [source]",
		help: () => "Update installed packages.\nIf <source> is provided, only that package is updated.",
	},
	list: {
		args: "",
		help: () => "List installed packages from user and project settings.",
	},
};

type PackageCommand = keyof typeof PACKAGE_COMMANDS;

interface PackageCommandOptions {
	command: PackageCommand;
	source?: string;
	local: boolean;
	help: boolean;
	invalidOption?: string;
}

function isPackageCommand(name: string): name is PackageCommand {
	return Object.hasOwn(PACKAGE_COMMANDS, name);
}

function parsePackageCommand(args: string[]): PackageCommandOptions | undefined {
	const [command, ...rest] = args;
	if (!isPackageCommand(command)) return undefined;

	let local = false;
	let help = false;
	let invalidOption: string | undefined;
	let source: string | undefined;

	for (const arg of rest) {
		if (arg === "-h" || arg === "--help") {
			help = true;
		} else if ((arg === "-l" || arg === "--local") && (command === "install" || command === "remove")) {
			local = true;
		} else if (arg.startsWith("-")) {
			invalidOption ??= arg;
		} else if (!source) {
			source = arg;
		}
	}

	return { command, source, local, help, invalidOption };
}

export async function handlePackageCommand(args: string[], ctx: AgentDirContext): Promise<boolean> {
	const options = parsePackageCommand(args);
	if (!options) {
		return false;
	}

	const definition = PACKAGE_COMMANDS[options.command];
	const usage = `${APP_NAME} ${options.command}${definition.args}`;
	if (options.help) {
		console.log(`${chalk.bold("Usage:")}\n  ${usage}\n\n${definition.help()}\n`);
		return true;
	}

	if (options.invalidOption) {
		console.error(chalk.red(`Unknown option ${options.invalidOption} for "${options.command}".`));
		console.error(chalk.dim(`Use "${APP_NAME} --help" or "${usage}".`));
		process.exitCode = 1;
		return true;
	}

	const source = options.source;
	if ((options.command === "install" || options.command === "remove") && !source) {
		console.error(chalk.red(`Missing ${options.command} source.`));
		console.error(chalk.dim(`Usage: ${usage}`));
		process.exitCode = 1;
		return true;
	}

	const cwd = process.cwd();
	const agentDir = ctx.path;
	const settingsManager = SettingsManager.create(cwd, ctx);
	reportSettingsErrors(settingsManager, "package command");
	const packageManager = new DefaultPackageManager({ cwd, agentDir, settingsManager });

	packageManager.setProgressCallback((event) => {
		if (event.type === "start") {
			process.stdout.write(chalk.dim(`${event.message}\n`));
		}
	});

	try {
		switch (options.command) {
			case "install":
				await packageManager.install(source!, { local: options.local });
				packageManager.addSourceToSettings(source!, { local: options.local });
				console.log(chalk.green(`Installed ${source}`));
				return true;

			case "remove": {
				await packageManager.remove(source!, { local: options.local });
				const removed = packageManager.removeSourceFromSettings(source!, { local: options.local });
				if (!removed) {
					console.error(chalk.red(`No matching package found for ${source}`));
					process.exitCode = 1;
					return true;
				}
				console.log(chalk.green(`Removed ${source}`));
				return true;
			}

			case "list": {
				const globalSettings = settingsManager.getGlobalSettings();
				const projectSettings = settingsManager.getProjectSettings();
				const globalPackages = globalSettings.packages ?? [];
				const projectPackages = projectSettings.packages ?? [];

				if (globalPackages.length === 0 && projectPackages.length === 0) {
					console.log(chalk.dim("No packages installed."));
					return true;
				}

				const groups = [
					["user", "User packages:", globalPackages],
					["project", "Project packages:", projectPackages],
				] as const;
				for (const [scope, title, packages] of groups) {
					if (!packages.length) continue;
					if (scope === "project" && globalPackages.length > 0) console.log();
					console.log(chalk.bold(title));
					for (const pkg of packages) {
						const source = typeof pkg === "string" ? pkg : pkg.source;
						console.log(`  ${source}${typeof pkg === "object" ? " (filtered)" : ""}`);
						const path = packageManager.getInstalledPath(source, scope);
						if (path) console.log(chalk.dim(`    ${path}`));
					}
				}

				return true;
			}

			case "update":
				await packageManager.update(source);
				console.log(chalk.green(source ? `Updated ${source}` : "Updated packages"));
				return true;
		}
	} catch (error: unknown) {
		const message = error instanceof Error ? error.message : "Unknown package command error";
		console.error(chalk.red(`Error: ${message}`));
		process.exitCode = 1;
		return true;
	}
}
