# Release channel review — closure

## Implemented

- `.github/workflows/release.yml` rebuilds, packs `catui-agent-<version>.tgz`, and
  publishes it as a GitHub Release asset with provenance lines; npm publishing and
  the `NPM_TOKEN` dependency are gone.
- `modes/interactive/controllers/release-channel.ts` added; the P2 member list in
  `modes/interactive/AGENT.md` documents it.
- `modes/interactive/controllers/self-update-controller.ts` reads the latest GitHub
  Release and installs its tarball URL; manual-install hints print that URL.
- v1.2.36 release now carries the published tarball asset.

## Deferred / re-open conditions

- README install sections are unchanged; revisit when the public install story is
  rewritten (npm badge / npm install line still present).
- No standalone binaries, Homebrew/Scoop, or Docker channel here.
- If npm access is recovered, `release.yml` can re-gain an optional publish step;
  do not re-add a hard `NPM_TOKEN` dependency.
