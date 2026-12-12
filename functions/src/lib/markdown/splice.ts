// SPDX-License-Identifier: Apache-2.0
// A save of a Markdown document spliced into its source, so every block the editor left alone keeps its bytes (SPEC §11).

import { splitFrontMatter } from "./frontmatter";
import { drawnBefore, parseMarkdown, renderMarkdown, renderMarkdownBody, type MarkdownReading } from "./render";
import { htmlToMarkdown } from "./serialize";
import { SizedCache } from "../sizedcache";

/**
 * Why a splice
 * ------------
 * The editor edits the rendered page, so a save arrives as HTML, and turning
 * all of it back into Markdown (`htmlToMarkdown`) writes the whole file in the
 * serializer's style: a hard-wrapped paragraph joined onto one line, `*`
 * bullets as `-`, a setext heading as `#`, a reference link inline. For a file
 * somebody wrote by hand, one edited word then shows as a change to every line.
 *
 * So the save is laid over the source block by block. Each top-level block is
 * compared by its canonical form, `htmlToMarkdown(render(block))`, which is what
 * the whole-file save writes for it. A block whose form the edit did not change
 * keeps its exact source lines; only the others are written by the serializer.
 *
 * What makes it safe
 * ------------------
 * A block's lines can mean something else in a new neighbourhood: an indented
 * code block after a list item is a paragraph of that item, and a reference
 * link loses its target when the definition goes with a deleted block. So the
 * spliced file is read back, and accepted only if it means exactly what the
 * whole-file save means; otherwise the save IS the whole-file save. A splice
 * may keep fewer of the author's bytes than it could, but never means anything
 * different.
 *
 * A page drawn before front matter was hidden
 * -------------------------------------------
 * A version is never rendered again, so the page in the editor may be one an
 * earlier renderer drew, with its front matter as text, an alert as a plain
 * quote and a footnote's text gone into a link (`drawnBefore`). Read as today's
 * pages are, none of that matches the source: the front matter would be
 * written twice, and the alert and the footnote lost. So such a page is laid
 * over its source as that renderer read it, the front matter being blocks like
 * any other, and the result stands only if the front matter came through
 * untouched, as the same bytes at the top. If the person edited that text, or
 * anything else doesn't match, the save is what it is for a page of today.
 */

/**
 * Above this many characters of body, or of the edit as Markdown, the save is
 * the whole-file save. A splice costs several times that save: near this limit
 * over a second the first time a version is saved, and 70–220 MB more memory
 * than the whole-file save, which is why `saveDraft` runs with 1 GiB
 * (`SAVES_DRAFTS` in endpoints/runtime.ts).
 */
export const SPLICE_MAX_CHARS = 1_000_000;

/**
 * What a splice works out about its base, kept so the next save of the same
 * version does not work it out again: autosave sends the whole page every
 * second, and the base never changes. Bounded as the base texts are (8 million
 * characters, the least recently used first to go). An entry is its body, its
 * meaning and its blocks' keys, about three times the body, and is kept up to
 * 1.5 million characters, a base of about half a million; a larger base is
 * worked out on each save.
 */
const ANALYSIS_CACHE_CHARS = 8_000_000;
const ANALYSIS_MAX_CHARS = 1_500_000;

/** A base's meaning, and its blocks with their keys once a save has needed them (null when the blocks overlap). */
interface BaseAnalysis {
  body: string;
  meaning: string;
  blocks?: { side: Side; keys: string[] } | null;
}

const analyses = new SizedCache<BaseAnalysis>(ANALYSIS_CACHE_CHARS, ANALYSIS_MAX_CHARS);

const analysisSize = (a: BaseAnalysis): number =>
  a.body.length + a.meaning.length + (a.blocks ? a.blocks.keys.reduce((n, key) => n + key.length, 0) : 0);

/** For tests: forget every base analysis kept so far. */
export function clearSpliceAnalyses(): void {
  analyses.clear();
}

/** Above this many pairs of blocks between the identical head and tail, aligning them costs more than a save should. */
const MAX_BLOCK_PAIRS = 25_000_000;

/** markdown-it's own line break, so a line here is a line its token maps count. */
const LINE_BREAK = /\r\n?|\n/;

/**
 * Why a save is the whole-file save: a side over SPLICE_MAX_CHARS, a splice
 * the check refused (or blocks the splice does not try to align), or too many
 * differing blocks to align.
 */
export type SpliceFallback = "fallback-oversize" | "fallback-refused" | "fallback-block-pairs";

export type SpliceResult =
  | { markdown: string; spliced: true }
  /** The whole-file save, and why. */
  | { markdown: string; spliced: false; reason: SpliceFallback };

/** One side of the comparison: its lines, and the top-level blocks among them. */
interface Side {
  lines: string[];
  /** Each block's lines as `[start, end)`. Trailing blank lines belong to the gap after it. */
  blocks: Array<[number, number]>;
  /** The side's link reference definitions, as markdown-it collected them. */
  references: Record<string, unknown> | undefined;
}

const isBlank = (line: string): boolean => /^[ \t]*$/.test(line);

function linesOf(text: string): string[] {
  if (text === "") return [];
  const lines = text.split(LINE_BREAK);
  // A final line break ends the last line; it does not start another.
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/**
 * The top-level blocks: tokens at depth 0 that open or are a block and carry a
 * map. Depth is counted from `nesting` rather than read from `level`, because
 * an alert's title tokens are made inside a blockquote with level 0. The
 * section wrappers carry no map and are skipped. `null` if the maps ever
 * overlap, which the splice does not try to make sense of.
 */
function sideOf(text: string, reading: MarkdownReading): Side | null {
  const env: { references?: Record<string, unknown> } = {};
  const tokens = parseMarkdown(text, env, reading);
  const lines = linesOf(text);
  const blocks: Array<[number, number]> = [];
  let depth = 0;
  for (const token of tokens) {
    if (depth === 0 && token.nesting >= 0 && token.map) {
      const start = token.map[0];
      let end = Math.min(token.map[1], lines.length);
      while (end > start && isBlank(lines[end - 1])) end--;
      const previous = blocks[blocks.length - 1];
      if (previous && start < previous[1]) return null;
      if (end > start) blocks.push([start, end]);
    }
    depth += token.nesting;
  }
  return { lines, blocks, references: env.references };
}

/** Each block's canonical form, rendered alone with its side's references so a reference link still resolves. */
function keysOf(side: Side, reading: MarkdownReading): string[] {
  const memo = new Map<string, string>();
  return side.blocks.map(([start, end]) => {
    const text = `${side.lines.slice(start, end).join("\n")}\n`;
    let key = memo.get(text);
    if (key === undefined) {
      // Over a prototype, so a definition the render meets is never written back to the side's own.
      const env = side.references ? { references: Object.create(side.references) as object } : {};
      key = htmlToMarkdown(renderMarkdownBody(text, env, reading));
      memo.set(text, key);
    }
    return key;
  });
}

/**
 * The index pairs `[base, edited]` of a longest common subsequence of the keys,
 * in order. The identical head and tail are matched first, so an ordinary edit
 * leaves little between them to align, and only that middle is held to
 * MAX_BLOCK_PAIRS: `null` when it has more pairs than that.
 */
function commonSubsequence(baseKeys: string[], editedKeys: string[]): Array<[number, number]> | null {
  const ids = new Map<string, number>();
  const idOf = (key: string): number => {
    let id = ids.get(key);
    if (id === undefined) {
      id = ids.size;
      ids.set(key, id);
    }
    return id;
  };
  const a = baseKeys.map(idOf);
  const b = editedKeys.map(idOf);

  let head = 0;
  while (head < a.length && head < b.length && a[head] === b[head]) head++;
  let endA = a.length;
  let endB = b.length;
  while (endA > head && endB > head && a[endA - 1] === b[endB - 1]) {
    endA--;
    endB--;
  }

  const n = endA - head;
  const m = endB - head;
  if (n * m > MAX_BLOCK_PAIRS) return null;

  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < head; i++) pairs.push([i, i]);
  if (n > 0 && m > 0) {
    // length[i * w + j] is the LCS length of a[head + i ..] and b[head + j ..].
    // At most MAX_BLOCK_PAIRS pairs means the shorter side of the middle has at
    // most 5,000 blocks, so 16 bits hold every length.
    const w = m + 1;
    const length = new Uint16Array((n + 1) * w);
    for (let i = n - 1; i >= 0; i--) {
      const row = i * w;
      const below = row + w;
      for (let j = m - 1; j >= 0; j--) {
        length[row + j] =
          a[head + i] === b[head + j]
            ? length[below + j + 1] + 1
            : Math.max(length[below + j], length[row + j + 1]);
      }
    }
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[head + i] === b[head + j]) {
        pairs.push([head + i, head + j]);
        i++;
        j++;
      } else if (length[(i + 1) * w + j] >= length[i * w + j + 1]) {
        i++;
      } else {
        j++;
      }
    }
  }
  for (let k = 0; endA + k < a.length; k++) pairs.push([endA + k, endB + k]);
  return pairs;
}

/**
 * The spliced body's lines. Every edited block in order: a matched one as the
 * base's exact lines, any other as the whole-file save's. Between two base
 * blocks that were neighbours and both stay, the base's gap, verbatim (blank
 * lines and reference definitions); anywhere else, one blank line, and the
 * definitions of every base gap passed over since the last base block, in
 * their order, each run on lines of its own. A definition belongs to no block,
 * so it stays where it stood among the blocks that do. The base's leading gap
 * always stays. Its trailing gap stays, at the end, if its last block does, or
 * if it holds a definition: definitions written at the foot of a file serve
 * the blocks above, not the one they follow.
 */
function assemble(base: Side, edited: Side, pairs: Array<[number, number]>): string[] {
  const blocks = base.blocks;
  const baseOf = new Int32Array(edited.blocks.length).fill(-1);
  for (const [i, j] of pairs) baseOf[j] = i;
  const out: string[] = [];
  const emit = (lines: string[], start: number, end: number): void => {
    for (let k = start; k < end; k++) out.push(lines[k]);
  };
  /** The first gap between base blocks not yet written or carried: the gap after block `nextGap`. */
  let nextGap = 0;
  /** Carry the definitions of the gaps after blocks nextGap … upTo − 1. A gap's only non-blank lines are definitions. */
  const carry = (upTo: number): void => {
    for (let g = nextGap; g < upTo; g++) {
      let first = blocks[g][1];
      let last = blocks[g + 1][0];
      while (first < last && isBlank(base.lines[first])) first++;
      while (last > first && isBlank(base.lines[last - 1])) last--;
      if (first === last) continue;
      if (out.length > 0 && !isBlank(out[out.length - 1])) out.push("");
      emit(base.lines, first, last);
    }
    nextGap = Math.max(nextGap, upTo);
  };

  emit(base.lines, 0, blocks.length > 0 ? blocks[0][0] : base.lines.length);
  /** The base index of the block emitted last; -1 for an edited one, null before the first. */
  let previous: number | null = null;
  for (let j = 0; j < edited.blocks.length; j++) {
    const i = baseOf[j];
    if (previous === null) {
      if (i > 0) carry(i);
      // The leading gap stood before the base's first block. Anything else
      // starts after a blank line, so a definition cannot take it for a title.
      if (i !== 0 && out.length > 0 && !isBlank(out[out.length - 1])) out.push("");
    } else if (previous >= 0 && i === previous + 1) {
      emit(base.lines, blocks[previous][1], blocks[i][0]);
      nextGap = i;
    } else {
      if (i >= 0) carry(i);
      out.push("");
    }
    if (i >= 0) emit(base.lines, blocks[i][0], blocks[i][1]);
    else emit(edited.lines, edited.blocks[j][0], edited.blocks[j][1]);
    previous = i;
  }

  const last = blocks.length - 1;
  if (last >= 0) {
    carry(last);
    const tail = blocks[last][1];
    const lastKept = pairs.length > 0 && pairs[pairs.length - 1][0] === last;
    const holdsDefinition = base.lines.slice(tail).some((line) => !isBlank(line));
    if (lastKept || holdsDefinition) {
      // Not straight after the block it followed: a definition must not continue a paragraph.
      if (
        previous !== last &&
        out.length > 0 &&
        !isBlank(out[out.length - 1]) &&
        tail < base.lines.length &&
        !isBlank(base.lines[tail])
      ) out.push("");
      emit(base.lines, tail, base.lines.length);
    }
  }
  return out;
}

/** The base's line ending: its body's, or, for a body with no line break, its front matter's. */
function lineEnding(prefix: string, body: string): string {
  if (body.includes("\r\n")) return "\r\n";
  if (/[\r\n]/.test(body)) return "\n";
  return prefix.includes("\r\n") ? "\r\n" : "\n";
}

/** The front matter, then the body, below the closing fence even when that fence ended the file. */
function withFrontMatter(prefix: string, body: string, eol: string): string {
  return prefix !== "" && body !== "" && !/[\r\n]$/.test(prefix) ? prefix + eol + body : prefix + body;
}

/**
 * Today's whole-file save of `whole` (the serializer's Markdown), under the
 * base's front matter and in its line ending: the serializer writes LF, and a
 * CRLF file must not come back mixed. markdown-it reads every line break
 * alike, so this changes no meaning.
 */
function wholeFile(prefix: string, body: string, whole: string): string {
  const eol = lineEnding(prefix, body);
  return withFrontMatter(prefix, eol === "\n" ? whole : whole.replace(/\r?\n/g, eol), eol);
}

/** What a splice that cannot be trusted falls back to, and what a throwing one is replaced by. */
export function wholeFileSave(base: string, editedHtml: string): string {
  const { prefix, body } = splitFrontMatter(base);
  return wholeFile(prefix, body, htmlToMarkdown(editedHtml));
}

/**
 * The Markdown a save of `editedHtml` writes over `base`: the base's own lines
 * for every block the edit left alone, and the serializer's for the rest. The
 * front matter is always the base's. `cacheKey` names the base (its document,
 * version and file) so its analysis is kept between saves; it is used only
 * for the same body. `rendererVersion` is the base version's, for a page an
 * earlier renderer drew.
 */
export function spliceMarkdown(base: string, editedHtml: string, opts: { cacheKey?: string; rendererVersion?: unknown } = {}): SpliceResult {
  const whole = htmlToMarkdown(editedHtml);
  const { prefix, body } = splitFrontMatter(base);
  if (drawnBefore(opts.rendererVersion, editedHtml)) {
    const laid = lay("before", "", base, whole, opts.cacheKey === undefined ? undefined : `${opts.cacheKey}#before`);
    if (laid.spliced && laid.markdown.startsWith(prefix)) return laid;
  }
  return lay("now", prefix, body, whole, opts.cacheKey);
}

/** The splice itself, of `whole` over `body`, both read by one renderer, under `prefix`, which neither shows. */
function lay(reading: MarkdownReading, prefix: string, body: string, whole: string, cacheKey: string | undefined): SpliceResult {
  const eol = lineEnding(prefix, body);
  const file = (text: string): string => withFrontMatter(prefix, text, eol);
  const fallback = (reason: SpliceFallback): SpliceResult => ({ markdown: wholeFile(prefix, body, whole), spliced: false, reason });
  // Either side over the limit: a splice costs several times the whole-file
  // save, and the edit, not only the base, can be large.
  if (body.length > SPLICE_MAX_CHARS || whole.length > SPLICE_MAX_CHARS) return fallback("fallback-oversize");

  // What a file means, read back as the product reads it. The title only fills
  // <title>, which the serializer drops; naming one spares a second parse.
  const canon = (text: string): string => htmlToMarkdown(reading === "now" ? renderMarkdown(file(text), { title: "-" }).html : renderMarkdownBody(text, {}, reading));
  const target = canon(whole);
  const cached = cacheKey === undefined ? undefined : analyses.get(cacheKey);
  const analysis: BaseAnalysis = cached !== undefined && cached.body === body ? cached : { body, meaning: canon(body) };
  const keep = (): void => {
    if (cacheKey !== undefined) analyses.set(cacheKey, analysis, analysisSize(analysis));
  };
  if (analysis !== cached) keep();
  if (analysis.meaning === target) return { markdown: prefix + body, spliced: true };

  if (analysis.blocks === undefined) {
    const side = sideOf(body, reading);
    analysis.blocks = side ? { side, keys: keysOf(side, reading) } : null;
    keep();
  }
  const editedSide = sideOf(whole, reading);
  if (!analysis.blocks || !editedSide) return fallback("fallback-refused");

  const pairs = commonSubsequence(analysis.blocks.keys, keysOf(editedSide, reading));
  if (!pairs) return fallback("fallback-block-pairs");
  const out = assemble(analysis.blocks.side, editedSide, pairs);
  const finalNewline = body === "" || /[\r\n]$/.test(body);
  const spliced = out.join(eol) + (finalNewline && out.length > 0 ? eol : "");
  if (canon(spliced) !== target) return fallback("fallback-refused");
  return { markdown: file(spliced), spliced: true };
}
