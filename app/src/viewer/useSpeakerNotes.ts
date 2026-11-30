// SPDX-License-Identifier: Apache-2.0
// Speaker notes hidden when a reader asks, while presenting, and in print, with nothing put in the document (SPEC §6).

import { useEffect } from "react";
import { frameSheet } from "../annotation/paint";
import { NOTES_STYLE_ID } from "../brand/dom";
import { NOTES_HIDDEN_CSS } from "./notes";

/**
 * A stylesheet in the frame: adopted, so no node enters the document, or a
 * `<style>` of ours that the strip removes before any save (CLAUDE.md, rule 3).
 * It always leaves notes out of print, as a deck's own stylesheet usually does
 * and a page made elsewhere may not, and hides them on screen when `hidden`.
 *
 * Nothing while editing: a person editing the deck edits its notes, and the
 * editor's document must hold nothing of ours. Declared before
 * useInlineEditor, and in viewer/invariant.test.tsx's harness, like every hook
 * that reaches into the document.
 */
export function useSpeakerNotes({
  doc,
  epoch,
  hidden,
  editing,
}: {
  doc: Document | null;
  epoch: number;
  /** The reader hid them, or is presenting. */
  hidden: boolean;
  editing: boolean;
}): void {
  useEffect(() => {
    if (!doc || editing) return;
    const sheet = frameSheet(doc, NOTES_STYLE_ID, "notes-style");
    sheet.set(hidden ? NOTES_HIDDEN_CSS : `@media print{${NOTES_HIDDEN_CSS}}`);
    return () => sheet.remove();
  }, [doc, epoch, hidden, editing]);
}
