// SPDX-License-Identifier: Apache-2.0
// The page of a version an earlier renderer drew: telling whether an edit still holds that drawing, and reading it back (SPEC §11).

import { splitFrontMatter } from "./frontmatter";
import { parseMarkdown, renderMarkdownBody } from "./render";
import { envOf, isBlank, keyOf, linesOf, sideOf, type References, type Side } from "./blocks";

/**
 * A version is never rendered again, so the page somebody edits may be one the
 * renderer before `bikeshed-2` drew. That page shows its front matter as text,
 * an alert as a plain quote that begins `[!NOTE]`, and a one-word footnote as a
 * link to its note, the note itself being nowhere. Read as a page of today,
 * the front matter is written twice, the alert loses its marker and the
 * footnote its text.
 *
 * Which drawing is it?
 * --------------------
 * The version's renderer says only that the page MAY be the old drawing: a
 * draft over that version is drawn by today's. Nothing outside the body can
 * settle it, because the live log (SPEC §6b) keeps the body somebody began
 * editing and puts it into whatever page the next editor loads, so the old body
 * sits under today's `<head>` from the second session on. A mark in the body
 * would be lost with the element that carries it, when somebody selects the
 * page and types, and would be missing from a page an agent posts. So the body
 * is judged by what it shows: the three things the two renderers draw
 * differently, taken from the base's own text, each of which one of them draws
 * and the other cannot.
 *
 * A page that shows none of them, because they were all edited away, is read
 * as the old one. Nothing it says is then read differently, and the
 * definitions the old page could not show stay in the file.
 */

/** Whether a version was rendered as Markdown was read before `bikeshed-2`, by the version it records. */
export function drawnBefore(rendererVersion: unknown): boolean {
  const n = typeof rendererVersion === "string" ? /\+bikeshed-(\d+)$/.exec(rendererVersion) : null;
  return n !== null && Number(n[1]) < 2;
}

/** An edit of the old drawing, as the splice takes it. */
export interface PageBefore {
  /** The edit as Markdown, less the front matter's own drawing. */
  text: string;
  /**
   * What to write for each line of `text` that no line of the base stands for:
   * the alerts' markers and the footnotes' references as today's Markdown has
   * them. One entry a line; an entry may hold a line break.
   */
  written: string[];
  /** The base's definitions, which the page resolved and never showed. */
  references: References | undefined;
}

/** markdown-it's own normalization of a label. */
const normal = (label: string): string => label.trim().replace(/\s+/g, " ").toLowerCase().toUpperCase();

/** A footnote reference as the serializer writes the old drawing's link, up to its target. */
const NOTE_LINK = /\[(\^(?:\\.|[^\]\\\s])+)\](?=\()/g;
/** A footnote label nobody's link holds: what today's page shows. */
const NOTE_TEXT = /\[(\^(?:\\.|[^\]\\\s])+)\](?![(:])/g;
const unescape = (text: string): string => text.replace(/\\([!-/:-@[-`{-~])/g, "$1");

/** A label typed straight before such a link, which the two together would make one link of. */
const TYPED_LABEL = /\[(\^[^\]\\\s]+)\](?=\[\^(?:\\.|[^\]\\\s])+\]\()/g;

/**
 * The footnote whose link `line` holds at `end`, just after the link's text:
 * the label it was written by, and where its target ends. `[^1][^2]` was drawn
 * as one link, the first label to the second's note, and is both labels.
 */
function noteAt(notes: BaseBefore["notes"], line: string, label: string, end: number): { labels: string; end: number } | null {
  const own = notes.get(normal(label));
  if (own && line.startsWith(own.target, end)) return { labels: `[${label}]`, end: end + own.target.length };
  for (const { label: other, target } of notes.values()) if (line.startsWith(target, end)) return { labels: `[${label}][${other}]`, end: end + target.length };
  return null;
}

/** What a line can hold before its words: the marks of the quotes and lists it stands in. */
const NESTING = String.raw`(?:[ \t]|>|[-*+] |\d+[.)] )*`;
/** A line that starts as a footnote's text does. */
const NOTE_LINE = new RegExp(String.raw`^${NESTING}\[\^[^\]\s]+\]:`);
/** The same in a source: the definition's line, and its label. */
const NOTE_WRITTEN = new RegExp(String.raw`^${NESTING}(\[(\^[^\]\r\n]+)\]:[^\r\n]*)`, "gm");
/** A quote that begins with a marker the old renderer drew as text: what it stands in, the marker, then the rest of its line. */
const DRAWN_MARKER = new RegExp(String.raw`^(${NESTING}> )\\\[!(note|tip|important|warning|caution)\\\](?:\\$| |$)(.*)$`, "i");
/** A marker with words after it on its own line: a plain quote then and now. */
const LITERAL_MARKER = new RegExp(String.raw`^${NESTING}>[ \t]*\\?\[!(\w+)\\?\][ \t]+\S`, "gm");
/** What, at the start of a line, would begin a block rather than go on with a paragraph. */
const BLOCK_START = /^(?:[-+*](?=\s|$)|#{1,6}(?=\s|$)|>|=+\s*$|-{2,}\s*$|~~~|```)/;

/** An address no page holds, which stands for a footnote's target while one line is tried. */
const PROBE = "https://note.invalid/";

const textOf = (side: Side, [start, end]: [number, number]): string => side.lines.slice(start, end).join("\n");
const letters = (text: string): string => text.replace(/[^\p{L}\p{N}]+/gu, "");

/** Where `run` starts in `blocks`, each time. */
function runsOf(blocks: string[], run: string[]): number[] {
  const found: number[] = [];
  for (let i = 0; run.length > 0 && i + run.length <= blocks.length; i++) {
    if (run.every((text, k) => blocks[i + k] === text)) found.push(i);
  }
  return found;
}

/** How the old renderer drew a base, and what of it only that renderer drew. */
interface BaseBefore {
  references: References | undefined;
  /** The base's `[^label]:` definitions by normalized label: the label as the base spells it, and the link target the serializer writes for a reference to it. */
  notes: Map<string, { label: string; target: string }>;
  /** The marker types, in lower case, that are alerts now wherever the old page begins a quote with one. */
  alerts: Set<string>;
  /** The front matter's drawing, block by block, as the serializer writes it. */
  drawing: string[];
  /** How often the body itself has that same run of blocks. */
  own: number;
  /** When the closing fence ran on into the body's first words: the last block of the drawing with those words, and the words alone. */
  runOn: { whole: string; body: string } | null;
}

function baseBefore(prefix: string, body: string): BaseBefore | null {
  const side = /\[[\^!]/.test(body) || prefix !== "" ? sideOf(body, "before") : null;
  if (!side) return null;
  const references = side.references;

  const notes: BaseBefore["notes"] = new Map();
  const spelled = new Map(Array.from(body.matchAll(/\[(\^[^\]\r\n]+)\]:/g), (m) => [normal(m[1]), m[1]]));
  for (const label of Object.keys(references ?? {})) {
    if (!label.startsWith("^")) continue;
    const link = keyOf(`[${label}]\n`, references, "before").trim();
    const at = link.lastIndexOf("](");
    if (at > 0) notes.set(label, { label: spelled.get(label) ?? label, target: link.slice(at + 1) });
  }

  const alerts = new Set<string>();
  if (/\[!/.test(body)) {
    for (const token of parseMarkdown(body, {}, "now")) {
      const type = token.type === "blockquote_open" ? /markdown-alert-(\w+)$/.exec(token.attrGet("class") ?? "") : null;
      if (type) alerts.add(type[1]);
    }
    // A quote with words on the marker's own line is no alert, and the old page drew the two alike.
    for (const m of body.matchAll(LITERAL_MARKER)) alerts.delete(m[1].toLowerCase());
  }

  const base: BaseBefore = { references, notes, alerts, drawing: [], own: 0, runOn: null };
  if (prefix !== "") {
    const drawn = keyOf(prefix, references, "before");
    const drawnSide = sideOf(drawn, "before", references);
    base.drawing = drawnSide ? drawnSide.blocks.map((b) => textOf(drawnSide, b)) : [];
  }
  if (letters(base.drawing.join("")) !== "") {
    const run = base.drawing;
    const sources = side.blocks.map((b) => textOf(side, b));
    // Rendering every block to find a copy costs what a save does; the letters alone rule out nearly all of them.
    const want = run.map(letters);
    const have = sources.map(letters);
    for (const i of runsOf(have, want)) {
      if (run.every((text, k) => keyOf(`${sources[i + k]}\n`, references, "before").trim() === text)) base.own++;
    }
  }
  if (base.drawing.length > 0) {
    const front = linesOf(prefix).length;
    const source = sideOf(prefix + body, "before", references);
    const over = source?.blocks.find(([start, end]) => start < front && end > front);
    if (source && over) {
      base.runOn = {
        whole: keyOf(`${textOf(source, over)}\n`, references, "before").trim(),
        body: keyOf(`${source.lines.slice(front, over[1]).join("\n")}\n`, references, "before").trim(),
      };
    }
  }
  return base.notes.size > 0 || base.alerts.size > 0 || base.drawing.length > 0 ? base : null;
}

/** The edit's own lines where they start a `[^label]:` paragraph, which the old renderer would take for a definition. */
function noteLines(text: string, lines: string[]): number[] {
  const starts: number[] = [];
  if (!/\[\^/.test(text)) return starts;
  const code = new Set<number>();
  for (const token of parseMarkdown(text, {}, "now")) {
    if ((token.type === "fence" || token.type === "code_block" || token.type === "html_block") && token.map) {
      for (let i = token.map[0]; i < token.map[1]; i++) code.add(i);
    }
  }
  lines.forEach((line, i) => {
    if (!code.has(i) && NOTE_LINE.test(line)) starts.push(i);
  });
  return starts;
}

/**
 * An edit of the old renderer's drawing of `base`, or null when the edit holds
 * today's drawing or the two renderers draw the base alike. `whole` is the
 * edit as the serializer writes it.
 */
export function readBefore(base: string, editedHtml: string, whole: string): PageBefore | null {
  const { prefix, body } = splitFrontMatter(base);
  const was = baseBefore(prefix, body);
  if (!was) return null;

  let lines = linesOf(whole);
  const labelled = noteLines(whole, lines);

  // What only the old page shows, and only today's.
  let old = 0;
  let now = editedHtml.split("markdown-alert-title\"").length - 1;
  let loose = 0;
  for (const line of lines) {
    const marker = DRAWN_MARKER.exec(line);
    if (marker && was.alerts.has(marker[2].toLowerCase())) old++;
    if (was.notes.size === 0 || !line.includes("[^")) continue;
    for (const m of line.matchAll(NOTE_LINK)) {
      if (noteAt(was.notes, line, unescape(m[1]), m.index + m[0].length)) old++;
    }
    for (const m of line.matchAll(NOTE_TEXT)) if (was.notes.has(normal(unescape(m[1])))) loose++;
  }
  for (const i of labelled) {
    const label = /\[(\^[^\]\s]+)\]:/.exec(lines[i]);
    if (label && was.notes.has(normal(unescape(label[1])))) now++;
  }

  // A line that only looks like a definition is the page's text, which the old renderer wrote escaped.
  const plain = new Map<number, string>();
  for (const i of labelled) {
    plain.set(i, lines[i]);
    lines[i] = lines[i].replace(/\[(\^[^\]\s]+)\]:/, "\\[$1\\]:");
  }

  let written = lines.map((line, i) => plain.get(i) ?? line);
  if (was.notes.size > 0) lines = lines.map((line) => line.replace(TYPED_LABEL, "\\[$1\\]"));
  if (was.drawing.length > 0) {
    let side = sideOf(`${lines.join("\n")}\n`, "before", was.references);
    const cut = side && runOnCut(side, was);
    if (side && cut) {
      lines = [...lines.slice(0, cut.start), ...cut.lines, ...lines.slice(cut.end)];
      written = [...written.slice(0, cut.start), ...cut.lines, ...written.slice(cut.end)];
      side = sideOf(`${lines.join("\n")}\n`, "before", was.references);
    }
    if (side) {
      // Rules alone, an empty block's drawing, are its only at the very top: a person draws those too.
      const bare = letters(was.drawing.join("")) === "";
      const found = runsOf(side.blocks.map((b) => textOf(side as Side, b)), was.drawing).filter((at) => !bare || at === 0);
      if (found.length > (bare ? 0 : was.own)) {
        old++;
        // The drawing is the front matter's, which stays above the page as it is, so it isn't the page's to write.
        const start = side.blocks[found[0]][0];
        let end = side.blocks[found[0] + was.drawing.length - 1][1];
        while (end < lines.length && isBlank(lines[end])) end++;
        lines.splice(start, end - start);
        written.splice(start, end - start);
      }
    }
  }
  if (old !== now ? old < now : loose > 0) return null;

  const text = lines.length > 0 ? `${lines.join("\n")}\n` : "\n";
  for (const [start, end] of sideOf(text, "before", was.references)?.blocks ?? []) today(written, start, end, was);
  return { text, written, references: was.references };
}

/** The block the closing fence's words share with the body's first, parted in two, if the front matter's are as they were drawn. */
function runOnCut(side: Side, was: BaseBefore): { start: number; end: number; lines: string[] } | null {
  const last = was.drawing[was.drawing.length - 1];
  if (!was.runOn || last === undefined) return null;
  for (const block of side.blocks) {
    const text = textOf(side, block);
    let rest: string | null = null;
    if (text === was.runOn.whole) rest = was.runOn.body;
    else {
      const heading = /^#{1,6} /.exec(text)?.[0] ?? "";
      const after = text.slice(heading.length);
      if (after.startsWith(`${last} `)) rest = heading + after.slice(last.length + 1);
      else if (after.startsWith(`${last}\\\n`)) rest = heading + after.slice(last.length + 2);
    }
    if (rest !== null) return { start: block[0], end: block[1], lines: [...last.split("\n"), "", ...rest.split("\n")] };
  }
  return null;
}

/** One block of the old page, in place, as today's Markdown writes the same thing. */
function today(lines: string[], start: number, end: number, was: BaseBefore): void {
  if (was.notes.size > 0) notesOfToday(lines, start, end, was);
  if (was.alerts.size > 0) alertsOfToday(lines, start, end, was);
}

function notesOfToday(lines: string[], start: number, end: number, was: BaseBefore): void {
  /** One line with each link to a note as `as` writes it. */
  const rewrite = (line: string, as: (labels: string, link: string) => string): string => {
    let out = "";
    let at = 0;
    for (const m of line.matchAll(NOTE_LINK)) {
      const note = m.index < at ? null : noteAt(was.notes, line, unescape(m[1]), m.index + m[0].length);
      if (!note) continue;
      out += line.slice(at, m.index) + as(note.labels, line.slice(m.index, note.end));
      at = note.end;
    }
    return out + line.slice(at);
  };
  // In code the same characters are the author's own: there, no link is drawn for another put in its place.
  let n = 0;
  const probe = lines.slice(start, end).map((line) => rewrite(line, () => `[-](${PROBE}${n++})`));
  if (n === 0) return;
  const drawn = renderMarkdownBody(`${probe.join("\n")}\n`, envOf(was.references), "before");
  const links = new Set(Array.from(drawn.matchAll(new RegExp(`<a href="${PROBE}(\\d+)">`, "g")), (m) => Number(m[1])));
  n = 0;
  for (let i = start; i < end; i++) lines[i] = rewrite(lines[i], (labels, link) => (links.has(n++) ? labels : link));
}

function alertsOfToday(lines: string[], start: number, end: number, was: BaseBefore): void {
  const marked: number[] = [];
  for (let i = start; i < end; i++) {
    const marker = DRAWN_MARKER.exec(lines[i]);
    if (marker && was.alerts.has(marker[2].toLowerCase())) marked.push(i);
  }
  if (marked.length === 0) return;
  const alerts = (block: string[]): number => parseMarkdown(`${block.join("\n")}\n`, {}, "now").filter((t) => t.type === "blockquote_open" && t.attrGet("class")?.includes("markdown-alert")).length;
  const block = lines.slice(start, end);
  const before = alerts(block);
  // All at once, and one by one only if some of them are text after all: in code, or not where their quote begins.
  const all = block.map((line, k) => (marked.includes(start + k) ? markerOfToday(line) : line));
  if (alerts(all) === before + marked.length) all.forEach((line, k) => (lines[start + k] = line));
  else {
    for (const i of marked) {
      const tried = lines.slice(start, end);
      const had = alerts(tried);
      tried[i - start] = markerOfToday(lines[i]);
      if (alerts(tried) === had + 1) lines[i] = tried[i - start];
    }
  }
}

/** The marker on a line of its own, as GitHub reads one, and the words the page drew after it on the next. */
function markerOfToday(line: string): string {
  const [, nesting, type, words] = DRAWN_MARKER.exec(line) as RegExpExecArray;
  // Words that went on with a paragraph must not begin a block on their own.
  const rest = words.replace(BLOCK_START, "\\$&").replace(/^(\d+)([.)])(?=\s|$)/, "$1\\$2");
  const under = nesting.replace(/[-*+] |\d+[.)] /g, (mark) => " ".repeat(mark.length));
  return `${nesting}[!${type}]${rest === "" ? "" : `\n${under}${rest}`}`;
}

/**
 * The definitions of the base that `markdown` refers to and no longer holds,
 * each as the base wrote it. The old page showed none, so whoever edited the
 * block one stood in could not have meant to delete it.
 */
export function lostNotes(body: string, markdown: string, references: References | undefined): string[] {
  const labels = Object.keys(references ?? {}).filter((label) => label.startsWith("^"));
  if (labels.length === 0) return [];
  const env = envOf(undefined);
  renderMarkdownBody(markdown, env, "before");
  const used = new Set(Array.from(markdown.matchAll(NOTE_TEXT), (m) => normal(unescape(m[1]))));
  const wanted = new Set(labels.filter((label) => used.has(label) && !(env.references && label in env.references)));
  if (wanted.size === 0) return [];
  const lost: string[] = [];
  for (const m of body.matchAll(NOTE_WRITTEN)) {
    if (wanted.delete(normal(m[2]))) lost.push(m[1].trimEnd());
  }
  return lost;
}
