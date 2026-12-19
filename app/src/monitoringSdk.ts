// SPDX-License-Identifier: Apache-2.0
// The Sentry client, loaded after first paint: its options, its scrub hooks and its gated transport (SPEC §15, ADR 0059).

import {
  addIntegration,
  captureException,
  getClient,
  httpClientIntegration,
  init,
  makeFetchTransport,
} from "@sentry/browser";
import type { BrowserOptions, ExhaustiveDataCollection } from "@sentry/browser";
import { APP_VERSION } from "./config";
import type { EnvelopeGate } from "./monitoring";
import { scrubDeep, scrubEventInPlace } from "./scrub";

export interface SdkHandle {
  /** Report an error the page threw before the SDK arrived. */
  captureEarly(error: unknown): void;
  /** Add the integrations that need consent, once. */
  startConsented(): Promise<void>;
  /** Stop recording a replay, for a person who opted out. */
  stopRecording(): void;
}

type Transport = ReturnType<typeof makeFetchTransport>;

/**
 * Nothing about the person, nothing from a request's body or query, no
 * cookies. A header's value is sent only for the two that say what kind of
 * client and content it was. Every category is named, so an SDK update that
 * adds one fails the build here until somebody decides it.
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

function environment(): string {
  return ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) ? "local" : "production";
}

/**
 * Firestore's warning that its channel dropped. It logs one whenever a tab
 * sleeps or the network changes, and reconnects by itself, so as a report it
 * says nothing. The console still shows it.
 */
function isFirestoreReconnect(message: unknown): boolean {
  const text = String(message ?? "");
  return text.includes("@firebase/firestore") && text.includes("transport errored");
}

/** The fetch transport, with every envelope passed through the account's gate. */
function gatedTransport(gate: EnvelopeGate): BrowserOptions["transport"] {
  return (options) => {
    const inner: Transport = makeFetchTransport(options);
    return {
      send: (envelope) => gate.pass(() => Promise.resolve(inner.send(envelope))) as ReturnType<Transport["send"]>,
      flush: (timeout) => inner.flush(timeout),
    };
  };
}

/**
 * Exported for the test, which checks the options without starting a client.
 *
 * `consented` says whether the visitor has allowed what records the visit.
 * Nothing here sends a metric, but a metric counts the visit as a trace does,
 * so one the SDK might start sending of its own is dropped until then.
 */
export function sentryOptions(dsn: string, gate: EnvelopeGate, consented: () => boolean = () => false): BrowserOptions {
  return {
    dsn,
    release: `bikeshed@${APP_VERSION}`,
    environment: environment(),
    dataCollection: DATA_COLLECTION,
    // Errors from extensions and other sites' scripts are not this app's.
    allowUrls: [window.location.origin],
    integrations: (defaults) => [
      ...defaults,
      // A 5xx from this deployment's own functions, as the reader met it.
      httpClientIntegration({ failedRequestStatusCodes: [[500, 599]], failedRequestTargets: [window.location.origin] }),
    ],
    // Sampled in full while the traffic is a small team's; the Sentry quota decides later (ADR 0059).
    tracesSampleRate: 1,
    // Trace headers go only to this origin, never to Google's APIs.
    tracePropagationTargets: [/^\/(?!\/)/, window.location.origin],
    replaysSessionSampleRate: 0,
    replaysOnErrorSampleRate: 1,
    profileSessionSampleRate: 1,
    profileLifecycle: "trace",
    transport: gatedTransport(gate),
    beforeSend: (event) => scrubDeep(event),
    beforeSendSpan: (span) => scrubDeep(span),
    beforeSendLog: (log) => (isFirestoreReconnect(log.message) ? null : scrubDeep(log)),
    beforeSendMetric: (metric) => (consented() ? scrubDeep(metric) : null),
    beforeBreadcrumb: (breadcrumb) => scrubDeep(breadcrumb),
  };
}

export function startSdk(dsn: string, gate: EnvelopeGate): SdkHandle {
  let consented: Promise<void> | null = null;
  init(sentryOptions(dsn, gate, () => consented !== null));
  // A replay's own event, with its list of pages, passes no `beforeSend`: this
  // hook sees every event after the SDK has added to it, replays included.
  getClient()?.on("postprocessEvent", (event) => {
    scrubEventInPlace(event as unknown as Record<string, unknown>);
  });

  return {
    captureEarly(error) {
      captureException(error, { mechanism: { type: "onerror", handled: false } });
    },
    startConsented() {
      consented ??= import("./monitoringConsented").then(({ consentedIntegrations }) => {
        for (const integration of consentedIntegrations()) addIntegration(integration);
      });
      return consented;
    },
    stopRecording() {
      // Replay is in the consented chunk; with no consent there is nothing recording.
      void consented?.then(() => import("./monitoringConsented")).then(({ stopReplay }) => stopReplay());
    },
  };
}
