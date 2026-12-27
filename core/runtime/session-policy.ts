/**
 * [WHO]: SessionLimits, restoreLimits, guardSessionLimits, resumeArguments
 * [FROM]: Local profile storage, session metadata and base tool names
 * [TO]: CLI bootstrap and in-process session switches
 * [HERE]: core/runtime/session-policy.ts - remember restrictions separately from untrusted transcripts
 */
import { createHash, randomUUID } from "node:crypto";
import { closeSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { SessionHeader, SessionManager } from "../session/session-manager.js";
import { allTools, type ToolName } from "../tools/index.js";
import type { ToolPermission } from "./tool-permission.js";

export interface SessionLimits {
  permission?: ToolPermission;
  tools?: ToolName[];
  noTools?: boolean;
  noMcp?: boolean;
  noExtensions?: boolean;
  noSkills?: boolean;
  noPromptTemplates?: boolean;
  noThemes?: boolean;
  offline?: boolean;
  mcpStartup?: "lazy" | "eager";
  memory?: "off" | "read-only" | "auto";
  memoryScope?: "project" | "agent";
}

const flags = ["noMcp", "noExtensions", "noSkills", "noPromptTemplates", "noThemes", "offline"] as const;
const permissions = ["read-only", "workspace-write", "ask"];
const memory = ["off", "read-only", "auto"];

function normalize(limits: SessionLimits): SessionLimits {
  const result: SessionLimits = {};
  if (!limits || typeof limits !== "object" || Array.isArray(limits)) throw new Error("Invalid session policy");
  if (limits.permission !== undefined) {
    if (!permissions.includes(limits.permission)) throw new Error("Invalid saved permission");
    result.permission = limits.permission;
  }
  if (limits.tools !== undefined || limits.noTools) {
    const list = limits.tools ?? [];
    if (!Array.isArray(list) || list.some(name => typeof name !== "string" || !Object.hasOwn(allTools, name))) {
      throw new Error("Invalid saved tool list");
    }
    result.tools = [...new Set(list)].sort();
    if (!result.tools.length) result.noTools = true;
  }
  for (const key of flags) if (limits[key]) result[key] = true;
  if (limits.mcpStartup === "lazy") result.mcpStartup = "lazy";
  if (limits.memory !== undefined) {
    if (!memory.includes(limits.memory)) throw new Error("Invalid memory mode");
    if (limits.memory !== "auto") result.memory = limits.memory;
  }
  if (limits.memoryScope === "project") result.memoryScope = "project";
  return result;
}

function file(dir: string, id: string): string {
  return join(dir, "session-policies", createHash("sha256").update(id).digest("hex") + ".json");
}

// A fork only inherits restrictions. Never execute instructions or load settings from a parent path.
function parentHeader(path?: string): SessionHeader | undefined {
  if (!path) return;
  try {
    if (!lstatSync(path).isFile()) return;
    const fd = openSync(path, "r");
    try {
      const bytes = Buffer.alloc(16384);
      const row = JSON.parse(bytes.toString("utf8", 0, readSync(fd, bytes)).split("\n")[0]);
      if (row?.type === "session" && typeof row.id === "string") return row;
    } finally { closeSync(fd); }
  } catch { /* A parent can be unavailable after a move or recovery. */ }
  return;
}

function saved(dir: string, header: SessionHeader): SessionLimits {
  let current: SessionHeader | undefined = header;
  const visited = new Set<string>();
  while (current && !visited.has(current.id)) {
    if (visited.size >= 32) throw new Error("Too many session ancestors to verify permissions");
    visited.add(current.id);
    const path = file(dir, current.id);
    try {
      const raw = JSON.parse(readFileSync(path, "utf8"));
      if (JSON.stringify(normalize(raw)) !== JSON.stringify(raw)) throw new Error("Invalid session restrictions");
      return raw;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
    current = parentHeader(current.parentSession);
  }
  return {};
}

function combine(base: SessionLimits, incoming: SessionLimits): SessionLimits {
  const policy = normalize(incoming);
  if (base.permission && policy.permission !== base.permission) {
    if (policy.permission && policy.permission !== "read-only") throw new Error("Changing the permission profile requires --reset-session-policy");
    policy.permission ??= base.permission;
  }
  if (base.tools) policy.tools = policy.tools?.filter(tool => base.tools!.includes(tool)) ?? base.tools;
  for (const key of flags) if (base[key]) policy[key] = true;
  if (base.memory && memory.indexOf(base.memory) < memory.indexOf(policy.memory ?? "auto")) policy.memory = base.memory;
  if (base.memoryScope) policy.memoryScope = base.memoryScope;
  if (base.mcpStartup) policy.mcpStartup = base.mcpStartup;
  return normalize(policy);
}

function checkForeground(id: string): void {
  if (process.env.CATUI_PARENT_SESSIONS?.split(",").includes(id)) {
    throw new Error("Return to this running session by exiting the foreground session.");
  }
}

export function restoreLimits(dir: string, manager: SessionManager, requested: SessionLimits, reset = false): SessionLimits {
  const header = manager.getHeader();
  if (header) checkForeground(header.id);
  return reset || !header || !manager.isPersisted() ? normalize(requested) : combine(saved(dir, header), requested);
}

export function guardSessionLimits(dir: string, manager: SessionManager, limits: SessionLimits, reset = false): void {
  const persist = manager.isPersisted();
  const policy = normalize(limits);
  const json = JSON.stringify(policy);
  const apply = (id: string, header: SessionHeader, override = false) => {
    checkForeground(id);
    if (!override && JSON.stringify(combine(saved(dir, header), policy)) !== json) {
      throw new Error("This session has stricter limits. Reopen it with catui --session in a new process.");
    }
    if (!persist || (json === "{}" && !override)) return;
    const path = file(dir, id);
    mkdirSync(join(dir, "session-policies"), { recursive: true, mode: 0o700 });
    const tmp = path + "." + randomUUID();
    writeFileSync(tmp, json, { mode: 0o600, flag: "wx" });
    renameSync(tmp, path);
  };
  const header = manager.getHeader();
  if (persist && header) apply(header.id, header, reset);
  manager.setSessionGuard((id, header) => apply(id, header));
}

export function resumeArguments(limits: SessionLimits): string[] {
  const args: string[] = [];
  if (limits.permission) args.push("--permission", limits.permission);
  if (limits.tools?.length) args.push("--tools", limits.tools.join(","));
  else if (limits.noTools || limits.tools) args.push("--no-tools");
  if (limits.noExtensions) args.push("--no-extensions");
  if (limits.noMcp) args.push("--no-mcp");
  if (limits.offline) args.push("--offline");
  if (limits.noThemes) args.push("--no-themes");
  if (limits.mcpStartup === "lazy") args.push("--mcp-startup", "lazy");
  if (limits.noSkills) args.push("--no-skills");
  if (limits.noPromptTemplates) args.push("--no-prompt-templates");
  if (limits.memory) args.push("--memory", limits.memory);
  if (limits.memoryScope) args.push("--memory-scope", limits.memoryScope);
  return args;
}
