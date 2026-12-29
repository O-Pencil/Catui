/**
 * [WHO]: getEnvApiKey, stream, streamSimple, complete, completeSimple, RetryOptions
 * [FROM]: Depends on ./api-registry.js, providers/register-builtins.js, stream-message.js and utils/http-proxy.js
 * [TO]: Consumed by core/lib/ai/src/index.ts
 * [HERE]: core/lib/ai/src/stream.ts - provider streaming entrypoint with lazy provider resolution, retry, abort, and factory-error event handling
 */

import "./providers/register-builtins.js";
import "./utils/http-proxy.js";

import { createOutput, MISSING_RESULT, streamError } from "./stream-message.js";
import { ensureApiProvider } from "./api-registry.js";
import type {
	Api,
	AssistantMessage,
	AssistantMessageEvent,
	AssistantMessageEventStreamContract,
	Context,
	Model,
	ProviderStreamOptions,
	SimpleStreamOptions,
} from "./types.js";
import { AssistantMessageEventStream } from "./utils/event-stream.js";
import { isContextOverflow } from "./utils/overflow.js";

export { getEnvApiKey } from "./env-api-keys.js";

// =============================================================================
// Retry Configuration
// =============================================================================

export interface RetryOptions {
	/** Maximum number of retry attempts (default: 3). Ignored when persistentRetry is true. */
	maxRetries?: number;
	/** Base delay in ms for exponential backoff (default: 1000) */
	baseDelayMs?: number;
	/** Maximum delay cap in ms (default: 30000, or 300000 for persistentRetry) */
	maxDelayMs?: number;
	/** Whether to add jitter to avoid thundering herd (default: true) */
	jitter?: boolean;
	/**
	 * Persistent/unattended retry mode for 429/529 overload errors.
	 * When true, retries indefinitely with capped backoff and periodic heartbeat yields.
	 * Only applies to overload errors (429, 529); other retriable errors still respect maxRetries.
	 */
	persistentRetry?: boolean;
	/** Heartbeat interval in ms during persistent retry to prevent idle timeouts (default: 30000) */
	heartbeatMs?: number;
}

const DEFAULT_RETRY_OPTIONS: Required<RetryOptions> = {
	maxRetries: 3,
	baseDelayMs: 1000,
	maxDelayMs: 30000,
	jitter: true,
	persistentRetry: false,
	heartbeatMs: 30000,
};

/** Status codes and patterns that indicate a retriable error */
const RETRIABLE_STATUS_CODES = new Set([429, 500, 502, 503, 504, 529]);
const RETRIABLE_ERROR_PATTERNS = [
	/ECONNRESET/i,
	/ETIMEDOUT/i,
	/ECONNREFUSED/i,
	/socket hang up/i,
	/fetch failed/i,
	/network/i,
	/aborted/i,
	/without a final assistant message/i,
];

/**
 * Check if an assistant message error is retriable.
 * Context overflow errors are NOT retriable — they need compaction.
 */
function isRetriableStreamError(message: AssistantMessage): boolean {
	if (message.stopReason !== "error" || !message.errorMessage) return false;

	// Context overflow is never retriable
	if (isContextOverflow(message)) return false;

	const errMsg = message.errorMessage;

	// Check for retriable status codes embedded in error messages
	const statusMatch = errMsg.match(/^([45]\d\d)\b/);
	if (statusMatch) {
		const statusCode = parseInt(statusMatch[1], 10);
		return RETRIABLE_STATUS_CODES.has(statusCode);
	}

	// Check for retriable error patterns
	return RETRIABLE_ERROR_PATTERNS.some((p) => p.test(errMsg));
}

/**
 * Calculate delay for retry attempt with exponential backoff + optional jitter.
 */
function calculateDelay(attempt: number, options: Required<RetryOptions>): number {
	const exponentialDelay = options.baseDelayMs * Math.pow(2, attempt);
	const cappedDelay = Math.min(exponentialDelay, options.maxDelayMs);

	if (options.jitter) {
		// Full jitter: random between 0 and capped delay
		return Math.floor(Math.random() * cappedDelay);
	}
	return cappedDelay;
}

/**
 * Extract retry-after delay from HTTP headers or error message text.
 * Checks structured headers first (reliable), falls back to message regex (fragile).
 */
function extractRetryAfterMs(errorMessage: string, errorHeaders?: Record<string, string>): number | undefined {
	// 1. Check structured HTTP headers first (most reliable)
	if (errorHeaders) {
		const headerValue = errorHeaders["retry-after"] ?? errorHeaders["Retry-After"];
		if (headerValue) {
			const seconds = parseInt(headerValue, 10);
			if (!isNaN(seconds)) return seconds * 1000;
		}
	}
	// 2. Fallback: parse from error message text (fragile, provider-dependent)
	const match = errorMessage.match(/retry[_-]after[:\s]+(\d+)/i);
	if (match) {
		return parseInt(match[1], 10) * 1000;
	}
	return undefined;
}

/**
 * Check if an error is an overload/rate-limit error (429 or 529).
 * These are eligible for persistent retry mode.
 */
function isOverloadError(message: AssistantMessage): boolean {
	return /^[45]29\b/.test(message.errorMessage ?? "");
}

function getRetryDelayMs(
	message: AssistantMessage,
	attempt: number,
	retryOptions: Required<RetryOptions>,
): number | undefined {
	if (!isRetriableStreamError(message)) return undefined;
	const overload = isOverloadError(message);
	const persistent = overload && retryOptions.persistentRetry;
	if (!persistent && attempt >= retryOptions.maxRetries) return undefined;
	if (overload) {
		const delay = extractRetryAfterMs(message.errorMessage ?? "", message.errorHeaders);
		if (delay !== undefined) return delay;
	}
	// Persistent overload retries retain a five-minute minimum backoff cap.
	return calculateDelay(attempt, persistent
		? { ...retryOptions, maxDelayMs: Math.max(retryOptions.maxDelayMs, 300_000) }
		: retryOptions);
}

function waitForRetryDelay(
	delayMs: number,
	signal?: AbortSignal,
	heartbeatMs?: number,
	onHeartbeat?: () => void,
): Promise<"elapsed" | "aborted"> {
	if (signal?.aborted) return Promise.resolve("aborted");
	return new Promise((resolve) => {
		let timeout: ReturnType<typeof setTimeout> | undefined;
		let heartbeatInterval: ReturnType<typeof setInterval> | undefined;
		const cleanup = () => {
			if (timeout !== undefined) clearTimeout(timeout);
			if (heartbeatInterval !== undefined) clearInterval(heartbeatInterval);
			signal?.removeEventListener("abort", onAbort);
		};
		const onAbort = () => {
			cleanup();
			resolve("aborted");
		};
		// Periodic heartbeat during long retry delays (persistent mode)
		if (heartbeatMs && heartbeatMs > 0 && heartbeatMs < delayMs && onHeartbeat) {
			heartbeatInterval = setInterval(onHeartbeat, heartbeatMs);
		}
		timeout = setTimeout(() => {
			cleanup();
			resolve("elapsed");
		}, delayMs);
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

function waitForStreamEvent<T>(
	iterator: AsyncIterator<T>,
	signal?: AbortSignal,
): Promise<IteratorResult<T> | "aborted"> {
	if (signal?.aborted) return Promise.resolve("aborted");
	return new Promise((resolve, reject) => {
		const cleanup = () => {
			signal?.removeEventListener("abort", onAbort);
		};
		const onAbort = () => {
			cleanup();
			resolve("aborted");
		};
		signal?.addEventListener("abort", onAbort, { once: true });
		iterator.next().then(
			(result) => {
				cleanup();
				resolve(result);
			},
			(error) => {
				cleanup();
				reject(error);
			},
		);
	});
}

// =============================================================================
// Provider Resolution
// =============================================================================

async function resolveApiProvider(api: Api) {
	const provider = await ensureApiProvider(api);
	if (!provider) {
		throw new Error(`No API provider registered for api: ${api}`);
	}
	return provider;
}

// =============================================================================
// Streaming with Retry
// =============================================================================

export function stream<TApi extends Api>(
	model: Model<TApi>,
	context: Context,
	options?: ProviderStreamOptions,
): AssistantMessageEventStream {
	return streamWithRetry(model, context, options, "stream");
}

export async function complete<TApi extends Api>(
	model: Model<TApi>,
	context: Context,
	options?: ProviderStreamOptions,
): Promise<AssistantMessage> {
	return stream(model, context, options).result();
}

export function streamSimple<TApi extends Api>(
	model: Model<TApi>,
	context: Context,
	options?: SimpleStreamOptions,
): AssistantMessageEventStream {
	return streamWithRetry(model, context, options, "streamSimple");
}

export async function completeSimple<TApi extends Api>(
	model: Model<TApi>,
	context: Context,
	options?: SimpleStreamOptions,
): Promise<AssistantMessage> {
	return streamSimple(model, context, options).result();
}

function terminalEvent(message: AssistantMessage): AssistantMessageEvent {
	const reason = message.stopReason;
	return reason === "error" || reason === "aborted"
		? { type: "error", reason, error: message }
		: { type: "done", reason, message };
}

function streamWithRetry<TApi extends Api>(
	model: Model<TApi>,
	context: Context,
	options: ProviderStreamOptions | SimpleStreamOptions | undefined,
	method: "stream" | "streamSimple",
): AssistantMessageEventStream {
	const retry = { ...DEFAULT_RETRY_OPTIONS, ...options?.retry };
	const signal = options?.signal;
	const outer = new AssistantMessageEventStream();
	// Resolve on every attempt so registration changes take effect even during backoff.
	const createStream = async () => {
		const provider = await resolveApiProvider(model.api);
		return provider[method](model, context, options);
	};
	const failure = (error: unknown) => streamError(model, error, { errorHeaders: undefined });
	const abort = () => outer.push({ type: "error", reason: "error", error: failure("Request was aborted") });
	const heartbeat = retry.persistentRetry ? () => {
		const partial = createOutput(model);
		partial.stopReason = "error";
		outer.push({ type: "text_delta", contentIndex: 0, delta: "", partial });
	} : undefined;

	void (async () => {
		for (let attempt = 0; attempt <= retry.maxRetries || retry.persistentRetry; attempt++) {
			if (signal?.aborted) return abort();

			let source!: AssistantMessageEventStreamContract;
			let message: AssistantMessage | undefined;
			let providerError: Extract<AssistantMessageEvent, { type: "error" }> | undefined;
			// Only exceptions from creation and next() are retry candidates.
			try {
				source = await createStream();
			} catch (error) {
				message = failure(error);
			}
			if (!message) {
				const iterator = source[Symbol.asyncIterator]();
				while (true) {
					let next: IteratorResult<AssistantMessageEvent> | "aborted";
					try {
						next = await waitForStreamEvent(iterator, signal);
					} catch (error) {
						message = failure(error);
						break;
					}
					if (next === "aborted") {
						void iterator.return?.();
						return abort();
					}
					if (next.done) {
						message = source.resultIfResolved();
						break;
					}
					const event = next.value;
					if (event.type === "done") return outer.push(event);
					if (event.type === "error") {
						providerError = event;
						message = event.error;
						break;
					}
					// Retrying a partially delivered response must not replay its deltas.
					if (attempt === 0) outer.push(event);
				}
			}

			message ??= failure(MISSING_RESULT);
			const delay = getRetryDelayMs(message, attempt, retry);
			if (delay === undefined) return outer.push(providerError ?? terminalEvent(message));
			if (await waitForRetryDelay(delay, signal, retry.heartbeatMs, heartbeat) === "aborted") return abort();
		}
	})();
	return outer;
}
