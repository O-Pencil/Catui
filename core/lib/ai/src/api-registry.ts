/**
 * [WHO]: ApiProvider, registerApiProvider, registerApiProviderLoader, getApiProvider, ensureApiProvider, reset helpers
 * [FROM]: Depends on AI types, event streams and shared stream errors
 * [TO]: Consumed by core/lib/ai/src/stream.ts and providers/register-builtins.ts for provider dispatch
 * [HERE]: core/lib/ai/src/api-registry.ts - provider registry plus runtime lazy-loader registry
 */

import type {
	Api,
	AssistantMessageEventStreamContract,
	Context,
	Model,
	SimpleStreamOptions,
	StreamFunction,
	StreamOptions,
} from "./types.js";
import { MISSING_RESULT, streamError } from "./stream-message.js";
import { AssistantMessageEventStream } from "./utils/event-stream.js";

export type ApiStreamFunction = (
	model: Model<Api>,
	context: Context,
	options?: StreamOptions,
) => AssistantMessageEventStreamContract;

export type ApiStreamSimpleFunction = (
	model: Model<Api>,
	context: Context,
	options?: SimpleStreamOptions,
) => AssistantMessageEventStreamContract;

export interface ApiProvider<TApi extends Api = Api, TOptions extends StreamOptions = StreamOptions> {
	api: TApi;
	stream: StreamFunction<TApi, TOptions>;
	streamSimple: StreamFunction<TApi, SimpleStreamOptions>;
}

export interface ApiProviderInternal {
	api: Api;
	stream: ApiStreamFunction;
	streamSimple: ApiStreamSimpleFunction;
}

export type ApiProviderLoader<TApi extends Api = Api, TOptions extends StreamOptions = StreamOptions> = () => Promise<
	ApiProvider<TApi, TOptions>
>;

type ErasedApiProvider = ApiProvider<any, any>;
type ErasedApiProviderLoader = () => Promise<ErasedApiProvider>;

type RegisteredApiProvider = {
	provider: ApiProviderInternal;
	sourceId?: string;
	lazy?: boolean;
};

type RegisteredApiProviderLoader = {
	loader: ErasedApiProviderLoader;
	sourceId?: string;
	pending?: Promise<ApiProviderInternal | undefined>;
};

const apiProviderRegistry = new Map<string, RegisteredApiProvider>();
const apiProviderLoaders = new Map<string, RegisteredApiProviderLoader>();

function wrapStream<TApi extends Api, TOptions extends StreamOptions>(
	api: TApi,
	stream: StreamFunction<TApi, TOptions>,
): ApiStreamFunction {
	return (model, context, options) => {
		if (model.api !== api) {
			throw new Error(`Mismatched api: ${model.api} expected ${api}`);
		}
		return stream(model as Model<TApi>, context, options as TOptions);
	};
}

function createLazyProvider(api: Api): ApiProviderInternal {
	function forward(method: "stream" | "streamSimple"): ApiStreamFunction {
		return (model, context, options) => {
			const output = new AssistantMessageEventStream();
			void pipeLazyProviderStream(api, model, context, options, output, method);
			return output;
		};
	}
	return { api, stream: forward("stream"), streamSimple: forward("streamSimple") };
}

async function pipeLazyProviderStream(
	api: Api,
	model: Model<Api>,
	context: Context,
	options: StreamOptions | SimpleStreamOptions | undefined,
	output: AssistantMessageEventStream,
	method: "stream" | "streamSimple",
): Promise<void> {
	try {
		const provider = await ensureApiProvider(api);
		if (!provider) {
			throw new Error(`No API provider registered for api: ${api}`);
		}
		const source = provider[method](model, context, options);
		for await (const event of source) {
			output.push(event);
		}
		if (!source.resultIfResolved()) {
			output.push({ type: "error", reason: "error", error: streamError(model, MISSING_RESULT) });
		}
	} catch (error) {
		output.push({ type: "error", reason: "error", error: streamError(model, error) });
	}
}

export function registerApiProvider<TApi extends Api, TOptions extends StreamOptions>(
	provider: ApiProvider<TApi, TOptions>,
	sourceId?: string,
): void {
	apiProviderRegistry.set(provider.api, {
		provider: {
			api: provider.api,
			stream: wrapStream(provider.api, provider.stream),
			streamSimple: wrapStream(provider.api, provider.streamSimple),
		},
		sourceId,
	});
}

export function registerApiProviderLoader<TApi extends Api, TOptions extends StreamOptions>(
	api: TApi,
	loader: ApiProviderLoader<TApi, TOptions>,
	sourceId?: string,
): void {
	apiProviderLoaders.set(api, { loader, sourceId });
	apiProviderRegistry.set(api, {
		provider: createLazyProvider(api),
		sourceId,
		lazy: true,
	});
}

export function getApiProvider(api: Api): ApiProviderInternal | undefined {
	return apiProviderRegistry.get(api)?.provider;
}

export async function ensureApiProvider(api: Api): Promise<ApiProviderInternal | undefined> {
	const entry = apiProviderRegistry.get(api);
	if (entry && !entry.lazy) return entry.provider;

	const loader = apiProviderLoaders.get(api);
	if (!loader) return entry?.provider;

	loader.pending ??= loader
		.loader()
		.then((provider) => {
			registerApiProvider(provider, loader.sourceId);
			return getApiProvider(api);
		})
		.finally(() => {
			loader.pending = undefined;
		});
	await loader.pending;

	return getApiProvider(api);
}

export function getApiProviders(): ApiProviderInternal[] {
	return Array.from(apiProviderRegistry.values(), (entry) => entry.provider);
}

export function unregisterApiProviders(sourceId: string): void {
	for (const [api, entry] of apiProviderRegistry.entries()) {
		if (entry.sourceId === sourceId) {
			apiProviderRegistry.delete(api);
		}
	}
	for (const [api, entry] of apiProviderLoaders.entries()) {
		if (entry.sourceId === sourceId) {
			apiProviderLoaders.delete(api);
		}
	}
}

export function clearApiProviders(): void {
	apiProviderRegistry.clear();
	apiProviderLoaders.clear();
}
