# @google/design.md, built from upstream main

This folder is [google-labs-code/design.md](https://github.com/google-labs-code/design.md) at commit `db977b3c` (2026-11-18), built as upstream builds it and kept here because no npm release covers that commit yet. npm's latest, 0.4.0 (2026-07-27), lacks interleaved YAML blocks (#178), grouped tokens (#179), `@`-references (#180), Motion (#182) and Voice & Content Strategy (#183). Bikeshed reads a DESIGN.md through it so that it reads one exactly as the official tooling does (ADR 0044).

Only the linter entry point is kept (`@google/design.md/linter`), because that is all the functions import; the command-line entry point is left out. The bundle is self-contained: it imports nothing but Node's own modules, so this package declares no dependencies. It bundles unified, remark, yaml, zod and their dependencies, all MIT or ISC, recorded in the repository's `NOTICE`.

## How it was built

```bash
git clone https://github.com/google-labs-code/design.md && cd design.md && git checkout db977b3c
npm ci --ignore-scripts
npx -y bun@1.3.9 --cwd packages/cli run build    # upstream's own build script, run from its folder
npx -y bun@1.3.9 --cwd packages/cli test         # 405 pass, 1 skip, 0 fail at db977b3c
```

Then `packages/cli/dist/linter/` is copied here, with upstream's `LICENSE`. Nothing in it is edited. Run the build from the package's own folder, as above: the bundle names each module by its path relative to where bun ran, so a build run from anywhere else writes that machine's directories into it. `functions/test/design-library.test.js` fails on a bundle that names an absolute path. `package.json` is upstream's, cut to the linter export, without the dependencies the bundle already contains, and versioned `0.4.1-db977b3c`.

## Rebuilding at a newer commit

Repeat the steps at the new commit, replace `dist/linter/`, change the version's suffix, and run `npm run verify`. `functions/test/design-library.test.js` checks the features Bikeshed relies on.

## Leaving

When npm publishes a release that covers this commit, change `"@google/design.md": "file:vendor/design-md"` in `functions/package.json` to that version and delete this folder. The code imports the package name, so nothing else changes.
