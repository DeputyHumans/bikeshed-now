// SPDX-License-Identifier: Apache-2.0
// The label on a source file's settings block while it is edited: "Tokens" or "Voice settings" (SPEC §25).

import { SOURCE_LABEL_ID, markOwn } from "../brand/dom";

/**
 * A DESIGN.md's or VOICE.md's front matter opens in the editor as a fenced
 * YAML block at the top of the page (`lib/design/sourcefile.ts`), and a person
 * needs to be told what it is. The placeholders' rules hold here too
 * (wysiwyg/placeholders.ts):
 *
 *   1. Nothing goes in the author's content: no node, no attribute. The label
 *      is a `::before` on the block, so it is not in `textContent`, which the
 *      server's Markdown serializer reads, and not a node anybody can type in.
 *   2. It is ONE stylesheet in the head, marked as ours, which the serializer
 *      strips by marker value and the editor removes when it lets go.
 *
 * The block is the first thing on the page, in the renderer's first section,
 * which is where the server puts front matter and nowhere else.
 */
const FIRST_BLOCK = "main > section:first-child > pre:first-child";

export function markSourceLabel(doc: Document, label: string): void {
  clearSourceLabel(doc);
  const style = doc.createElement("style");
  style.id = SOURCE_LABEL_ID;
  markOwn(style, "source-label-style");
  style.textContent = `
    ${FIRST_BLOCK}::before {
      content: ${JSON.stringify(label)};
      display: block;
      margin-bottom: 6px;
      font: 600 12px/1.4 system-ui, sans-serif;
      letter-spacing: 0.02em;
      color: #5b5f6b;
      user-select: none;
    }
  `;
  (doc.head ?? doc.documentElement).appendChild(style);
}

export function clearSourceLabel(doc: Document): void {
  doc.getElementById(SOURCE_LABEL_ID)?.remove();
}
