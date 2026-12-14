/**
 * [WHO]: Host-mediated OAuth for a single remote MCP account
 * [FROM]: MCP TypeScript SDK discovery, registration, PKCE and refresh
 * [TO]: McpConnection
 * [HERE]: Keep account credentials outside the model and the CLI provider registry
 */
import { randomBytes } from "node:crypto";
import type { OAuthClientProvider, OAuthDiscoveryState } from "@modelcontextprotocol/sdk/client/auth.js";
import type { OAuthClientInformationMixed, OAuthTokens } from "@modelcontextprotocol/sdk/shared/auth.js";
import type { FetchLike } from "@modelcontextprotocol/sdk/shared/transport.js";

/** Store opaque values in the host's secure account store, never in session history. */
export interface McpCredentialStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
}

/** The host owns the redirect listener and returns the complete callback URL. */
export interface McpOAuthOptions {
  redirectUrl: string;
  authorize(url: URL, signal: AbortSignal): Promise<string | URL>;
  store?: McpCredentialStore;
  scope?: string;
  /** Public client registered out of band. Otherwise use dynamic registration. */
  registration?: { clientId: string; issuer: string };
}

interface Credentials {
  client?: OAuthClientInformationMixed;
  tokens?: OAuthTokens;
}

export interface ScopeChallenge {
  scope?: string;
  resourceMetadataUrl?: URL;
}

async function scopeChallenge(response: Response): Promise<ScopeChallenge | undefined> {
  if (response.status !== 403) return;
  const { extractWWWAuthenticateParams } = await import("@modelcontextprotocol/sdk/client/auth.js");
  const { error, scope, resourceMetadataUrl } = extractWWWAuthenticateParams(response);
  if (error === "insufficient_scope") return { scope, resourceMetadataUrl };
}

export function trustedUrl(value: string | URL): URL {
  const url = new URL(value);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.hash ||
      (url.protocol !== "https:" && !(local && url.protocol === "http:"))) {
    throw new Error("Expected HTTPS or loopback HTTP without credentials or fragments");
  }
  return url;
}

/** One owner serializes authorization and durable writes across transport generations. */
export class ConnectionOAuth {
  private readonly key: string;
  private credentials: Credentials = {};
  private writes = Promise.resolve();
  private pending?: Promise<void>;
  private deletionPending = false;
  private discovery?: OAuthDiscoveryState;
  private readonly redirect: string;

  constructor(private readonly options: McpOAuthOptions, private readonly endpoint: string, id: string) {
    const redirect = trustedUrl(options.redirectUrl);
    if (redirect.search) throw new Error("Use a dedicated OAuth callback URL without a query");
    this.redirect = redirect.href;
    const registration = options.registration;
    if (registration) trustedUrl(registration.issuer);
    this.key = JSON.stringify(["catui.mcp.v1", id, endpoint, this.redirect,
      registration?.issuer, registration?.clientId, options.scope]);
  }

  async restore(signal: AbortSignal, challenge?: ScopeChallenge): Promise<void> {
    this.discovery = undefined;
    if (this.deletionPending) throw new Error("Retry local revocation before connecting");
    if (this.options.store) {
      const value = await this.options.store.get(this.key);
      signal.throwIfAborted();
      this.credentials = value ? JSON.parse(value) : {};
    }
    if (challenge) await this.authorize(challenge, signal, true);
  }

  private async save(update: Credentials, signal: AbortSignal): Promise<void> {
    signal.throwIfAborted();
    const next = { ...this.credentials, ...update };
    const write = this.writes.then(async () => {
      signal.throwIfAborted();
      await this.options.store?.set(this.key, JSON.stringify(next));
      signal.throwIfAborted();
      this.credentials = next;
    });
    this.writes = write.catch(() => {});
    await write;
  }

  async stop(forget: boolean): Promise<void> {
    this.pending = undefined;
    await this.writes;
    if (forget) {
      this.credentials = {};
      this.deletionPending = true;
      await this.options.store?.delete(this.key);
      this.deletionPending = false;
    }
  }

  private async authorize(request: Response | ScopeChallenge, signal: AbortSignal, interactive: boolean): Promise<void> {
    const { auth, extractWWWAuthenticateParams } = await import("@modelcontextprotocol/sdk/client/auth.js");
    signal.throwIfAborted();
    const stepUp = !(request instanceof Response);
    const { scope, resourceMetadataUrl } = stepUp ? request : extractWWWAuthenticateParams(request);
    const { registration, authorize } = this.options;
    const state = randomBytes(32).toString("base64url");
    let verifier: string | undefined;
    let redirectTo: URL | undefined;
    const provider: OAuthClientProvider = {
      redirectUrl: this.redirect,
      clientMetadata: {
        client_name: "Catui",
        redirect_uris: [this.redirect],
        grant_types: ["authorization_code", "refresh_token"],
        response_types: ["code"],
        token_endpoint_auth_method: "none",
        scope: this.options.scope,
      },
      state: () => state,
      clientInformation: () => registration
        ? { client_id: registration.clientId, issuer: registration.issuer }
        : this.credentials.client,
      saveClientInformation: registration ? undefined : (client) => this.save({ client }, signal),
      // A refresh cannot expand the original consent.
      tokens: () => stepUp ? undefined : this.credentials.tokens,
      saveTokens: (tokens) => this.save({ tokens }, signal),
      saveCodeVerifier: (value) => { verifier = value; },
      codeVerifier: () => {
        if (!verifier) throw new Error("Missing OAuth verifier");
        return verifier;
      },
      redirectToAuthorization: (url) => { redirectTo = trustedUrl(url); },
      discoveryState: () => this.discovery,
      saveDiscoveryState: (info) => {
        signal.throwIfAborted();
        const issuer = trustedUrl(info.authorizationServerUrl).href;
        const metadata = info.authorizationServerMetadata;
        if (metadata && trustedUrl(metadata.issuer).href !== issuer) throw new Error("OAuth issuer mismatch");
        this.discovery = info;
      },
      invalidateCredentials: async (kind) => {
        signal.throwIfAborted();
        if (kind === "all" || kind === "discovery") this.discovery = undefined;
        if (kind === "all" || kind === "verifier") verifier = undefined;
        if (kind === "all" || kind === "client") await this.save({ client: undefined, tokens: undefined }, signal);
        if (kind === "tokens") await this.save({ tokens: undefined }, signal);
      },
    };
    const fetchFn: FetchLike = (url, init) => fetch(trustedUrl(url), {
      ...init, redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(30_000)]),
    });
    const params = { serverUrl: this.endpoint, resourceMetadataUrl, scope: this.options.scope ?? scope, fetchFn };
    if (await auth(provider, params) === "AUTHORIZED") return;
    signal.throwIfAborted();
    if (!interactive || !redirectTo) throw new Error("Interactive login required");
    const callback = trustedUrl(await authorize(redirectTo, signal));
    signal.throwIfAborted();
    const query = callback.searchParams;
    const code = query.get("code");
    const issuer = query.get("iss");
    const metadata = this.discovery?.authorizationServerMetadata;
    const requiresIssuer = metadata && "authorization_response_iss_parameter_supported" in metadata &&
      metadata.authorization_response_iss_parameter_supported === true;
    if (callback.origin + callback.pathname !== this.redirect || query.has("error") ||
        query.getAll("state").length !== 1 || query.get("state") !== state ||
        query.getAll("code").length !== 1 || !code || query.getAll("iss").length > 1 ||
        (requiresIssuer && !issuer) || (issuer !== null && issuer !== (metadata?.issuer ?? this.discovery?.authorizationServerUrl))) {
      throw new Error("Invalid OAuth callback");
    }
    if (await auth(provider, { ...params, authorizationCode: code }) !== "AUTHORIZED") {
      throw new Error("OAuth exchange failed");
    }
  }

  transportFetch(signal: AbortSignal, interactive: () => boolean, onAuthRequired: (challenge?: ScopeChallenge) => void): FetchLike {
    return async (url, init) => {
      const closing = init?.method === "DELETE";
      const send = () => {
        if (!closing) signal.throwIfAborted();
        init?.signal?.throwIfAborted();
        const headers = new Headers(init?.headers);
        const tokens = this.credentials.tokens;
        if (tokens) headers.set("Authorization", `Bearer ${tokens.access_token}`);
        return fetch(url, { ...init, headers, redirect: "error" });
      };
      const previous = this.credentials.tokens;
      const response = await send();
      if (closing) return response;
      const challenge = await scopeChallenge(response);
      if (challenge && !interactive()) {
        onAuthRequired(challenge);
        return response;
      }
      if (!challenge && response.status !== 401) return response;
      await response.body?.cancel();
      signal.throwIfAborted();
      try {
        if (this.pending || previous === this.credentials.tokens) {
          const pending = this.pending ??= this.authorize(challenge ?? response, signal, interactive());
          try { await pending; }
          finally { if (this.pending === pending) this.pending = undefined; }
        }
      } catch {
        onAuthRequired(challenge);
        throw new Error("MCP authorization required");
      }
      const retry = await send();
      const denied = await scopeChallenge(retry);
      if (retry.status === 401 || denied) onAuthRequired(denied);
      return retry;
    };
  }
}
