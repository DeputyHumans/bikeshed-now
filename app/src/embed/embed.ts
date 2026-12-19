// SPDX-License-Identifier: Apache-2.0
// The embed page's script, around the frame the server made: links, speaker notes, the reading clock and consent (SPEC §2 "GET /embed/…", §4, §6, §15).

import { analyticsConfigured, logEvent, logPageView, setAnalyticsOptOut } from "../analytics";
import { frameSheet } from "../annotation/paint";
import { NOTES_STYLE_ID } from "../brand/dom";
import { readConsent, writeConsent } from "../consent";
import { monitoringConfigured, monitoringConsentGranted, startMonitoring } from "../monitoring";
import { trackView } from "../stats";
import { createCollector } from "../engagement/collector";
import { watchActivity } from "../viewer/frameWatch";
import { NOTES_HIDDEN_CSS } from "../viewer/notes";
import { attachOutboundLinks, openBeside } from "../viewer/outboundLinks";
import { showConsentBar } from "./consentBar";

/**
 * `docShell` renders the frame into the page (`functions/src/lib/embed.ts`),
 * so the document shows before this script arrives, and if it never does.
 * This module only adds what a script must: the viewer's handling of a link
 * that leaves the document, a deck's speaker notes hidden, the reading clock,
 * and the consent bar.
 *
 * It imports no router, no page, and nothing that starts Auth, Firestore or the
 * Realtime Database. A framing page must not be able to reach the app through
 * it (SPEC §23), and `graph.test.ts` holds this module's imports to that.
 */

export interface EmbedFrame {
  docId: string;
  versionId: string;
  /** The key that opened it: the server writes one only when a key did. */
  k?: string;
  format: "html" | "markdown";
}

/** What the server wrote on the frame, or null when it is not a frame this page made. */
export function readFrame(frame: HTMLIFrameElement): EmbedFrame | null {
  const { doc, version, k, format } = frame.dataset;
  if (!doc || !version) return null;
  return {
    docId: doc,
    versionId: version,
    ...(k ? { k } : {}),
    format: format === "markdown" ? "markdown" : "html",
  };
}

/**
 * Tell `onChange` whether `el` is inside the viewport the reader sees.
 *
 * In a frame on another site, an observer with no root measures against the
 * top-level viewport, which is the host page's: an embed below the fold is out
 * of view until the reader scrolls to it. Where there is no observer, the
 * embed counts as in view, as the viewer's document always does.
 */
export function watchInView(el: Element, onChange: (inView: boolean) => void): () => void {
  if (typeof IntersectionObserver === "undefined") {
    onChange(true);
    return () => {};
  }
  const observer = new IntersectionObserver((entries) => {
    const last = entries[entries.length - 1];
    if (last) onChange(last.isIntersecting);
  });
  observer.observe(el);
  return () => observer.disconnect();
}

/** The frame's document, or null while it still holds the empty one before the version's entry commits. */
function documentIn(frame: HTMLIFrameElement): Document | null {
  const doc = frame.contentDocument;
  return doc && doc.URL !== "about:blank" ? doc : null;
}

/**
 * Keeps speaker notes out of the embed, and returns the stop.
 *
 * They are the presenter's words, and a host page's visitors are an audience:
 * presenting and print leave them out too (SPEC §6). Done as soon as the
 * document has a root, because `load` waits for a deck's last picture and the
 * notes would show until then. A further page of a bundle waits for its own
 * `load`, which is rare enough not to keep looking for. It is not a way to keep them secret: the link
 * under the embed opens the document, where a reader can show them.
 */
function keepNotesOut(frame: HTMLIFrameElement): { apply: () => void; stop: () => void } {
  let done: Document | null = null;
  let waiting = 0;
  const apply = () => {
    const doc = documentIn(frame);
    if (!doc?.documentElement || doc === done) return;
    done = doc;
    frameSheet(doc, NOTES_STYLE_ID, "notes-style").set(NOTES_HIDDEN_CSS);
  };
  const look = () => {
    apply();
    // No document to reach at all is a browser's own error page: nothing to wait for.
    waiting = done || !frame.contentDocument ? 0 : requestAnimationFrame(look);
  };
  look();
  return { apply, stop: () => cancelAnimationFrame(waiting) };
}

/**
 * Analytics, and Sentry's replays and timings, only with this embed's own consent.
 *
 * No account is known inside an embed, so the account opt-out cannot reach it
 * and consent is the only gate (SPEC §15). Nothing is fetched before Allow.
 * Error reports start regardless, scrubbed, as they do in the app.
 */
function startAnalytics(root: HTMLElement, format: EmbedFrame["format"]): () => void {
  const analytics = analyticsConfigured();
  if (!analytics && !monitoringConfigured()) return () => {};
  const begin = () => {
    monitoringConsentGranted();
    if (!analytics) return;
    void setAnalyticsOptOut(false).then(() => {
      logPageView(window.location.pathname);
      logEvent({ name: "doc_open", params: { format, sandboxed: true, embedded: true } });
    });
  };
  const consent = readConsent();
  if (consent === "granted") {
    begin();
    return () => {};
  }
  if (consent === "denied") return () => {};
  return showConsentBar(root, (answer) => {
    writeConsent(answer);
    if (answer === "granted") begin();
  });
}

/** Start everything the page's script owns. Returns the detach, for tests. */
export function startEmbed(frame: HTMLIFrameElement, root: HTMLElement): () => void {
  const info = readFrame(frame);
  if (!info) return () => {};
  // No account here, so nothing to wait for (monitoring.ts).
  void startMonitoring({ account: false });

  // Out of view until the observer says otherwise: an embed nobody has
  // scrolled to is not being read.
  const tracker = trackView(info.docId, info.versionId, info.k, { surface: "embed", inView: false });
  const stopView = watchInView(frame, (inView) => tracker.setInView(inView));
  // How each part is read, for the document's owner (SPEC §4 "Engagement").
  // Whether this reader may be listed is the server's to read from an account.
  const collector = createCollector(tracker.clock);
  tracker.setDetail(() => collector.detail());

  const notes = keepNotesOut(frame);

  let detach: (() => void) | null = null;
  const attach = () => {
    detach?.();
    detach = null;
    const doc = documentIn(frame);
    if (!doc) return;
    notes.apply();
    const stops = [attachOutboundLinks(doc, openBeside), watchActivity(doc, () => tracker.markActive()), collector.attach(doc)];
    detach = () => {
      for (const stop of stops) stop();
    };
  };
  // Every load, because a bundle's own pages navigate the frame.
  frame.addEventListener("load", attach);
  // The frame may have loaded before this module ran.
  if (frame.contentDocument?.readyState === "complete") attach();

  const stopConsent = startAnalytics(root, info.format);

  return () => {
    frame.removeEventListener("load", attach);
    detach?.();
    notes.stop();
    stopView();
    stopConsent();
    // The last beat carries the last detail, so the collector stops after it.
    tracker.stop();
    collector.stop();
  };
}
