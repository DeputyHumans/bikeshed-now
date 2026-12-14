// SPDX-License-Identifier: Apache-2.0
// What Sentry records only with the visitor's consent: replays, traces, profiles and console logs (SPEC §15, ADR 0059).

import {
  browserProfilingIntegration,
  browserTracingIntegration,
  consoleLoggingIntegration,
  getReplay,
  replayIntegration,
} from "@sentry/browser";
import { scrubDeep, scrubPath } from "./scrub";

/**
 * A replay is the one report that could show a document, so it is built to show none.
 *
 * Every text node and input is masked and every picture, video and canvas
 * blocked. Every frame is blocked whole, because a frame here is a document:
 * the reader's, the editor's, a slide's thumbnail. The attributes that can
 * carry a document's name or address are masked too, since masking text alone
 * leaves a link's `href` and a button's label readable. Events other than the
 * page's own DOM, such as the page's address and the requests it made, are
 * scrubbed like any other report.
 */
const MASKED_ATTRIBUTES = [
  "title", "placeholder", "aria-label", "aria-description", "alt", "href", "src",
  "srcset", "value", "label", "content", "data-tip",
];

/** rrweb's full snapshot and incremental DOM changes: masked by the options, not scrubbed. */
const DOM_EVENTS = new Set([2, 3]);

export function consentedIntegrations() {
  return [
    browserTracingIntegration({
      // A page load or a navigation is named by its route, never its address.
      beforeStartSpan: (options) => ({ ...options, name: scrubPath(window.location.pathname) }),
    }),
    replayIntegration({
      maskAllText: true,
      maskAllInputs: true,
      blockAllMedia: true,
      block: ["iframe"],
      maskAttributes: MASKED_ATTRIBUTES,
      beforeAddRecordingEvent: (event) => (DOM_EVENTS.has(event.type) ? event : scrubDeep(event)),
    }),
    browserProfilingIntegration(),
    consoleLoggingIntegration({ levels: ["info", "warn", "error"] }),
  ];
}

/** Stop a replay recording, for a person who has just opted out. */
export function stopReplay(): void {
  void getReplay()?.stop();
}
