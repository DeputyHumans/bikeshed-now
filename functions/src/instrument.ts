// SPDX-License-Identifier: Apache-2.0
// Sentry for every function, started before anything it instruments is loaded (SPEC §15, ADR 0059).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as Sentry from "@sentry/node";
import type { ExhaustiveDataCollection } from "@sentry/node";
import { scrubDeep, scrubEventInPlace } from "./lib/scrub";

/**
 * This module is imported FIRST, by index.ts, so that Sentry can wrap
 * `firebase-functions` as it loads: every handler then opens a span, reports
 * what it throws and flushes before the error goes on. That is also why it
 * reads its two settings from the environment itself rather than through
 * `config.ts`, which loads `firebase-functions/params` and would load the
 * library before Sentry could wrap it.
 *
 * It does nothing without `SENTRY_DSN`, and nothing under the emulator, which
 * loads `functions/.env` too and must not report a developer's mistakes as
 * production's.
 *
 * Every request is traced, for every caller: the server cannot see a visitor's
 * consent, and what it records is its own work, as its request log is. What
 * leaves is scrubbed by `lib/scrub.ts` in every hook there is (events, spans,
 * logs, metrics and breadcrumbs), and the SDK is told to collect nothing about
 * the person, no bodies, no queries, no cookies, no database payloads and no
 * local variables, which would carry documents.
 */

export const DATA_COLLECTION = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: { allow: ["user-agent", "content-type"] }, response: { allow: ["content-type"] } },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
} satisfies ExhaustiveDataCollection;

function version(): string {
  try {
    const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8")) as { version?: string };
    return pkg.version ?? "unknown";
  } catch {
    return "unknown";
  }
}

/**
 * The profiler is a native module with a binary per platform. If this runtime
 * has none, functions run unprofiled rather than not at all.
 */
type Integration = ReturnType<typeof Sentry.nodeRuntimeMetricsIntegration>;

function profiling(): Integration[] {
  try {
    const { nodeProfilingIntegration } = require("@sentry/profiling-node") as typeof import("@sentry/profiling-node");
    return [nodeProfilingIntegration() as Integration];
  } catch (error) {
    console.warn(`sentry: profiling is off here (${(error as Error).message})`);
    return [];
  }
}

/** The options, exported for the test, which checks them without starting a client. */
export function sentryOptions(dsn: string, env: NodeJS.ProcessEnv): Sentry.NodeOptions {
  return {
    dsn,
    release: `bikeshed@${version()}`,
    environment: env.K_SERVICE ? "production" : "local",
    dataCollection: DATA_COLLECTION,
    integrations: [
      ...profiling(),
      Sentry.consoleLoggingIntegration({ levels: ["info", "warn", "error"] }),
      Sentry.nodeRuntimeMetricsIntegration(),
    ],
    // Sampled in full while the traffic is a small team's; the Sentry quota decides later (ADR 0059).
    tracesSampleRate: 1,
    profileSessionSampleRate: 1,
    profileLifecycle: "trace",
    // Continue a trace only from this organisation's own browser client.
    strictTraceContinuation: true,
    beforeSend: (event) => scrubDeep(event),
    beforeSendSpan: (span) => scrubDeep(span),
    beforeSendLog: (log) => scrubDeep(log),
    beforeSendMetric: (metric) => scrubDeep(metric),
    beforeBreadcrumb: (breadcrumb) => scrubDeep(breadcrumb),
  };
}

/** Whether this process should report at all. */
export function sentryDsn(env: NodeJS.ProcessEnv): string {
  if (env.FUNCTIONS_EMULATOR === "true") return "";
  return (env.SENTRY_DSN ?? "").trim();
}

const dsn = sentryDsn(process.env);
if (dsn) {
  Sentry.init(sentryOptions(dsn, process.env));
  // Every event after the SDK has added to it, whatever kind it is.
  Sentry.getClient()?.on("postprocessEvent", (event) => {
    scrubEventInPlace(event as unknown as Record<string, unknown>);
  });
}
