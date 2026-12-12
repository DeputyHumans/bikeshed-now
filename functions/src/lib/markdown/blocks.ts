// SPDX-License-Identifier: Apache-2.0
// A Markdown text as lines and top-level blocks, each with the form a save compares it by (SPEC §11).

import { parseMarkdown, renderMarkdownBody, type MarkdownReading, type MarkdownToken } from "./render";
import { htmlToMarkdown } from "./serialize";

/** markdown-it's own line break, so a line here is a line its token maps count. */
const LINE_BREAK = /\r\n?|\n/;

/** Link reference definitions as markdown-it collects them, by normalized label. */
export type References = Record<string, { href?: string; title?: string }>;

/** One side of the comparison: its lines, and the top-level blocks among them. */
export interface Side {
  lines: string[];
  /** Each block's lines as `[start, end)`. Trailing blank lines belong to the gap after it. */
  blocks: Array<[number, number]>;
  /** The side's link reference definitions, as markdown-it collected them. */
  references: References | undefined;
}

export const isBlank = (line: string): boolean => /^[ \t]*$/.test(line);

export function linesOf(text: string): string[] {
  if (text === "") return [];
  const lines = text.split(LINE_BREAK);
  // A final line break ends the last line; it does not start another.
  if (lines[lines.length - 1] === "") lines.pop();
  return lines;
}

/** An `env` that resolves `references` and whose own definitions are never written back to them. */
export const envOf = (references: References | undefined): { references?: References } =>
  references ? { references: Object.create(references) as References } : {};

/**
 * The top-level blocks: tokens at depth 0 that open or are a block and carry a
 * map. Depth is counted from `nesting` rather than read from `level`, because
 * an alert's title tokens are made inside a blockquote with level 0. The
 * section wrappers carry no map and are skipped. `null` if the maps ever
 * overlap, which the splice does not try to make sense of.
 */
export function blocksOf(tokens: MarkdownToken[], lines: string[]): Array<[number, number]> | null {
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
  return blocks;
}

/** A text's side. `known` are definitions it may refer to besides its own. */
export function sideOf(text: string, reading: MarkdownReading, known?: References): Side | null {
  const env = envOf(known);
  const tokens = parseMarkdown(text, env, reading);
  const lines = linesOf(text);
  const blocks = blocksOf(tokens, lines);
  return blocks && { lines, blocks, references: env.references };
}

/** One block's canonical form: what the whole-file save writes for it, its references resolved. */
export function keyOf(text: string, references: References | undefined, reading: MarkdownReading, anchors?: Set<string>): string {
  return htmlToMarkdown(renderMarkdownBody(text, envOf(references), reading), { ...(reading === "before" ? { alerts: "text" as const } : {}), anchors });
}

/**
 * Each block's canonical form, rendered alone with its side's references so a reference link still resolves. With
 * `anchors`, a named anchor is written in the first block that has it only, as a save of the whole page writes it.
 */
export function keysOf(side: Side, reading: MarkdownReading, anchors?: Set<string>): string[] {
  const memo = new Map<string, string>();
  return side.blocks.map(([start, end]) => {
    const text = `${side.lines.slice(start, end).join("\n")}\n`;
    let key = memo.get(text);
    if (key === undefined) {
      key = keyOf(text, side.references, reading, anchors);
      if (!anchors || !/<a\s/i.test(text)) memo.set(text, key);
    }
    return key;
  });
}
