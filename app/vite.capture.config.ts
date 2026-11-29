// SPDX-License-Identifier: Apache-2.0
// The capture page's build: the app's own cover capture alone, into dist-capture/, never deployed (SPEC §6d).

import { defineConfig } from "vite";
import { CAPTURE_PREFIX } from "../scripts/lib/covers.mjs";

/**
 * Hosting serves app/dist and nothing else (firebase.json), so a build here
 * can never be deployed; tools/capture-covers.test.mjs holds both facts.
 * Loaded by scripts/capture-covers.mjs from a loopback origin.
 */
export const CAPTURE_OUT_DIR = "dist-capture";

export default defineConfig({
  // The app's public files (brand, fonts, skills) are not the capture's: a cover's fonts come from its document.
  publicDir: false,
  // Served under this path by the script's loopback origin, so its assets resolve there and not at the deployment's root.
  base: CAPTURE_PREFIX,
  build: {
    outDir: CAPTURE_OUT_DIR,
    emptyOutDir: true,
    rollupOptions: { input: "capture.html" },
  },
});
