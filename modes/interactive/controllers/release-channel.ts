/**
 * [WHO]: Provides LatestRelease, RELEASE_REPO, LATEST_RELEASE_URL, RELEASES_PAGE_URL, ReleaseFetcher, parseLatestRelease(), fetchLatestRelease()
 * [FROM]: No dependencies (global fetch only)
 * [TO]: Consumed by modes/interactive/controllers/self-update-controller.ts
 * [HERE]: modes/interactive/controllers/release-channel.ts — GitHub Releases lookup for the interactive /update flow
 */

export const RELEASE_REPO = "O-Pencil/Catui";
export const LATEST_RELEASE_URL = `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`;
export const RELEASES_PAGE_URL = `https://github.com/${RELEASE_REPO}/releases`;

const TARBALL_PREFIX = "catui-agent-";

export interface LatestRelease {
	version: string;
	tarballUrl: string;
}

export type ReleaseFetcher = (
	url: string,
	init?: { headers?: Record<string, string>; signal?: AbortSignal },
) => Promise<Response>;

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

/** Extract the version and installable tarball URL from a GitHub release payload. */
export function parseLatestRelease(payload: unknown): LatestRelease | undefined {
	if (!isRecord(payload) || typeof payload.tag_name !== "string") return undefined;
	const tag = payload.tag_name.trim();
	if (!tag) return undefined;
	const version = tag.replace(/^v/i, "");
	if (!version) return undefined;

	const preferredName = `${TARBALL_PREFIX}${version}.tgz`;
	const assets = Array.isArray(payload.assets) ? payload.assets : [];
	let tarballUrl: string | undefined;
	for (const asset of assets) {
		if (!isRecord(asset) || typeof asset.browser_download_url !== "string") continue;
		if (asset.name === preferredName) {
			tarballUrl = asset.browser_download_url;
			break;
		}
		if (
			!tarballUrl &&
			typeof asset.name === "string" &&
			asset.name.startsWith(TARBALL_PREFIX) &&
			asset.name.endsWith(".tgz")
		) {
			tarballUrl = asset.browser_download_url;
		}
	}
	tarballUrl ??= `https://github.com/${RELEASE_REPO}/releases/download/${tag}/${preferredName}`;
	return { version, tarballUrl };
}

/** Read the latest GitHub Release; undefined when the response is not OK. */
export async function fetchLatestRelease(fetcher: ReleaseFetcher = fetch): Promise<LatestRelease | undefined> {
	const response = await fetcher(LATEST_RELEASE_URL, {
		headers: { Accept: "application/vnd.github+json" },
		signal: AbortSignal.timeout(10000),
	});
	if (!response.ok) return undefined;
	return parseLatestRelease(await response.json());
}
