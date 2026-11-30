// SPDX-License-Identifier: Apache-2.0
// Speaker notes hidden for the tab, while presenting and in print, with nothing of ours left in what is saved (SPEC §6).

import { describe, expect, it } from "vitest";
import { renderHook } from "@testing-library/react";
import { useSpeakerNotes } from "./useSpeakerNotes";
import { NOTES_HIDDEN_CSS, SPEAKER_NOTES_SELECTOR, speakerNotesIn } from "./notes";
import { NOTES_STYLE_ID, OWN_ATTR } from "../brand/dom";
import { serializeCleanHtml } from "../annotation/highlighter";

function deck(): Document {
  return new DOMParser().parseFromString(
    `<!doctype html><html><head><title>Deck</title></head><body>
<section class="slide" id="s1"><h2>One</h2><aside class="notes">Inside, as other tools write them.</aside></section>
<aside class="speaker-notes"><p>After, as the deck kit writes them.</p></aside>
<section class="slide" id="s2"><h2>Two</h2></section>
</body></html>`,
    "text/html",
  );
}

/** The CSS the hook put in the frame, by either route. */
function cssIn(doc: Document): string {
  const adopted = (doc as Document & { adoptedStyleSheets?: CSSStyleSheet[] }).adoptedStyleSheets ?? [];
  const fromSheets = adopted.map((s) => Array.from(s.cssRules).map((r) => r.cssText).join("")).join("");
  return fromSheets + (doc.getElementById(NOTES_STYLE_ID)?.textContent ?? "");
}

describe("speaker notes", () => {
  it("are both conventions' markup, counted", () => {
    expect(SPEAKER_NOTES_SELECTOR).toBe(".speaker-notes, aside.notes");
    expect(speakerNotesIn(deck())).toBe(2);
    expect(speakerNotesIn(null)).toBe(0);
  });

  it("are hidden when the reader asks, and otherwise left out of print only", () => {
    const doc = deck();
    const { rerender } = renderHook((p: { hidden: boolean }) => useSpeakerNotes({ doc, epoch: 1, hidden: p.hidden, editing: false }), { initialProps: { hidden: false } });
    const shown = cssIn(doc).replace(/\s/g, "");
    expect(shown).toMatch(/^@mediaprint\{\.speaker-notes,aside\.notes\{display:none!important;?\}\}$/);
    expect(NOTES_HIDDEN_CSS).toBe(".speaker-notes, aside.notes{display:none!important}");
    rerender({ hidden: true });
    expect(cssIn(doc).replace(/\s/g, "")).toContain(".speaker-notes,aside.notes{display:none!important}");
    expect(cssIn(doc)).not.toContain("@media print");
  });

  it("put nothing in the document while editing, and leave nothing behind", () => {
    const doc = deck();
    const editing = renderHook(() => useSpeakerNotes({ doc, epoch: 1, hidden: true, editing: true }));
    expect(cssIn(doc)).toBe("");
    editing.unmount();
    const reading = renderHook(() => useSpeakerNotes({ doc, epoch: 1, hidden: true, editing: false }));
    expect(cssIn(doc)).not.toBe("");
    // Whatever route it took, the saved bytes carry none of it.
    expect(serializeCleanHtml(doc)).not.toContain(NOTES_STYLE_ID);
    expect(serializeCleanHtml(doc)).not.toContain(`${OWN_ATTR}="notes-style"`);
    expect(serializeCleanHtml(doc)).toContain('class="speaker-notes"');
    reading.unmount();
    expect(cssIn(doc)).toBe("");
  });
});
