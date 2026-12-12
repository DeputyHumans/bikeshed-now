// SPDX-License-Identifier: Apache-2.0
// The page of a version an earlier renderer drew: telling whether an edit still holds that drawing, and reading it back (SPEC §11).

import { splitFrontMatter } from "./frontmatter";
import { parseMarkdown, renderMarkdownBody } from "./render";
import { envOf, isBlank, keyOf, linesOf, sideOf, type References, type Side } from "./blocks";
import { shownBy, type Shown } from "./shown";
import { MARKDOWN_THEME_ID } from "./theme";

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
 * draft over that version is drawn by today's. Its stylesheet settles it one
 * way. A page that came with the old renderer's is the version's own page, and
 * nothing puts another body into it: the live log (SPEC §6b) holds a body that
 * was drawn for a draft only in an epoch that began with that draft. Today's
 * stylesheet says nothing, because the log keeps the body somebody began
 * editing and puts it into whatever page the next editor loads, so the old body
 * sits under today's `<head>` from the second session on. A mark in the body
 * would be lost with the element that carries it, when somebody selects the
 * page and types, and would be missing from a page an agent posts.
 *
 * So the body is weighed. The base is drawn both ways, and only what the two
 * drawings show a different number of times counts, up to the difference: a
 * literal marker, a label in code or a sample of our own markup is in both and
 * says nothing. What the body shows is compared, never what it lacks, since a
 * person deletes things from either. Two things are no sign of today's drawing
 * whatever they weigh: a note typed again while the link to it still stands,
 * as only the old page hides one, and any of it beside the front matter's own
 * drawing, which today's renderer never makes.
 *
 * When nothing tells, the page is read as the old one. That keeps a definition
 * the page never showed, where the other reading would lose it; today's page
 * read so shows a footnote again that somebody deleted whole, and says nothing
 * else differently. A base both renderers draw alike has no old reading.
 */

/** Whether a version was rendered as Markdown was read before `bikeshed-2`, by the version it records. */
export function drawnBefore(rendererVersion: unknown): boolean {
  const n = typeof rendererVersion === "string" ? /\+bikeshed-(\d+)$/.exec(rendererVersion) : null;
  return n !== null && Number(n[1]) < 2;
}

/** An edit of the old drawing, as the splice takes it. */
export interface PageBefore {
  /** The base as the page shows it apart: its front matter, with what ran on from it, and the rest. */
  prefix: string;
  body: string;
  /** The edit as Markdown, less the front matter's own drawing. */
  same: string;
  /** The same for the old reading, which would take some of its words for a definition or a reference: those are escaped. */
  text: string;
  /**
   * What to write for each line of `text` that no line of the base stands for:
   * the alerts' markers and the footnotes' references as today's Markdown has
   * them. One entry a line; an entry may hold a line break.
   */
  written: string[];
  /** The base's definitions, which the page resolved and never showed. */
  references: References | undefined;
  /** The base's own lines for footnotes the page has a note for: the person's, who could not see there was one. */
  replaced: Set<string>;
}

/** markdown-it's own normalization of a label. */
const normal = (label: string): string => label.trim().replace(/\s+/g, " ").toLowerCase().toUpperCase();

/** A footnote reference as the serializer writes the old drawing's link, up to its target. */
const NOTE_LINK = /(?<!\\)\[(\^(?:\\.|[^\]\\\s])+)\](?=\()/g;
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
/** Such a line with its label escaped, so the old renderer reads text, and as it was. */
const asText = (line: string): string => (NOTE_LINE.test(line) ? line.replace(/\[(\^[^\]\s]+)\]:/, "\\[$1\\]:") : line);
const asNote = (line: string): string => line.replace(new RegExp(String.raw`^(${NESTING})\\\[(\^[^\]\s]+)\\\]:`), "$1[$2]:");
/** The same in a source: the definition's line, and its label. */
const NOTE_WRITTEN = new RegExp(String.raw`^${NESTING}(\[(\^[^\]\r\n]+)\]:[^\r\n]*)`, "gm");
/** A quote that begins with a marker the old renderer drew as text: what it stands in, the marker, then the rest of its line. */
const DRAWN_MARKER = new RegExp(String.raw`^(${NESTING}> )\\\[!(note|tip|important|warning|caution)\\\](?:\\$| |$)(.*)$`, "i");
/** What, at the start of a line, would begin a block rather than go on with a paragraph. */
const BLOCK_START = /^(?:[-+*](?=\s|$)|#{1,6}(?=\s|$)|>|=+\s*$|-{2,}\s*$|~~~|```)/;

/** What today's stylesheet has and the old renderer's had not. */
const ONLY_IN_THEME_NOW = ".markdown-alert-title";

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

/** How often `blocks` begins with `run`. */
function leading(blocks: string[], run: string[]): number {
  let times = 0;
  while (run.length > 0 && run.every((text, k) => blocks[times * run.length + k] === text)) times++;
  return times;
}

/** How the old renderer drew a base, and what of it only that renderer drew. */
interface BaseBefore {
  prefix: string;
  body: string;
  references: References | undefined;
  /** The base's `[^label]:` definitions by normalized label: the label as the base spells it, and the link target the serializer writes for a reference to it. */
  notes: Map<string, { label: string; target: string }>;
  /** The marker types, in lower case, that are alerts now wherever the old page begins a quote with one. */
  alerts: Set<string>;
  /** The front matter's drawing, block by block, as the serializer writes it. */
  drawing: string[];
  /** How often the body itself has that same run of blocks, or begins with it when it is rules alone. */
  own: number;
  /** The same drawing as the page's elements show it, each block in its section. */
  placed: string[];
  /** What the body's two drawings show a different number of times. */
  telling: Telling[];
  /** What the body's drawings show, when the two differ. */
  asBefore: Shown | null;
  asNow: Shown | null;
  /** When the closing fence ran on into the body's first words: the last block of the drawing with those words, and the words alone. */
  runOn: { whole: string; body: string } | null;
}

/** Something one drawing of the body shows more often than the other. */
interface Telling {
  what: string;
  before: number;
  now: number;
}

function tellingOf(before: Shown, now: Shown): Telling[] {
  return [...new Set([...before.counts.keys(), ...now.counts.keys()])]
    .map((what) => ({ what, before: before.counts.get(what) ?? 0, now: now.counts.get(what) ?? 0 }))
    .filter((t) => t.before !== t.now);
}

/** Whether a page still has a link only the old renderer drew, to this footnote or by its label. */
function stillLinked(label: string, was: BaseBefore, page: Shown): boolean {
  const href = was.references?.[label]?.href;
  if (href === undefined) return false;
  return was.telling.some(({ what, before, now }) => {
    if (before <= now || (page.counts.get(what) ?? 0) <= now) return false;
    const [kind, to, ...words] = what.split(" ");
    return (kind === "link" || kind === "image") && (to === href || normal(words.join(" ")) === label);
  });
}

/** How much of what only the old drawing shows is on a page, how much of what only today's does, and how much there could be of that. */
function weigh(was: BaseBefore, page: Shown): { old: number; now: number; all: number } {
  const sum = { old: 0, now: 0, all: 0 };
  // A note beside the link to it was typed by somebody who saw none, and is no sign of either drawing.
  const counts = new Map(page.counts);
  for (const { label, words } of page.notes) {
    if (!stillLinked(normal(label), was, page)) continue;
    for (const what of [`note ${label}`, `words ${words}`]) counts.set(what, (counts.get(what) ?? 0) - 1);
  }
  for (const { what, before, now } of was.telling) {
    const held = Math.max(0, (counts.get(what) ?? 0) - Math.min(before, now));
    if (before > now) sum.old += Math.min(held, before - now);
    else if (!what.startsWith("words ")) {
      sum.now += Math.min(held, now - before);
      sum.all += now - before;
    } else sum.now += Math.min(held, now - before);
  }
  return sum;
}

/**
 * The front matter and the body as the old page shows them apart. A closing
 * fence with no blank line under it ran on into the body's first words, and
 * words that would have been definitions were text there: those lines go with
 * the front matter, which the page shows them as a part of and the file keeps.
 * `over` is the block both share after that, if one is left.
 */
function splitBefore(prefix: string, body: string): { prefix: string; body: string; over: [number, number] | null } {
  const overOf = (head: string, rest: string): [number, number] | null => {
    const front = linesOf(head).length;
    return sideOf(head + rest, "before")?.blocks.find(([start, end]) => start < front && end > front) ?? null;
  };
  const over = prefix === "" ? null : overOf(prefix, body);
  if (!over) return { prefix, body, over };
  const own = sideOf(body, "before");
  const end = Math.min(over[1] - linesOf(prefix).length, own?.blocks[0]?.[0] ?? Infinity);
  let at = 0;
  for (let i = 0; i < end && own && i < own.lines.length && !isBlank(own.lines[i]); i++) {
    at += /^[^\r\n]*(?:\r\n?|\n)?/.exec(body.slice(at))?.[0].length ?? 0;
  }
  if (at === 0) return { prefix, body, over };
  const split = { prefix: prefix + body.slice(0, at), body: body.slice(at) };
  return { ...split, over: overOf(split.prefix, split.body) };
}

function baseBefore(front: string, whole: string): BaseBefore | null {
  // A definition straight under a closing fence was text to the old renderer, whatever its label.
  const marked = /\[[\^!]/.test(whole) || (front !== "" && /^ {0,3}\[/.test(whole));
  if (!marked && front === "") return null;
  let telling: Telling[] = [];
  let asBefore: Shown | null = null;
  let asNow: Shown | null = null;
  if (marked) {
    const before = renderMarkdownBody(front + whole, {}, "before");
    const now = renderMarkdownBody(whole, {}, "now");
    if (before === now) return null;
    asNow = shownBy(now, MARKDOWN_THEME_ID);
    asBefore = shownBy(before, MARKDOWN_THEME_ID);
    telling = tellingOf(asBefore, asNow);
  }
  const { prefix, body, over } = splitBefore(front, whole);
  const side = sideOf(body, "before");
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

  // A type that also begins a plain quote is left out: the old page drew the two alike.
  const alerts = new Set(
    telling.flatMap(({ what }) => (what.startsWith("alert ") && !asNow?.counts.has(`marker ${what.slice(6)}`) ? [what.slice(6)] : [])),
  );

  const base: BaseBefore = { prefix, body, references, notes, alerts, drawing: [], own: 0, placed: [], telling, asBefore, asNow, runOn: null };
  if (prefix !== "") {
    const drawn = keyOf(prefix, references, "before");
    const drawnSide = sideOf(drawn, "before", references);
    base.drawing = drawnSide ? drawnSide.blocks.map((b) => textOf(drawnSide, b)) : [];
    base.placed = shownBy(renderMarkdownBody(prefix, envOf(references), "before"), MARKDOWN_THEME_ID).blocks;
  }
  const sources = side.blocks.map((b) => textOf(side, b));
  if (letters(base.drawing.join("")) === "") {
    // Rules alone: only those at the very top can be the drawing, so only those count.
    base.own = leading(sources.slice(0, 20 * base.drawing.length).map((text) => keyOf(`${text}\n`, references, "before").trim()), base.drawing);
  } else {
    const run = base.drawing;
    // Rendering every block to find a copy costs what a save does; the letters alone rule out nearly all of them.
    const want = run.map(letters);
    const have = sources.map(letters);
    for (const i of runsOf(have, want)) {
      if (run.every((text, k) => keyOf(`${sources[i + k]}\n`, references, "before").trim() === text)) base.own++;
    }
  }
  if (base.drawing.length > 0 && over) {
    const lines = linesOf(prefix + body).slice(over[0], over[1]);
    base.runOn = {
      whole: keyOf(`${lines.join("\n")}\n`, references, "before").trim(),
      body: keyOf(`${lines.slice(linesOf(prefix).length - over[0]).join("\n")}\n`, references, "before").trim(),
    };
    // A heading or a paragraph as the body's words made it, in the section they named.
    const last = base.placed.length - 1;
    const block = shownBy(renderMarkdownBody(prefix + body, envOf(references), "before"), MARKDOWN_THEME_ID).blocks[last];
    if (block !== undefined) base.placed[last] = block.split("|", 2).join("|") + base.placed[last].slice(base.placed[last].split("|", 2).join("|").length);
  }
  // The edit's note lines are escaped before the two are compared.
  base.drawing = base.drawing.map((text) => text.split("\n").map(asText).join("\n"));
  if (base.runOn) base.runOn.whole = base.runOn.whole.split("\n").map(asText).join("\n");
  return base;
}

/** The edit's own lines that hold a label outside a block of code, and those that start a `[^label]:` paragraph, which the old renderer would take for a definition. */
function labelLines(text: string, lines: string[]): { labelled: number[]; notes: number[] } {
  const found = { labelled: [] as number[], notes: [] as number[] };
  if (!/\[\^/.test(text)) return found;
  const code = new Set<number>();
  for (const token of parseMarkdown(text, {}, "now")) {
    if ((token.type === "fence" || token.type === "code_block" || token.type === "html_block") && token.map) {
      for (let i = token.map[0]; i < token.map[1]; i++) code.add(i);
    }
  }
  lines.forEach((line, i) => {
    if (code.has(i) || !line.includes("[^")) return;
    found.labelled.push(i);
    if (NOTE_LINE.test(line)) found.notes.push(i);
  });
  return found;
}

/** How often a page shows the front matter as the renderer drew it: its blocks in a row, each in the section it was put in. */
function drawingsOn(page: Shown, was: BaseBefore): number {
  const last = was.placed.length - 1;
  return page.blocks.filter((_, at) =>
    was.placed.every((block, k) => page.blocks[at + k] === block || (k === last && was.runOn !== null && page.blocks[at + k]?.startsWith(`${block} `))),
  ).length;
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
  const page = shownBy(editedHtml, MARKDOWN_THEME_ID);
  const { old, now, all } = weigh(was, page);
  // The old renderer's own page. Only a post put together by hand has today's body in it, and that body shows it whole.
  const own = page.theme !== null && !page.theme.includes(ONLY_IN_THEME_NOW);
  const drawings = was.drawing.length > 0 ? drawingsOn(page, was) : 0;
  // Today's renderer draws no front matter, so a page that shows it, more often than the body itself has the same blocks,
  // is the old one whatever else it holds. Rules alone say nothing: a person puts those at the top of either.
  const front = letters(was.drawing.join("")) !== "" && drawings > (was.asNow ? drawingsOn(was.asNow, was) : 0);
  if (!front && (own ? old === 0 && all > 0 && now >= all : now > old)) return null;

  let lines = linesOf(whole);
  // A line that only looks like a definition is the page's text, which the old renderer wrote escaped.
  const plain = new Map<number, string>();
  const replaced = new Set<string>();
  const { labelled, notes } = labelLines(whole, lines);
  for (const i of notes) {
    plain.set(i, lines[i]);
    // One the old page shows by itself was no definition to its renderer, and is the base's own text.
    const label = unescape(/\[(\^[^\]\s]+)\]:/.exec(lines[i])?.[1] ?? "");
    const note = `note ${label}`;
    if (was.notes.has(normal(label)) && (page.counts.get(note) ?? 0) > (was.asBefore?.counts.get(note) ?? 0)) replaced.add(normal(label));
    lines[i] = asText(lines[i]);
  }

  let written = lines.map((line, i) => plain.get(i) ?? line);
  if (was.notes.size > 0) {
    lines = lines.map((line) => line.replace(TYPED_LABEL, "\\[$1\\]"));
    // A bare label is text on the page, where a reference was a link. In a line with code it can be the code's, and stays.
    for (const i of labelled) {
      if (!lines[i].includes("`")) lines[i] = lines[i].replace(NOTE_TEXT, (found, label: string) => (was.notes.has(normal(unescape(label))) ? `\\[${label}\\]` : found));
    }
  }
  // The drawing is the front matter's, which stays above the page as it is, so it isn't the page's to write.
  // The same words typed by a person are: on a page nothing else tells, only where the renderer put them are they its own.
  if (was.drawing.length > 0 && (own || old > now || drawings > 0)) {
    let side = sideOf(`${lines.join("\n")}\n`, "before", was.references);
    const cut = side && runOnCut(side, was);
    if (side && cut) {
      lines = [...lines.slice(0, cut.start), ...cut.lines, ...lines.slice(cut.end)];
      written = [...written.slice(0, cut.start), ...cut.lines.map(asNote), ...written.slice(cut.end)];
      side = sideOf(`${lines.join("\n")}\n`, "before", was.references);
    }
    if (side) {
      // Rules alone, an empty block's drawing, are its only at the very top: a person draws those too.
      const bare = letters(was.drawing.join("")) === "";
      const texts = side.blocks.map((b) => textOf(side as Side, b));
      const found = runsOf(texts, was.drawing);
      if ((bare ? leading(texts, was.drawing) : found.length) > was.own) {
        const start = side.blocks[found[0]][0];
        let end = side.blocks[found[0] + was.drawing.length - 1][1];
        while (end < lines.length && isBlank(lines[end])) end++;
        lines.splice(start, end - start);
        written.splice(start, end - start);
      }
    }
  }

  const same = written.length > 0 ? `${written.join("\n")}\n` : "\n";
  const text = lines.length > 0 ? `${lines.join("\n")}\n` : "\n";
  for (const [start, end] of sideOf(text, "before", was.references)?.blocks ?? []) today(written, start, end, was);
  return { prefix: was.prefix, body: was.body, same, text, written, references: was.references, replaced };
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
      if (after.startsWith(`${last} `) || after.startsWith(`${last}\n`)) rest = heading + after.slice(last.length + 1);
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

/** `lines` less the base's own definition of every footnote in `replaced`, where it is one line. */
export function withoutReplaced(body: string, lines: string[], replaced: Set<string>): string[] {
  const out = [...lines];
  if (replaced.size === 0) return out;
  for (const m of body.matchAll(NOTE_WRITTEN)) {
    if (!replaced.has(normal(m[2]))) continue;
    const at = out.indexOf(m[1].trimEnd());
    const next = out[at + 1];
    // A title can go on to the next line, and would be left behind as a paragraph.
    if (at < 0 || !(next === undefined || isBlank(next) || NOTE_LINE.test(next))) continue;
    const apart = (at === 0 || isBlank(out[at - 1])) && next !== undefined && isBlank(next);
    out.splice(at, apart ? 2 : 1);
  }
  return out;
}
