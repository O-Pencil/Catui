/**
 * [WHO]: GoogleVertexOptions, streamGoogleVertex, streamSimpleGoogleVertex
 * [FROM]: @google/genai, project and location settings and the shared Google SDK stream
 * [TO]: Lazy google-vertex registration and direct provider users
 * [HERE]: core/lib/ai/src/providers/google-vertex.ts - Vertex client and cloud settings
 */

import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import type { Model, SimpleStreamOptions, StreamFunction, StreamOptions } from "../types.js";
import type { GoogleThinkingLevel } from "./google-gemini-cli.js";
import { buildGoogleOptions, streamGoogleSdk } from "./google-sdk.js";

export interface GoogleVertexOptions extends StreamOptions {
	toolChoice?: "auto" | "none" | "any";
	thinking?: {
		enabled: boolean;
		budgetTokens?: number; // -1 for dynamic, 0 to disable
		level?: GoogleThinkingLevel;
	};
	project?: string;
	location?: string;
}

const API_VERSION = "v1";

const THINKING_LEVEL_MAP: Record<GoogleThinkingLevel, ThinkingLevel> = {
	THINKING_LEVEL_UNSPECIFIED: ThinkingLevel.THINKING_LEVEL_UNSPECIFIED,
	MINIMAL: ThinkingLevel.MINIMAL,
	LOW: ThinkingLevel.LOW,
	MEDIUM: ThinkingLevel.MEDIUM,
	HIGH: ThinkingLevel.HIGH,
};

// Counter for generating unique tool call IDs
let toolCallCounter = 0;

export const streamGoogleVertex: StreamFunction<"google-vertex", GoogleVertexOptions> = (model, context, options) =>
	streamGoogleSdk(model, context, options, {
		api: "google-vertex",
		createClient: () => createClient(model, resolveProject(options), resolveLocation(options), options?.headers),
		nextToolCallNumber: () => ++toolCallCounter,
		thinkingLevel: (level) => THINKING_LEVEL_MAP[level],
	});

export const streamSimpleGoogleVertex: StreamFunction<"google-vertex", SimpleStreamOptions> = (model, context, options) =>
	streamGoogleVertex(model, context, buildGoogleOptions(model, options));

function createClient(
	model: Model<"google-vertex">,
	project: string,
	location: string,
	optionsHeaders?: Record<string, string>,
): GoogleGenAI {
	const httpOptions: { headers?: Record<string, string> } = {};

	if (model.headers || optionsHeaders) {
		httpOptions.headers = { ...model.headers, ...optionsHeaders };
	}

	const hasHttpOptions = Object.values(httpOptions).some(Boolean);

	return new GoogleGenAI({
		vertexai: true,
		project,
		location,
		apiVersion: API_VERSION,
		httpOptions: hasHttpOptions ? httpOptions : undefined,
	});
}

function resolveProject(options?: GoogleVertexOptions): string {
	const project = options?.project || process.env.GOOGLE_CLOUD_PROJECT || process.env.GCLOUD_PROJECT;
	if (!project) {
		throw new Error(
			"Vertex AI requires a project ID. Set GOOGLE_CLOUD_PROJECT/GCLOUD_PROJECT or pass project in options.",
		);
	}
	return project;
}

function resolveLocation(options?: GoogleVertexOptions): string {
	const location = options?.location || process.env.GOOGLE_CLOUD_LOCATION;
	if (!location) {
		throw new Error("Vertex AI requires a location. Set GOOGLE_CLOUD_LOCATION or pass location in options.");
	}
	return location;
}
