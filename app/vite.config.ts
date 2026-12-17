// SPDX-License-Identifier: Apache-2.0
// Vite build + the dev proxy that makes local development behave like production (SPEC §12).

// `defineConfig` comes from vitest/config, not vite, so the `test` block below
// type-checks. Vitest is a dev dependency and this file never ships.
import { defineConfig, type ViteUserConfig } from "vitest/config";
import type { ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import { sentryVitePlugin } from "@sentry/vite-plugin";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { viteProxyKeys } from "../scripts/lib/endpoints.mjs";
import { deploymentStamp } from "../tools/stamp-deployment.mjs";

/**
 * In development the app runs on :5173 while the endpoints live in the Functions
 * emulator, so every gated path has to be proxied for the same-origin `__session`
 * cookie to work at all.
 *
 * The proxy table is derived from `scripts/lib/endpoints.mjs` rather than
 * hand-written. That is the whole point: this list drifted to 2-of-14 coverage in
 * the design this is rebuilt from, and the symptom was "half the app
 * mysteriously does not work locally", which reads as a backend bug.
 *
 * Exact endpoints get an ANCHORED regex key. `/folder` is both a POST endpoint
 * and the prefix of the client route `/folder/{id}`; a plain `/folder` string key
 * is a PREFIX match in Vite, so it would send folder deep-links to the emulator
 * and break them silently. Do not "simplify" this back to string keys.
 */
/**
 * The Hosting emulator, which itself rewrites to the Functions emulator, so the
 * proxied paths behave exactly as they will in production.
 *
 * The port is read from firebase.json rather than repeated here — that file is
 * the one place emulator ports are configured, and a second copy would drift the
 * first time somebody changed one.
 */
const firebaseConfig = JSON.parse(
  readFileSync(new URL("../firebase.json", import.meta.url), "utf8"),
) as { emulators?: { hosting?: { port?: number } } };
const HOSTING_PORT = firebaseConfig.emulators?.hosting?.port ?? 5050;
const FUNCTIONS_ORIGIN =
  process.env.BIKESHED_FUNCTIONS_ORIGIN || `http://127.0.0.1:${HOSTING_PORT}`;
const { version: APP_VERSION } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

/**
 * Sentry's debug ids go into every build, so a local build is byte for byte
 * what CI builds; a stack trace finds its source map by that id. Source maps
 * are uploaded, and the release created with its commits, only where
 * `SENTRY_AUTH_TOKEN` is set, which is the deploy job alone. A failed upload
 * is a warning, not a failed deploy: production must not wait on Sentry, and
 * the maps are public at their own address anyway (ADR 0059). Never in Vitest,
 * which has nothing to upload.
 */
function sentry() {
  const upload = Boolean(process.env.SENTRY_AUTH_TOKEN);
  return sentryVitePlugin({
    org: process.env.SENTRY_ORG,
    project: process.env.SENTRY_PROJECT_WEB,
    authToken: process.env.SENTRY_AUTH_TOKEN,
    telemetry: false,
    silent: !upload,
    errorHandler: (error) => console.warn(`sentry: ${error.message}`),
    sourcemaps: upload ? { assets: "./dist/**" } : { disable: "disable-upload" },
    release: {
      name: `bikeshed@${APP_VERSION}`,
      // The client names its release itself (src/monitoringSdk.ts).
      inject: false,
      create: upload,
      // Finalized, with its deploy, once the deploy has succeeded (deploy.yml).
      finalize: false,
      setCommits: upload ? { auto: true, ignoreMissing: true } : false,
      deploy: false,
    },
  });
}

/**
 * Set by CI, where tools/ci-summary.mjs writes the job summary. Vitest's own
 * summary would sit above that one saying less, so it is off, and its
 * annotations on the failing lines stay.
 */
const CI_REPORT_DIR = process.env.BIKESHED_CI_REPORT_DIR;

/** Absent rather than undefined when not in CI: Vitest crashes on `reporters: undefined`. */
const CI_REPORTING: NonNullable<ViteUserConfig["test"]> = CI_REPORT_DIR
  ? {
      includeTaskLocation: true,
      reporters: [
        "default",
        ["github-actions", { jobSummary: { enabled: false } }],
        ["json", { outputFile: `${CI_REPORT_DIR}/ci-report-app.json` }],
      ],
    }
  : {};

function devProxy(): Record<string, ProxyOptions> {
  const target: ProxyOptions = { target: FUNCTIONS_ORIGIN, changeOrigin: true };
  return Object.fromEntries(viteProxyKeys().map((key) => [key, target]));
}

/**
 * Declare a charset on the text files this app serves from `public/`.
 *
 * Vite's dev server sends `.txt` as bare `text/plain`, and a browser with no
 * charset to go on falls back to a single-byte encoding: `/llms.txt` then
 * renders its arrows and ellipses as mojibake. Firebase Hosting sends
 * `text/plain; charset=utf-8` and is unaffected, so this only ever bit local
 * development — which is also the only place anybody reads that file by eye.
 */
function utf8Text() {
  return {
    name: "utf8-text",
    configureServer(server: { middlewares: { use: (fn: unknown) => void } }) {
      server.middlewares.use((req: any, res: any, next: () => void) => {
        if (req.url?.split("?")[0].endsWith(".txt")) {
          res.setHeader("Content-Type", "text/plain; charset=utf-8");
        }
        next();
      });
    },
  };
}

export default defineConfig({
  /**
   * `deploymentStamp` rewrites `https://<deployment>` in the copies of
   * `/llms.txt` and `/skills/**` that land in `dist`, so the instructions a
   * deployment serves name that deployment. It is a plugin rather than a step
   * chained after `npm run build` because the documented hosting deploy runs
   * `npm --prefix app run build` directly (docs/operations/overview.md), and a
   * root-level step would be skipped by the one command the guide prescribes.
   * The tracked copies under `public/` always keep the placeholder.
   */
  plugins: [react(), utf8Text(), deploymentStamp(), ...(process.env.VITEST ? [] : [sentry()])],
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
  server: { port: 5173, proxy: devProxy() },
  build: {
    outDir: "dist",
    sourcemap: true,
    /**
     * Two pages. The app, and the embed page another site frames (SPEC §2
     * "GET /embed/…"), whose template docShell fetches from /embed.html. The
     * embed has its own entry so it never loads the app: no router to reach
     * sign-up or consent through, and no Auth or Firestore SDK.
     */
    rollupOptions: {
      /**
       * Source paths in the maps are the repository's, `app/src/…` as the
       * functions' are `functions/src/…` (functions/tsconfig.json), so a Sentry
       * frame names the file it is and one code mapping links each surface to
       * GitHub (ADR 0059). A map's sources carry their content, so a browser's
       * devtools still show them.
       */
      // Every map sits in dist/assets/, two folders below app/.
      output: { sourcemapPathTransform: (relative) => relative.replace(/^\.\.\/\.\.\//, "app/") },
      input: {
        // Named `index`, so the app's assets keep the `index-<hash>` names
        // .github/workflows/deploy.yml looks for after a deploy.
        index: fileURLToPath(new URL("./index.html", import.meta.url)),
        embed: fileURLToPath(new URL("./embed.html", import.meta.url)),
      },
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    ...CI_REPORTING,

    /**
     * Pinned, because Vitest loads app/.env.local and that file is gitignored.
     * Without these the suite asserts against whatever configuration a machine
     * happens to have: it passed on a developer machine that had the file and
     * failed on a fresh clone that did not, where firebase.ts throws
     * auth/invalid-api-key at import and takes three test files with it.
     *
     * These are the app/.env.example values. demo- project ids are
     * emulator-only, so nothing here can reach a backend.
     */
    env: {
      VITE_USE_EMULATORS: "1",
      VITE_FIREBASE_PROJECT_ID: "demo-bikeshed",
      VITE_FIREBASE_API_KEY: "demo-api-key",
      VITE_FIREBASE_AUTH_DOMAIN: "demo-bikeshed.firebaseapp.com",
      VITE_FIREBASE_STORAGE_BUCKET: "demo-bikeshed-content",
      VITE_FIREBASE_MESSAGING_SENDER_ID: "000000000000",
      VITE_FIREBASE_APP_ID: "1:000000000000:web:0000000000000000000000",
      VITE_FIREBASE_DATABASE_URL: "http://127.0.0.1:9000?ns=demo-bikeshed",
      VITE_FIREBASE_MEASUREMENT_ID: "",
      VITE_EXPORT_MARK_ENABLED: "",
      VITE_EXPORT_MARK_LABEL: "",
      VITE_EXPORT_MARK_FOOTER: "",
      VITE_LEGAL_CONTACT: "",
      VITE_LANDING_MEDIA_BASE_URL: "",
      VITE_SENTRY_DSN: "",
      VITE_GITHUB_SYNC: "",
    },
    coverage: {
      provider: "v8",
      // The defaults, plus the totals tools/ci-summary.mjs reads. A red run is
      // the one that most needs its coverage, so it still gets reported.
      reporter: ["text", "html", "clover", "json", "json-summary"],
      reportOnFailure: true,
      include: [
        "src/annotation/**",
        "src/export/**",
        "src/workspace/**",
        "src/brand/**",
        "src/stats.ts",
      ],
      /**
       * Excluded because jsdom cannot exercise them, not because they do not
       * matter. Each is named rather than covered by a wildcard, so adding one
       * is a decision somebody makes on purpose:
       *
       *   peers.ts   needs Range.getClientRects(), which returns nothing here
       *   image.ts   needs a canvas
       *   Sidebar    a React component over live Firestore subscriptions
       *   Mark, Wordmark  presentational SVG with no logic to assert
       *
       * They are covered instead by the emulator walkthrough in
       * docs/operations/overview.md. src/test/README.md explains each limitation.
       */
      exclude: [
        // The tests themselves are not the subject. Counting them inflates the
        // figure and hides which source is actually exercised.
        "**/*.test.ts",
        "**/*.test.tsx",
        "src/annotation/peers.ts",
        "src/annotation/Sidebar.tsx",
        "src/export/image.ts",
        "src/brand/Mark.tsx",
        "src/brand/Wordmark.tsx",
      ],
      // Set just under the current figures, so an ordinary change does not
      // fail the build, and a real drop does. In a file of their own because
      // the job summary shows the margin to them.
      thresholds: JSON.parse(
        readFileSync(new URL("./coverage-thresholds.json", import.meta.url), "utf8"),
      ) as { lines: number; functions: number; statements: number; branches: number },
    },
  },
});
