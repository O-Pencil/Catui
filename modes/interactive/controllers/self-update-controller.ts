/**
 * [WHO]: Provides SelfUpdateController, SelfUpdateContext — version check / update / reinstall / restart
 * [FROM]: Depends on @catui/tui (Container/Text/Spacer), config (VERSION/PACKAGE_NAME),
 *         theme, components/update-progress, controllers/release-channel, node:child_process (spawn)
 * [TO]: Consumed by modes/interactive/interactive-mode.ts (constructs one, delegates /update, /reinstall, startup check)
 * [HERE]: modes/interactive/controllers/self-update-controller.ts — update prompts, progress and restart UI
 *
 * Extracted from InteractiveMode (P5 self-update). Owns the GitHub Releases-based update/reinstall workflow
 * and the startup version check — an ops flow that happens to use the TUI for prompts. Reads chat
 * container / render / settings / selector through a narrow SelfUpdateContext (no InteractiveMode
 * reference). Owns estimated progress disposal and cached-chat refreshes. P5 keeps it inside
 * modes/interactive; only a second mode consumer would justify moving it to modes/_shell/update.
 */

import { spawn } from "node:child_process";
import { CachedContainer, type Container, Spacer, Text } from "@catui/tui";
import { PACKAGE_NAME, VERSION } from "../../../config.js";
import { UpdateProgressComponent } from "../components/update-progress.js";
import { theme, type ThemeColor } from "../theme/theme.js";
import { fetchLatestRelease, type LatestRelease, RELEASES_PAGE_URL } from "./release-channel.js";

function spawnNpm(args: string[]) {
  if (process.platform === "win32") {
    // On Windows, use shell mode with a single string to avoid DEP0190 warning.
    // We quote arguments that contain spaces.
    const fullCommand = ["npm", ...args]
      .map((arg) => (arg.includes(" ") ? `"${arg}"` : arg))
      .join(" ");

    return spawn(fullCommand, {
      stdio: ["ignore", "pipe", "pipe"],
      env: process.env,
      shell: true,
    });
  }

  return spawn("npm", args, {
    stdio: ["ignore", "pipe", "pipe"],
    env: process.env,
  });
}

function installRelease(tarballUrl: string) {
  return spawnNpm(["install", "-g", "--force", tarballUrl]);
}

/** Narrow capability seam: the chat/render/settings/selector capabilities the updater needs. */
export interface SelfUpdateContext {
  /** The chat container the updater renders progress/results into. */
  getChatContainer(): Container;
  /** Request a TUI re-render. */
  requestRender(): void;
  getAutoUpdate(): "always" | "prompt" | "never";
  getSkippedVersion(): string | undefined;
  setSkippedVersion(version: string | undefined): void;
  setAutoUpdate(mode: "always" | "prompt" | "never"): void;
  /** Present a selector overlay (delegates to the extension-selector UI). */
  showSelector(title: string, options: string[]): Promise<string | undefined>;
}

/** Background auto-update polling interval: 30 minutes (CC-aligned). */
const AUTO_UPDATE_INTERVAL_MS = 30 * 60 * 1000;

export class SelfUpdateController {
  private readonly activeProgress = new Set<UpdateProgressComponent>();
  private pollTimer: ReturnType<typeof setInterval> | null = null;
  /** Version we already installed silently this session — the running VERSION stays
   *  stale until restart, so without this the 30-min poll would reinstall forever. */
  private lastSilentInstallVersion: string | undefined = undefined;

  constructor(private readonly ctx: SelfUpdateContext) {}

  private get chat(): Container {
    return this.ctx.getChatContainer();
  }

  private render(): void {
    this.ctx.requestRender();
  }

  private appendLine(color: ThemeColor, message: string): void {
    this.chat.addChild(new Text(theme.fg(color, message), 1, 0));
  }

  private renderProgress(progress: UpdateProgressComponent): void {
    if (this.chat instanceof CachedContainer) this.chat.markDirty(progress);
    this.render();
  }

  // ----- public surface (called by mount) -----

  async handleUpdateCommand(): Promise<void> {
    this.chat.addChild(new Spacer(1));
    this.appendLine("accent", "◌ Checking for updates...");
    this.render();

    try {
      const release = await fetchLatestRelease();
      if (!release) {
        throw new Error("Failed to check for updates");
      }

      const latestVersion = release.version;
      const currentVersion = VERSION;
      const versionComparison = this.compareVersion(latestVersion, currentVersion);

      const lines: string[] = [];
      lines.push(theme.fg("accent", "◌ Catui Update Checker"));
      lines.push("");
      lines.push(`Current version: ${theme.fg("dim", currentVersion)}`);
      lines.push(
        `Latest version:  ${theme.fg(
          versionComparison > 0 ? "success" : "dim",
          latestVersion,
        )}`,
      );
      lines.push("");

      if (versionComparison > 0) {
        lines.push(theme.fg("success", `✦ New version ${latestVersion} available!`));
        lines.push("");

        this.chat.addChild(new Spacer(1));
        this.chat.addChild(new Text(lines.join("\n"), 1, 0));
        this.render();

        // Show interactive update options
        await this.showUpdateOptions(release);
        return;
      } else if (versionComparison < 0) {
        lines.push(theme.fg("success", "✦ You're ahead!"));
        lines.push("");
        lines.push(
          theme.fg(
            "dim",
            "You're running a pre-release or newer version than the latest GitHub release.",
          ),
        );
      } else {
        lines.push(theme.fg("success", "✦ Up to date!"));
        lines.push("");
        lines.push(
          theme.fg("dim", "You're running the latest version of Catui."),
        );
      }

      this.chat.addChild(new Spacer(1));
      this.chat.addChild(new Text(lines.join("\n"), 1, 0));
    } catch (error) {
      this.chat.addChild(new Spacer(1));
      this.appendLine("warning", `× Update failed: ${error instanceof Error ? error.message : "Unknown error"}`);
      this.appendLine("dim", `Visit ${RELEASES_PAGE_URL} to check manually`);
    }

    this.render();
  }

  /**
   * Handle /reinstall command - force clean reinstall.
   */
  async handleReinstallCommand(): Promise<void> {
    this.chat.addChild(new Spacer(1));
    this.appendLine("accent", "◌ Force Reinstalling Catui...");
    this.appendLine("dim", "This will uninstall and reinstall with cache cleared.");
    this.render();

    let installTarget: string | undefined;
    try {
      installTarget = (await fetchLatestRelease())?.tarballUrl;
    } catch {
      installTarget = undefined;
    }
    if (!installTarget) {
      this.appendLine("warning", `× Could not find the latest GitHub release. Check ${RELEASES_PAGE_URL}`);
      this.render();
      return;
    }

    // Step 1: Uninstall
    const uninstall = spawnNpm(["uninstall", "-g", PACKAGE_NAME]);

    uninstall.on("close", (code) => {
      if (code !== 0) {
        this.appendLine("warning", `× Uninstall failed (exit code ${code}), continuing anyway...`);
        this.render();
      }

      // Step 2: Clear cache
      this.appendLine("dim", "◌ Clearing npm cache...");
      this.render();

      const cacheClean = spawnNpm(["cache", "clean", "--force"]);

      cacheClean.on("close", () => {
        // Step 3: Reinstall
        this.appendLine("dim", "◌ Installing latest version...");
        this.render();

        const install = installRelease(installTarget);

        install.on("close", (installCode) => {
          if (installCode === 0) {
            this.appendLine("success", "☻ Catui reinstalled successfully!");
            this.appendLine("accent", "Press 'R' to restart Catui");
            this.render();

            void this.waitForRestart(false);
          } else {
            this.appendLine("warning", `× Reinstall failed (exit code ${installCode})`);
            this.appendLine("dim", `Try running manually: npm uninstall -g ${PACKAGE_NAME} && npm install -g ${installTarget}`);
            this.render();
          }
        });

        install.on("error", (err) => {
          this.appendLine("warning", `× Install failed: ${err.message}`);
          this.render();
        });
      });
    });

    uninstall.on("error", (err) => {
      this.appendLine("warning", `× Uninstall failed: ${err.message}`);
      this.render();
    });
  }

  private shouldOfferUpdate(release: LatestRelease | undefined): release is LatestRelease {
    if (!release || this.ctx.getSkippedVersion() === release.version) return false;
    return this.compareVersion(release.version, VERSION) > 0;
  }

  private updateTitle(latestVersion: string): string {
    return `${theme.fg("accent", "↑ Update available")}\n${theme.fg("dim", `v${VERSION} → v${latestVersion}`)}`;
  }

  /**
   * Check for updates on startup.
   * - "always": silently install in background, notify user when done.
   * - "prompt": show selector dialog asking user what to do.
   * - "never": no-op.
   */
  async checkAutoUpdateOnStartup(): Promise<void> {
    const autoUpdate = this.ctx.getAutoUpdate();
    if (autoUpdate === "never") return;

    try {
      const release = await this.fetchLatestReleaseIfAllowed();
      if (!this.shouldOfferUpdate(release)) return;
      const latestVersion = release.version;

      if (autoUpdate === "always") {
        // Silent background install — no prompt, no interaction
        await this.silentInstall(release);
        return;
      }

      // "prompt" mode: show selector dialog
      const title = this.updateTitle(latestVersion);

      const choice = await this.ctx.showSelector(title, [
        "Update now and restart",
        "Continue without updating",
        "Skip this version",
      ]);

      if (!choice) return;

      if (choice.includes("Update now")) {
        await this.performUpdate(release);
      } else if (choice.includes("Skip")) {
        this.ctx.setSkippedVersion(latestVersion);
        this.chat.addChild(new Spacer(1));
        this.appendLine("dim", `» Skipped version ${latestVersion}. You won't be prompted again.`);
        this.render();
      }
    } catch {
      // Silently fail — don't block user
    }
  }

  /**
   * Start background polling for updates (every 30 minutes).
   * Only active when autoUpdate is "always".
   */
  startBackgroundPolling(): void {
    if (this.ctx.getAutoUpdate() !== "always") return;
    if (this.pollTimer) return; // already running

    this.pollTimer = setInterval(async () => {
      try {
        const release = await this.fetchLatestReleaseIfAllowed();
        if (!this.shouldOfferUpdate(release)) return;
        const latestVersion = release.version;

        // Already installed this version this session (awaiting restart) — don't
        // reinstall it every 30 minutes.
        if (latestVersion === this.lastSilentInstallVersion) return;

        await this.silentInstall(release);
      } catch {
        // Silently fail — don't disturb user
      }
    }, AUTO_UPDATE_INTERVAL_MS);
  }

  /**
   * Stop background polling (called on shutdown).
   */
  stopBackgroundPolling(): void {
    for (const progress of this.activeProgress) progress.dispose();
    this.activeProgress.clear();
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }

  /**
   * Fetch the latest GitHub Release unless the user disabled version checks.
   */
  private async fetchLatestReleaseIfAllowed(): Promise<LatestRelease | undefined> {
    if (process.env.CATUI_SKIP_VERSION_CHECK || process.env.CATUI_OFFLINE)
      return undefined;

    return fetchLatestRelease();
  }

  /**
   * Silently install update in background. On success, show a persistent
   * notification banner. No interactive prompts — user discovers it passively.
   */
  private async silentInstall(release: LatestRelease): Promise<void> {
    const latestVersion = release.version;
    return new Promise((resolve) => {
      const child = installRelease(release.tarballUrl);
      child.stdout?.resume();
      child.stderr?.resume();
      let settled = false;
      child.on("close", (code) => {
        if (settled) return;
        settled = true;
        if (code === 0) this.lastSilentInstallVersion = latestVersion;
        this.chat.addChild(new Spacer(1));
        this.chat.addChild(new Text(code === 0
          ? `${theme.fg("success", "☻ Update installed")}\n${theme.fg("dim", `v${latestVersion} · Restart to apply.`)}`
          : `${theme.fg("error", "× Background update failed")}\n${theme.fg("dim", `Exit code ${code} · /update to retry`)}`, 1, 0));
        this.render();
        resolve();
      });
      child.on("error", () => { settled = true; resolve(); });
    });
  }

  /**
   * Show interactive update options when a new version is available.
   */
  private async showUpdateOptions(release: LatestRelease): Promise<void> {
    const latestVersion = release.version;
    const autoUpdate = this.ctx.getAutoUpdate();
    const skipped = this.ctx.getSkippedVersion() === latestVersion;
    let choice: string | undefined;
    if (skipped) {
      const title = [
        theme.fg("accent", "Update Skipped"),
        "",
        theme.fg("dim", `You previously chose to skip version ${latestVersion}.`),
        theme.fg("dim", `Current: ${VERSION}`),
        theme.fg("success", `Latest:  ${latestVersion}`),
        "",
        theme.fg("dim", "What would you like to do?"),
      ].join("\n");
      choice = await this.ctx.showSelector(title, [
        "1. Update now",
        "2. Clear skip and enable auto-update",
        "3. Continue without updating",
      ]);
    } else {
      const title = this.updateTitle(latestVersion);
      const enabled = autoUpdate === "always";
      const subtitle = enabled
        ? theme.fg("success", "● Auto-update is enabled")
        : theme.fg("dim", "○ Auto-update is disabled");
      choice = await this.ctx.showSelector(`${title}\n\n${subtitle}`, [
        "1. Update now and restart",
        "2. Exit and I'll update manually",
        "3. Skip this version",
        enabled ? "4. Disable auto-update" : "4. Enable auto-update",
      ]);
    }

    if (!choice) {
      this.appendLine("dim", "Returning to chat...");
      this.render();
    } else if (choice.includes("Update now")) {
      await this.performUpdate(release);
    } else if (skipped && !choice.includes("Clear skip")) {
      this.appendLine("dim", "Continuing without update...");
      this.render();
    } else if (skipped || choice.includes("Enable auto-update")) {
      if (skipped) this.ctx.setSkippedVersion(undefined);
      this.ctx.setAutoUpdate("always");
      this.chat.addChild(new Spacer(1));
      this.appendLine("success", skipped
        ? "☻ Skip cleared! Auto-update enabled. Catui will check for updates on startup."
        : "☻ Auto-update enabled! Catui will check for updates on startup.");
      this.render();
      await this.performUpdate(release);
    } else if (choice.includes("Exit")) {
      await this.showManualUpdate(release);
      process.exit(0);
    } else if (choice.includes("Skip")) {
      this.ctx.setSkippedVersion(latestVersion);
      this.chat.addChild(new Spacer(1));
      this.appendLine("dim", `» Skipped version ${latestVersion}. You won't be prompted for this version again.`);
      this.appendLine("dim", "   You can clear this skip later from settings.");
      this.render();
    } else if (choice.includes("Disable auto-update")) {
      this.ctx.setAutoUpdate("prompt");
      this.chat.addChild(new Spacer(1));
      this.appendLine("dim", "☻ Auto-update disabled. You'll be prompted when updates are available.");
      this.render();
    }
  }

  private showManualUpdate(release: LatestRelease): Promise<void> {
    this.chat.addChild(new Spacer(1));
    this.appendLine("accent", "◌ Exiting. Run this command to update:");
    this.appendLine("dim", `  npm install -g ${release.tarballUrl}`);
    this.render();
    return new Promise((resolve) => setTimeout(resolve, 2000));
  }

  /**
   * Install the selected release tarball.
   */
  private async performUpdate(release: LatestRelease, retryCount = 0): Promise<void> {
    const latestVersion = release.version;
    this.chat.addChild(new Spacer(1));
    const progress = new UpdateProgressComponent(VERSION, latestVersion, () => this.renderProgress(progress));
    this.activeProgress.add(progress);
    this.chat.addChild(progress);
    this.render();

    return new Promise((resolve) => {
      const child = installRelease(release.tarballUrl);
      child.stdout?.resume();

      let errorOutput = "";
      let settled = false;

      child.stderr?.on("data", (data: Buffer) => {
        errorOutput += data.toString();
      });

      // Both error and close can fire for one child process.
      const finish = (success: boolean) => {
        if (settled) return false;
        settled = true;
        progress.finish(success);
        this.activeProgress.delete(progress);
        this.renderProgress(progress);
        return true;
      };
      const fail = (message: string, detail: string) => {
        this.appendLine("warning", message);
        this.appendLine("dim", detail);
        this.render();
        resolve();
        void this.showRetryOptions(release, retryCount);
      };

      child.on("close", async (code) => {
        if (!finish(code === 0)) return;
        if (code === 0) {
          this.chat.addChild(new Spacer(1));
          this.appendLine("dim", "R restart · Ctrl+C exit");
          this.render();
          this.waitForRestart(true).then(() => resolve());
        } else {
          const detail = errorOutput.trim().split("\n").slice(-5).join("\n");
          fail(`× Update failed (exit code ${code})`, detail || "This may be a network issue or permissions problem.");
        }
      });

      child.on("error", async (err) => {
        if (!finish(false)) return;
        fail(`× Failed to run npm: ${err.message}`, "Make sure npm is installed and in your PATH.");
      });
    });
  }

  private async waitForRestart(announce: boolean): Promise<void> {
    const key = await this.waitForKeyPress(["r", "R", "q", "Q", "\x03"] as const);
    if (key === "r" || key === "R") {
      if (announce) {
        this.appendLine("dim", "◌ Restarting Catui...");
        this.render();
      }
      this.restartCatui();
    } else {
      process.exit(0);
    }
  }

  /**
   * Show retry options after a failed update attempt.
   */
  private async showRetryOptions(release: LatestRelease, retryCount: number): Promise<void> {
    await new Promise((r) => setTimeout(r, 500));

    const options: string[] = ["1. Try again", "2. Exit and update manually"];
    const choice = await this.ctx.showSelector(
      `${theme.fg("accent", "Update Failed")}\n\n${theme.fg("dim", "What would you like to do?")}`,
      options,
    );

    if (choice?.includes("Try again")) {
      if (retryCount < 3) {
        await this.performUpdate(release, retryCount + 1);
      } else {
        this.appendLine("dim", "Multiple retry attempts failed. Please try updating manually.");
        this.appendLine("dim", `  npm install -g ${release.tarballUrl}`);
        this.render();
      }
    } else {
      await this.showManualUpdate(release);
      process.exit(0);
    }
  }

  /**
   * Wait for a specific key press from user.
   * Falls back to selector UI if TTY is not available.
   */
  private async waitForKeyPress<T extends readonly string[]>(keys: T): Promise<T[number] | "\x03" | null> {
    // Check if we're in a TTY environment
    if (!process.stdin.isTTY) {
      // Fall back to selector UI
      const options = keys
        .filter((k) => k !== "\x03")
        .map((k) => `Press '${k}'`);
      options.push("Cancel");

      const choice = await this.ctx.showSelector(
        theme.fg("accent", "Restart Options"),
        options,
      );

      if (!choice || choice.includes("Cancel")) {
        return "\x03";
      }

      const selectedKey = keys.find((k) => choice.includes(k));
      return (selectedKey as T[number]) ?? "\x03";
    }

    return new Promise((resolve) => {
      const stdin = process.stdin;
      const originalRawMode = stdin.isRaw;

      const cleanup = () => {
        try {
          if (stdin.isTTY) {
            stdin.setRawMode(originalRawMode);
          }
        } catch {
          // Ignore errors when restoring raw mode
        }
        stdin.pause();
        stdin.removeListener("data", onData);
      };

      const onData = (data: Buffer) => {
        const key = data.toString();
        // Check for Ctrl+C or matching keys
        if (key === "\x03" || keys.includes(key as T[number])) {
          cleanup();
          resolve(key === "\x03" ? "\x03" : (key as T[number]));
        }
      };

      try {
        stdin.setRawMode(true);
        stdin.resume();
        stdin.on("data", onData);
      } catch (err) {
        cleanup();
        resolve(null);
      }
    });
  }

  /**
   * Restart Catui by spawning a new process.
   * Tries to detect the correct command to restart.
   */
  private restartCatui(): void {
    const [launcher, ...args] = process.argv;
    const command = launcher.includes("catui") ? launcher : process.execPath;
    spawn(command, args, { detached: true, stdio: "ignore" }).unref();
    process.exit(0);
  }

  /**
   * Compare two version strings (semver style).
   * Returns: 1 if v1 > v2, -1 if v1 < v2, 0 if equal
   */
  private compareVersion(v1: string, v2: string): number {
    const parts1 = v1.split(".").map(Number);
    const parts2 = v2.split(".").map(Number);

    for (let i = 0; i < Math.max(parts1.length, parts2.length); i++) {
      const p1 = parts1[i] ?? 0;
      const p2 = parts2[i] ?? 0;
      if (p1 > p2) return 1;
      if (p1 < p2) return -1;
    }
    return 0;
  }
}
