// SPDX-License-Identifier: Apache-2.0
// What a page shows of the things two renderers draw differently, read from its elements (SPEC §11).

import TurndownService from "turndown";

/** A page as `drawnbefore.ts` weighs it. */
export interface Shown {
  /**
   * How often the page shows each thing that can tell one drawing from the
   * other: an alert, a quote that begins with a marker, a link or a picture
   * with its target, a footnote's label in the text, and a note's label and
   * words where one is written out. Which of them do tell is for whoever
   * compares two drawings: alone, none of them says anything.
   */
  counts: Map<string, number>;
  /** The notes written out, in order: each label with its words, both as `counts` names them. */
  notes: { label: string; words: string }[];
  /** Each block of text in order, with the section it stands in: `section|element|words`. */
  blocks: string[];
  /** The text of the renderer's own stylesheet, when the page came with one. */
  theme: string | null;
}

/** The part of turndown's DOM read here (serialize.ts says why it is typed by hand). */
interface PageNode {
  nodeName: string;
  id?: string;
  textContent: string | null;
  parentNode: PageNode | null;
  getAttribute(name: string): string | null;
}

const TEXT_BLOCKS = new Set(["P", "H1", "H2", "H3", "H4", "H5", "H6", "LI", "PRE", "TD", "TH", "HR"]);
const ALERT = /(?:^|\s)markdown-alert-(note|tip|important|warning|caution)(?:\s|$)/;
const MARKER = /^\s*\[!(note|tip|important|warning|caution)\]/i;
/** A footnote's label, and whether it begins the note itself. */
const LABEL = /\[(\^[^\]\s]+)\](:?)/g;

const squeezed = (text: string | null): string => (text ?? "").replace(/\s+/g, " ").trim();

function sectionOf(node: PageNode): string {
  for (let p = node.parentNode; p; p = p.parentNode) if (p.nodeName === "SECTION") return p.getAttribute("id") ?? "";
  return "";
}

/**
 * Read a page, whole or a fragment. Turndown is only the walker here, so the
 * page is parsed as `htmlToMarkdown` parses it: a rule for every element notes
 * what it is and writes nothing. Code samples and comments that hold markup of
 * ours are text, or not there at all, and are never taken for it.
 */
export function shownBy(html: string, themeId: string): Shown {
  const counts = new Map<string, number>();
  const notes: Shown["notes"] = [];
  const blocks: string[] = [];
  let theme: string | null = null;
  const note = (key: string): void => void counts.set(key, (counts.get(key) ?? 0) + 1);

  const visit = (node: PageNode): void => {
    const tag = node.nodeName.toUpperCase();
    if (TEXT_BLOCKS.has(tag)) {
      const text = squeezed(node.textContent);
      blocks.push(`${sectionOf(node)}|${tag}|${text}`);
      if (tag === "P" && text.startsWith("[^")) {
        const labels = Array.from(text.matchAll(LABEL)).filter((m) => m[2] !== "");
        labels.forEach((m, i) => {
          const words = text.slice(m.index + m[0].length, labels[i + 1]?.index).trim();
          notes.push({ label: m[1], words });
          note(`note ${m[1]}`);
          note(`words ${words}`);
        });
      }
    } else if (tag === "BLOCKQUOTE") {
      const alert = ALERT.exec(node.getAttribute("class") ?? "");
      const marker = alert ? null : MARKER.exec(node.textContent ?? "");
      if (alert) note(`alert ${alert[1]}`);
      else if (marker) note(`marker ${marker[1].toLowerCase()}`);
    } else if (tag === "A") note(`link ${node.getAttribute("href") ?? ""} ${squeezed(node.textContent)}`);
    else if (tag === "IMG") note(`image ${node.getAttribute("src") ?? ""} ${squeezed(node.getAttribute("alt"))}`);
    else if (tag === "STYLE" && theme === null && node.id === themeId) theme = node.textContent ?? "";
  };

  const walker = new TurndownService({ blankReplacement: () => "" });
  walker.addRule("note", {
    filter: () => true,
    replacement: (_content, node) => {
      visit(node as unknown as PageNode);
      return "";
    },
  });
  // Text outside code comes through here, and only here.
  walker.escape = (text: string): string => {
    for (const m of text.matchAll(LABEL)) if (m[2] === "") note(`label ${m[1]}`);
    return "";
  };
  if (html !== "") walker.turndown(html);
  return { counts, notes, blocks, theme };
}
