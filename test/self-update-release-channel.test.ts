/**
 * [WHO]: Verifies the GitHub Releases channel used by the interactive self-updater — parseLatestRelease, fetchLatestRelease, RELEASES_PAGE_URL
 * [FROM]: Depends on node:test, node:assert/strict, modes/interactive/controllers/release-channel
 * [TO]: Consumed by repository test runner
 * [HERE]: test/self-update-release-channel.test.ts - guards /update version lookup after leaving the npm registry
 */

import assert from "node:assert/strict";
import test from "node:test";
import {
	fetchLatestRelease,
	parseLatestRelease,
	RELEASES_PAGE_URL,
} from "../modes/interactive/controllers/release-channel.js";

test("parseLatestRelease prefers the tarball asset attached to the release", () => {
	const release = parseLatestRelease({
		tag_name: "v1.2.37",
		assets: [
			{ name: "notes.txt", browser_download_url: "https://example.invalid/notes.txt" },
			{
				name: "catui-agent-1.2.37.tgz",
				browser_download_url:
					"https://github.com/O-Pencil/Catui/releases/download/v1.2.37/catui-agent-1.2.37.tgz",
			},
		],
	});

	assert.deepEqual(release, {
		version: "1.2.37",
		tarballUrl:
			"https://github.com/O-Pencil/Catui/releases/download/v1.2.37/catui-agent-1.2.37.tgz",
	});
});

test("parseLatestRelease falls back to the release download URL when no asset is attached", () => {
	const release = parseLatestRelease({ tag_name: "v1.2.36", assets: [] });

	assert.deepEqual(release, {
		version: "1.2.36",
		tarballUrl:
			"https://github.com/O-Pencil/Catui/releases/download/v1.2.36/catui-agent-1.2.36.tgz",
	});
});

test("parseLatestRelease rejects payloads without a usable tag", () => {
	assert.equal(parseLatestRelease(undefined), undefined);
	assert.equal(parseLatestRelease({}), undefined);
	assert.equal(parseLatestRelease({ tag_name: "" }), undefined);
});

test("fetchLatestRelease reads the latest release from the GitHub API", async () => {
	let requested = "";
	const release = await fetchLatestRelease(async (url) => {
		requested = url;
		return new Response(
			JSON.stringify({
				tag_name: "v2.0.0",
				assets: [
					{
						name: "catui-agent-2.0.0.tgz",
						browser_download_url:
							"https://github.com/O-Pencil/Catui/releases/download/v2.0.0/catui-agent-2.0.0.tgz",
					},
				],
			}),
			{ status: 200, headers: { "content-type": "application/json" } },
		);
	});

	assert.equal(requested, "https://api.github.com/repos/O-Pencil/Catui/releases/latest");
	assert.deepEqual(release, {
		version: "2.0.0",
		tarballUrl:
			"https://github.com/O-Pencil/Catui/releases/download/v2.0.0/catui-agent-2.0.0.tgz",
	});
});

test("fetchLatestRelease returns undefined on non-OK responses", async () => {
	const release = await fetchLatestRelease(async () => new Response("nope", { status: 404 }));
	assert.equal(release, undefined);
});

test("RELEASES_PAGE_URL points at the GitHub releases page", () => {
	assert.equal(RELEASES_PAGE_URL, "https://github.com/O-Pencil/Catui/releases");
});
