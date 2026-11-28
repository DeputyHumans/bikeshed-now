// SPDX-License-Identifier: Apache-2.0
// The one way into @google/design.md: imported on first use, never on a cold start (SPEC §25).

import type { DesignLib } from "./types";

/**
 * The library is an ES module and the functions compile to CommonJS, where
 * TypeScript turns `import()` into `require()`. That would fail twice: the
 * package exports `./linter` to `import` only, and a static require would load
 * its 1.3 MB bundle on every function's cold start. A `Function`-made import is
 * a real dynamic import, resolved from this file, so only the paths that handle
 * designs pay for it (functions/test/wiring.test.js holds the rest to that).
 */
const importModule = new Function("specifier", "return import(specifier)") as (specifier: string) => Promise<unknown>;

/** The vendored build, recorded on every design version as `RENDERER_VERSION` is on Markdown. */
export const DESIGN_LIB_VERSION = "@google/design.md@0.4.1-db977b3c";

let loaded: Promise<DesignLib> | null = null;

export function loadDesignLib(): Promise<DesignLib> {
  loaded ??= importModule("@google/design.md/linter") as Promise<DesignLib>;
  return loaded;
}
