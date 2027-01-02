/**
 * [WHO]: Bound memory scope, ProgressiveRecallConfig, NanomemConfig and environment-independent embedded defaults
 * [FROM]: Depends on catui-protocol, Node path and comparison utilities, ./types.js
 * [TO]: Consumed by packages/mem-core/src/index.ts
 * [HERE]: packages/mem-core/src/config.ts - configuration management for memory system
 */


import type { AudienceAccess } from "catui-protocol";
import { isDeepStrictEqual } from "node:util";
import { homedir } from "node:os";
import { join } from "node:path";
import type { MemoryScope } from "./types.js";

export interface ProgressiveRecallConfig {
	/** Score threshold for Active tier — inject full detail */
	thresholdActive: number;
	/** Score threshold for Cue tier — inject name + summary + id */
	thresholdCue: number;
	/** Budget ratio for Active tier (default 0.15 = 15%) */
	budgetActive: number;
	/** Budget ratio for Cue tier (default 0.70 = 70%) */
	budgetCue: number;
	/** Force entries created within this many hours to Active tier */
	forceRecentHours: number;
	/** Force entries with importance >= this value to Active tier */
	forceImportanceMin: number;
}

export interface EmbeddingConfig {
	enabled: boolean;
	model: string;
	dim: number;
	autoSync: boolean;
}

/** Internal capability supplied only by the embedded directory owner. */
export const embeddedWrite = Symbol("beforeEmbeddedWrite");

export interface NanomemConfig {
	readonly [embeddedWrite]?: () => void;
	/** Live host capability. Never stored with memory rows. */
	readonly access?: AudienceAccess;
	memoryDir: string;
	tokenBudget: number;
	budget: { lessons: number; knowledge: number; events: number; episodes: number; preferences: number; work: number; facets: number };
	halfLife: Record<string, number>;
	maxEntries: { knowledge: number; lessons: number; events: number; preferences: number; work: number; facets: number };
	consolidationThreshold: number;
	/** Stanford-style retrieval scoring weights */
	scoreWeights: { recency: number; importance: number; relevance: number };
	/** Utility-weighted eviction: access frequency vs base impact */
	evictionWeights: { accessFrequency: number; baseImpact: number };
	/** Default scope for all operations */
	defaultScope?: MemoryScope;
	/** Locale for LLM prompts and injection templates */
	locale: "en" | "zh";
	/** Strength growth factor on each successful recall (spaced repetition) */
	strengthGrowthFactor: number;
	/** Progressive recall injection configuration */
	progressiveRecall: ProgressiveRecallConfig;
	/** Default forgetting windows for less important memories */
	forgetting: { ambientTtlDays: number; workTtlDays: number; reviveCooldownDays: number };
	/** Embedding configuration for semantic episodic/procedural recall */
	embeddings: EmbeddingConfig;
	/** Weight for SAL structural proximity boost in V2 recall scoring (0 = disabled). */
	structuralWeight: number;
}

const DEFAULT_BUDGET = {
	lessons: 0.18,
	knowledge: 0.17,
	events: 0.15,
	episodes: 0.18,
	preferences: 0.1,
	work: 0.2,
	facets: 0.12,
} as const;

const DEFAULT_HALF_LIFE: Record<string, number> = {
	lesson: 90,
	fact: 60,
	episode: 14,
	preference: 120,
	decision: 45,
	entity: 30,
	event: 180,
	work: 45,
	pattern: 180,
	struggle: 120,
};

const DEFAULT_MAX_ENTRIES = { knowledge: 1000, lessons: 500, events: 300, preferences: 200, work: 400, facets: 400 };
const DEFAULT_SCORE_WEIGHTS = { recency: 1, importance: 1, relevance: 1 };
const DEFAULT_EVICTION_WEIGHTS = { accessFrequency: 0.4, baseImpact: 0.6 };
const DEFAULT_PROGRESSIVE_RECALL: ProgressiveRecallConfig = {
	thresholdActive: 0.7,
	thresholdCue: 0.35,
	budgetActive: 0.15,
	budgetCue: 0.70,
	forceRecentHours: 24,
	forceImportanceMin: 9,
};
const DEFAULT_FORGETTING = {
	ambientTtlDays: 45,
	workTtlDays: 21,
	reviveCooldownDays: 7,
} as const;
const DEFAULT_EMBEDDINGS: EmbeddingConfig = {
	enabled: true,
	model: "local-hash-v1",
	dim: 256,
	autoSync: true,
};
const DEFAULT_STRUCTURAL_WEIGHT = 0.15;

function bindScope(scope?: MemoryScope, access?: AudienceAccess): MemoryScope | undefined {
	if (!access) {
		if (scope && ("origin" in scope || "visibility" in scope)) throw new Error("Audience access required");
		return scope;
	}
	const { origin } = access;
	if ((scope?.agentId !== undefined && scope.agentId !== origin.agentId)
		|| (scope && ("origin" in scope || "visibility" in scope)
			&& (!isDeepStrictEqual(scope.origin, origin) || !isDeepStrictEqual(scope.visibility, origin.audience)))) {
		throw new Error("Invalid memory audience binding");
	}
	return Object.freeze({ ...scope, agentId: origin.agentId, origin, visibility: origin.audience });
}

export function getConfig(overrides?: Partial<NanomemConfig>): NanomemConfig {
	const embedded = overrides?.[embeddedWrite];
	if (embedded && (!overrides.access || !overrides.memoryDir)) throw new Error("Missing embedded binding");
	const env: NodeJS.ProcessEnv = embedded ? {} : process.env;
	const tokenBudget = Number(env.NANOMEM_TOKEN_BUDGET) || 6000;
	const memoryDir = overrides?.memoryDir || env.NANOMEM_MEMORY_DIR || join(homedir(), ".nanomem", "memory");
	const locale = (env.NANOMEM_LOCALE as "en" | "zh") || overrides?.locale || "en";
	const embeddingsEnabled = env.NANOMEM_EMBEDDINGS_ENABLED;
	const embeddingsDim = Number(env.NANOMEM_EMBEDDINGS_DIM) || DEFAULT_EMBEDDINGS.dim;
	const embeddingsModel = env.NANOMEM_EMBEDDINGS_MODEL || DEFAULT_EMBEDDINGS.model;
	const config: NanomemConfig = {
		memoryDir,
		tokenBudget: overrides?.tokenBudget ?? tokenBudget,
		budget: overrides?.budget ?? { ...DEFAULT_BUDGET },
		halfLife: overrides?.halfLife ?? { ...DEFAULT_HALF_LIFE },
		maxEntries: overrides?.maxEntries ?? { ...DEFAULT_MAX_ENTRIES },
		consolidationThreshold: overrides?.consolidationThreshold ?? 10,
		scoreWeights: overrides?.scoreWeights ?? { ...DEFAULT_SCORE_WEIGHTS },
		evictionWeights: overrides?.evictionWeights ?? { ...DEFAULT_EVICTION_WEIGHTS },
		defaultScope: bindScope(overrides?.defaultScope, overrides?.access),
		locale,
		strengthGrowthFactor: overrides?.strengthGrowthFactor ?? 1.5,
		progressiveRecall: overrides?.progressiveRecall ?? { ...DEFAULT_PROGRESSIVE_RECALL },
		forgetting: overrides?.forgetting ?? { ...DEFAULT_FORGETTING },
		embeddings: overrides?.embeddings ?? {
			enabled: !embedded && (embeddingsEnabled ? embeddingsEnabled.toLowerCase() !== "false" : DEFAULT_EMBEDDINGS.enabled),
			model: embeddingsModel,
			dim: embeddingsDim,
			autoSync: !embedded && DEFAULT_EMBEDDINGS.autoSync,
		},
		structuralWeight: overrides?.access ? 0 : overrides?.structuralWeight ?? DEFAULT_STRUCTURAL_WEIGHT,
	};
	if (embedded) Object.defineProperty(config, embeddedWrite, { value: embedded });
	if (overrides?.access) Object.defineProperty(config, "access", { value: overrides.access });
	return config;
}
