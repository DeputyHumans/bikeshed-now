// SPDX-License-Identifier: Apache-2.0
// Starts and stops the reading clock, and measures how each part is read while it runs (SPEC §4).

import { useCallback, useEffect, useRef } from "react";
import { watchActivity } from "./frameWatch";
import { trackView, type ViewTracker } from "../stats";
import { createCollector, type Collector } from "../engagement/collector";

/** The viewer's deck, as `useDeck` answers it: which slide a paged deck shows. */
export interface ReadingDeck {
  paged: boolean;
  locate: () => number;
}

/**
 * The tracker owns the clock; this hook owns its lifetime and wires the
 * interaction signal.
 *
 * Interaction is observed INSIDE the document, not in the parent: a reader
 * scrolling a deck never touches the parent frame, and counting them idle would
 * make the whole statistic a measure of how often somebody clicks the toolbar.
 *
 * The engagement collector lives as long as the clock, one per session, and is
 * attached to each document the frame loads. It only listens and measures, and
 * puts nothing in the document, so where this hook is declared relative to
 * `useInlineEditor` does not matter; `viewer/invariant.test.tsx` holds it to that.
 */
export function useReadingSession(options: {
  docId: string;
  versionId: string | null;
  /** An unlisted document's key, from the URL. The server needs it to count the view. */
  k?: string;
  doc: Document | null;
  epoch: number;
  /** Reading a draft is editing, not reading. It is not a view. */
  enabled: boolean;
  deck?: ReadingDeck;
}): { note: (action: "print" | "download") => void } {
  const { docId, versionId, k, doc, epoch, enabled, deck } = options;
  const tracker = useRef<ViewTracker | null>(null);
  const collector = useRef<Collector | null>(null);
  // Read when measured, never captured: `paged` is decided after the frame loads.
  const deckNow = useRef<ReadingDeck | undefined>(deck);
  deckNow.current = deck;

  useEffect(() => {
    if (!enabled || !versionId) return;
    const t = trackView(docId, versionId, k || undefined);
    const c = createCollector(t.clock);
    t.setDetail(() => c.detail());
    tracker.current = t;
    collector.current = c;
    return () => {
      // Stopping the tracker sends the last beat, which carries the last detail.
      t.stop();
      c.stop();
      tracker.current = null;
      collector.current = null;
    };
  }, [enabled, docId, versionId, k]);

  useEffect(() => {
    if (!doc || !tracker.current) return;
    // Where no gesture is delivered (viewer/frameWatch.ts), what a reader does
    // to the page is what can be seen of it: a scroll, or a selection.
    return watchActivity(doc, () => tracker.current?.markActive());
  }, [doc, epoch]);

  useEffect(() => {
    if (!doc || !collector.current) return;
    return collector.current.attach(doc, {
      paged: () => deckNow.current?.paged ?? false,
      locate: () => deckNow.current?.locate() ?? -1,
    });
  }, [doc, epoch, enabled, versionId]);

  const note = useCallback((action: "print" | "download") => collector.current?.note(action), []);
  return { note };
}
