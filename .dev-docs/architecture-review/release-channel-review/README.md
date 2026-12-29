# Release channel: GitHub Releases instead of npm

Status: implemented; scope reviewed before source changes.

## Evidence and scope

The npm account that owns `catui-agent` is unreachable (2FA recovery lost), so the
registry is frozen at 1.2.35 and `NPM_TOKEN` fails with `ENEEDAUTH`. The Release
workflow (`.github/workflows/release.yml`) previously published to npm and only
created a GitHub Release with generated notes — no artifacts. The interactive
self-updater (`modes/interactive/controllers/self-update-controller.ts`) hard-codes
`registry.npmjs.org` for its version check and runs `npm install -g catui-agent@latest`
for every update path, which would pull the frozen 1.2.35 over any newer build.

## Ownership decision (§2b)

Two owners, no new coupling: the build/release workflow owns artifacts and
provenance; the interactive mode owns TUI-facing update flows, with a small
release-lookup helper in `modes/interactive/controllers/release-channel.ts`
(mode-specific adaptation, no host imports). No `core/`, `packages/`, protocol,
dependency, or public SDK change.

## Decision

- `release.yml`: tag push → `npm ci` → `npm run build` → `npm pack` → compute the
  tarball's sha512 integrity → GitHub Release with the tarball as an asset and a
  body that carries install instructions plus `Integrity:` / `Source commit:`.
  Uses the built-in `GITHUB_TOKEN` (`contents: write`); no `NPM_TOKEN`, no
  `npm publish`.
- `release-channel.ts`: `parseLatestRelease()` extracts the version from `tag_name`,
  prefers the `catui-agent-<version>.tgz` asset's download URL, and falls back to
  the deterministic `/releases/download/<tag>/catui-agent-<version>.tgz` URL;
  `fetchLatestRelease()` reads `/repos/O-Pencil/Catui/releases/latest`.
- `self-update-controller.ts`: version checks read the GitHub release
  (`CATUI_SKIP_VERSION_CHECK` / `CATUI_OFFLINE` still apply to startup and polling);
  every install path (`/update`, silent install, retry, `/reinstall`) installs the
  release tarball URL with `npm install -g --force <url>`.
- Upload the already-published 1.2.36 tarball (fetched from the registry, integrity
  checked against the release body) as an asset of the existing v1.2.36 release so
  the new channel is usable immediately.

## Acceptance

- `test/self-update-release-channel.test.ts` covers asset preference, fallback URL,
  invalid payloads, the API request, and non-OK responses.
- `test/release-build.test.ts` locks the workflow contract (pack + attach tarball,
  no npm credentials).
- Repository gates: `verify:dip`, `verify:quality`, `verify:package-boundary`,
  `verify:structure`, `tsc --noEmit`, plus `node --test` for the new tests.
