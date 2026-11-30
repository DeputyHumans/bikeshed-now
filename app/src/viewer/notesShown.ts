// SPDX-License-Identifier: Apache-2.0
// Whether this tab shows a document's speaker notes, for the tab alone (SPEC §6).

import { useCallback, useSyncExternalStore } from "react";

/**
 * Speaker notes show under their slides until a reader hides them, and then
 * stay hidden in every document opened in the tab, the viewer remounting for
 * each, until the tab is reloaded: held in this module, as the comments switch
 * is (othersShown.ts), and not on the account, because hiding them is a moment
 * of reading the slides alone, not a layout somebody prefers. Presenting and
 * printing leave them out whatever this says (useSpeakerNotes.ts).
 */
let shown = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setNotesShown(next: boolean): void {
  if (next === shown) return;
  shown = next;
  for (const listener of [...listeners]) listener();
}

/** The switch, and a way to flip it. */
export function useNotesShown(): [boolean, (next: boolean) => void] {
  const value = useSyncExternalStore(subscribe, () => shown, () => true);
  return [value, useCallback((next: boolean) => setNotesShown(next), [])];
}

/** The ⋮ menu's entry for the switch, there only for a document that has notes. */
export function notesMenuEntry(shown: boolean, set: (next: boolean) => void): { id: string; label: string; onSelect: () => void } {
  return {
    id: "notes",
    label: shown ? "Hide speaker notes" : "Show speaker notes",
    onSelect: () => set(!shown),
  };
}
