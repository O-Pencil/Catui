/**
 * [WHO]: Resolves explicit per-role profile models, preserving the current model by default
 * [FROM]: SettingsManager agent-only settings and ModelRegistry model lookup
 * [TO]: SDK model selection and extension call bindings
 * [HERE]: core/runtime/model-routing.ts - synchronous selection without credential or model calls
 */
import type { Model } from "@catui/ai/types";
import type { ModelRegistry } from "../model-registry.js";
import type { ModelRole, Settings } from "../platform/config/settings-manager.js";

export function resolveRoleModel(
  role: ModelRole | undefined,
  profile: Pick<Settings, "routing"> | undefined,
  models: Pick<ModelRegistry, "find">,
  fallback?: Model<any>,
): Model<any> | undefined {
  if (!role || !profile?.routing || !Object.hasOwn(profile.routing, role)) return fallback;
  const value = profile.routing[role];
  if (value === "primary") return fallback;
  const slash = typeof value === "string" ? value.indexOf("/") : -1;
  if (!value || slash < 1 || slash === value.length - 1 || /\s/.test(value)) {
    throw new Error(`Set routing.${role} to provider/model or primary in your agent settings.`);
  }
  const model = models.find(value.slice(0, slash), value.slice(slash + 1));
  if (!model) throw new Error(`Unknown model for routing.${role}: ${value}`);
  return model;
}
