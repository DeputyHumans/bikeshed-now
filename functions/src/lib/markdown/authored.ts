// SPDX-License-Identifier: Apache-2.0
// Where an author's raw HTML stands in a Markdown source, so a save leaves what it didn't touch of it alone (SPEC §11).

import { keyOf, type Side } from "./blocks";
import type { MarkdownReading } from "./render";

/**
 * A save compares blocks by what the whole-file save writes for each, and an
 * author's HTML breaks that in two ways:
 *
 * - **An element whose tags stand in blocks of their own**, a `<details>` with
 *   Markdown inside it, is several blocks of the source and one of the save's,
 *   written out as HTML. None of them matched, so an edit anywhere else
 *   rewrote the whole element.
 * - **HTML the save writes nothing for**, `<br>`, `<a name="x"></a>`, a drawing
 *   or a closing tag, matched nothing either, so an edit anywhere else removed
 *   it.
 *
 * So an element is one block wherever the save holds it as one, unchanged, and
 * what the save writes nothing for belongs to the gap it stands in, as a
 * reference definition does. Neither is trusted: the splice still reads the
 * file back, and these only offer it one that keeps more.
 */

/** Elements that hold nothing and have no closing tag. */
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);

/** A block that begins with a tag, as every block of raw HTML does. */
const BEGINS_WITH_TAG = /^ {0,3}<\/?[a-z]/i;
/** A tag. It stops at the next `<`, so reading a text of nothing but `<a` takes no longer than its length. */
const TAG = /<(\/?)([a-z][a-z0-9:-]*)([^<>]*)>/gi;

/** An element whose tags stand in two blocks: the block that opens it, and the one that closes it. */
interface Span {
  first: number;
  last: number;
}

const textOf = (side: Side, first: number, last: number): string => side.lines.slice(side.blocks[first][0], side.blocks[last][1]).join("\n");

/** The outermost elements opened in one block and closed in a later one, in order. One never closed is none. */
function spansOf(side: Side): Span[] {
  const open: Array<{ tag: string; block: number }> = [];
  const waiting = new Map<string, number>();
  const spans: Span[] = [];
  side.blocks.forEach(([start, end], block) => {
    // Inside an element, a later block may hold the closing tag after words of its own: a code block's last lines, as a save writes them.
    if (open.length === 0 && !BEGINS_WITH_TAG.test(side.lines[start])) return;
    if (open.length > 0 && !BEGINS_WITH_TAG.test(side.lines[start]) && /^ {0,3}(?:`{3}|~{3}| {4})/.test(side.lines[start])) return;
    for (const [, closing, name, rest] of side.lines.slice(start, end).join("\n").replace(/`[^`\n]*`/g, "").matchAll(TAG)) {
      const tag = name.toLowerCase();
      if (VOID.has(tag) || rest.endsWith("/")) continue;
      if (!closing) {
        open.push({ tag, block });
        waiting.set(tag, (waiting.get(tag) ?? 0) + 1);
        continue;
      }
      if (!waiting.get(tag)) continue;
      for (;;) {
        const was = open.pop()!;
        waiting.set(was.tag, waiting.get(was.tag)! - 1);
        if (was.tag !== tag) continue;
        if (was.block < block) {
          while (spans.length > 0 && spans[spans.length - 1].first >= was.block) spans.pop();
          spans.push({ first: was.block, last: block });
        }
        break;
      }
    }
  });
  return spans.sort((a, b) => a.first - b.first);
}

/** A side, and its blocks' keys. */
interface Keyed {
  side: Side;
  keys: string[];
}

/** A side with each of `spans` one block, its key as given. */
function merged({ side, keys }: Keyed, spans: Array<Span & { key: string }>): Keyed {
  const blocks: Side["blocks"] = [];
  const out: string[] = [];
  let next = 0;
  for (let i = 0; i < side.blocks.length; i++) {
    const span = spans[next]?.first === i ? spans[next++] : null;
    blocks.push([side.blocks[i][0], side.blocks[span ? span.last : i][1]]);
    out.push(span ? span.key : keys[i]);
    if (span) i = span.last;
  }
  return { side: { ...side, blocks }, keys: out };
}

/**
 * The characters compared in looking for neighbours a save wrote onto one line, for one save. A page of HTML alone
 * would otherwise be compared from each of its blocks to its end. Past it, each element is looked for by itself.
 */
const RUN_MAX_CHARS = 20_000_000;

/** A key as it is looked up: the save puts a space, or none, between two elements on one line. */
const tight = (key: string): string => key.trim().replace(/>\s+</g, "><");
/** A block that is one opening tag, with its closing tag straight after it; any other as it is. */
const closedAtOnce = (text: string): string => text.trim().replace(/^<([a-z][a-z0-9:-]*)(?:\s[^<>]*)?>$/i, "$&</$1>");
const isSilent = (key: string): boolean => key.trim() === "";

/**
 * Both sides with the base's raw HTML read as the save holds it, or `null`
 * when the base has none that a save would disturb.
 */
export function withAuthoredHtml(base: Keyed, edited: Keyed, reading: MarkdownReading): { base: Keyed; edited: Keyed } | null {
  const html = base.side.blocks.map(([start]) => BEGINS_WITH_TAG.test(base.side.lines[start]));
  if (!html.includes(true) && !base.keys.some(isSilent)) return null;

  // What the save holds, by how it is looked up: its blocks' keys, and the words it wrote for each. An element
  // whose tag Markdown doesn't know, `<notes><ul>…`, is written on a line that reads back as a paragraph and not as
  // HTML. One written with an empty line in it, in a code block, reads as several blocks, so those are looked up too.
  const held = new Map(edited.keys.filter((key) => !isSilent(key)).map((key) => [tight(key), key]));
  edited.side.blocks.forEach(([start], i) => {
    if (BEGINS_WITH_TAG.test(edited.side.lines[start]) && !isSilent(edited.keys[i])) held.set(tight(textOf(edited.side, i, i)), edited.keys[i]);
  });
  const editedSpans = spansOf(edited.side).map((s) => ({ ...s, key: textOf(edited.side, s.first, s.last) }));
  for (const { key } of editedSpans) if (!held.has(tight(key))) held.set(tight(key), key);
  /** The same texts in order, so those that begin with an element stand together. */
  const texts = [...held.keys()].filter((text) => text.startsWith("<")).sort();
  const beginningWith = function* (start: string): Generator<string> {
    let [low, high] = [0, texts.length];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (texts[middle] < start) low = middle + 1;
      else high = middle;
    }
    for (; low < texts.length && texts[low].startsWith(start); low++) yield texts[low];
  };

  const spans = new Map(spansOf(base.side).map((s) => [s.first, { ...s, key: keyOf(`${textOf(base.side, s.first, s.last)}\n`, base.side.references, reading) }]));
  /** The raw HTML that begins at a block: the element over several, or the block alone. */
  const unitAt = (i: number): Span & { key: string } => spans.get(i) ?? { first: i, last: i, key: base.keys[i] };

  const counted = (keys: string[]): Map<string, number> => keys.reduce((n, key) => n.set(key, (n.get(key) ?? 0) + 1), new Map<string, number>());
  const times = { base: counted(base.keys), edited: counted(edited.keys) };
  const whole: Array<Span & { key: string }> = [];
  /** Blocks that belong to the gap they stand in. */
  const silent = new Set<number>();
  let left = RUN_MAX_CHARS;
  for (let i = 0; i < base.keys.length; i++) {
    if (!html[i]) {
      if (isSilent(base.keys[i])) silent.add(i);
      continue;
    }
    // The longest run of neighbours from here that the save holds as one, read along each text it could be.
    let run: (Span & { key: string }) | null = null;
    const starts = tight(unitAt(i).key);
    const alone = held.get(starts);
    if (alone !== undefined && unitAt(i).last > i) run = { first: i, last: unitAt(i).last, key: alone };
    for (const text of starts === "" ? [] : beginningWith(starts)) {
      if (left <= 0) break;
      let at = 0;
      for (let j = i; j < base.keys.length && html[j] && at < text.length && left > 0; ) {
        const unit = unitAt(j);
        // A heading ends what stands before it, so an element opened above one is written empty there, beside the one before it.
        const cut = j > i ? closedAtOnce(textOf(base.side, j, j)) : "";
        if (cut !== "" && at + cut.length === text.length && text.endsWith(cut)) {
          if (!run || j > run.last) run = { first: i, last: j, key: held.get(text)! };
          break;
        }
        const part = tight(unit.key);
        left -= part.length + 1;
        if (!text.startsWith(part, at)) break;
        at += part.length;
        if (at === text.length && part !== "" && unit.last > i && (!run || unit.last > run.last)) run = { first: i, last: unit.last, key: held.get(text)! };
        j = unit.last + 1;
      }
    }
    if (run) {
      whole.push(run);
      i = run.last;
      continue;
    }
    const { last } = unitAt(i);
    if (last === i) {
      if (isSilent(base.keys[i])) silent.add(i);
      continue;
    }
    // The save holds the element in its parts, its tags dropped or written alone: they stay around them.
    // Where it holds none of them the element was edited, or is gone, and its tags go with it.
    // The same words elsewhere on the page are no part of it: the save has to hold them as often as the base does.
    const opens = held.has(tight(base.keys[i]));
    const parts = opens || base.keys.slice(i + 1, last).some((k) => !isSilent(k) && (times.edited.get(k) ?? 0) >= times.base.get(k)!);
    if (parts) {
      if (!opens) silent.add(i);
      for (let k = i + 1; k <= last; k++) if (isSilent(base.keys[k])) silent.add(k);
    }
    i = last;
  }
  if (whole.length === 0 && silent.size === 0) return null;

  const b = merged(base, whole);
  const gaps = new Set([...silent].map((i) => base.side.blocks[i][0]));
  const stays = b.side.blocks.map(([start]) => !gaps.has(start));
  const keys = new Set(whole.map((s) => s.key));
  return {
    base: { side: { ...b.side, blocks: b.side.blocks.filter((_, i) => stays[i]) }, keys: b.keys.filter((_, i) => stays[i]) },
    edited: merged(edited, editedSpans.filter((s) => keys.has(s.key))),
  };
}
