// SPDX-License-Identifier: Apache-2.0
// What a version says it is, in a line: its page's description, or a Markdown page's first paragraph (SPEC §26).

import { readHead } from "./head";
import { splitFrontMatter } from "./markdown/frontmatter";

/** At most this much is kept: a card's line, not a summary. */
export const DESCRIPTION_MAX = 300;

/**
 * A template's card and a design's entry in a list show this, so it is taken
 * once, when the version is made and its page is in hand, and kept on the
 * version; the document's summary (`latest`) carries it, so a list reads no
 * bytes. An HTML page's own `<meta name="description">`, or a Markdown page's
 * first paragraph, which is where a template says whose review it serves.
 */
export function describePage(format: "html" | "markdown", text: string): string | undefined {
  const raw = format === "html" ? readHead(text).description ?? "" : firstParagraph(text);
  const line = raw.replace(/\s+/g, " ").trim();
  if (!line) return undefined;
  return line.length > DESCRIPTION_MAX ? `${line.slice(0, DESCRIPTION_MAX - 1).trimEnd()}…` : line;
}

/** The first paragraph of prose in Markdown, its inline marks taken off. */
export function firstParagraph(markdown: string): string {
  const { body } = splitFrontMatter(markdown);
  const lines: string[] = [];
  for (const line of body.split(/\r?\n/)) {
    const t = line.trim();
    if (!t) {
      if (lines.length) break;
      continue;
    }
    // Headings, lists, quotes, tables, fences, rules and raw HTML are not the prose that says what this is.
    if (/^(#{1,6}\s|[-*+]\s|\d+[.)]\s|>|\||```|~~~|<|---|\*\*\*|___)/.test(t)) {
      if (lines.length) break;
      continue;
    }
    lines.push(t);
  }
  return lines
    .join(" ")
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`~]+/g, "");
}
