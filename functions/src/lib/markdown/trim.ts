// SPDX-License-Identifier: Apache-2.0
// The ends of lines and texts trimmed in one pass over them, however long the run of spaces (SPEC §11).

/**
 * `/[ \t]+$/gm` starts again from every space of a run that doesn't end its
 * line, so eighty thousand spaces inside a code block took seconds each time
 * a page was turned into Markdown, and a save does that many times over. These
 * take each run whole, once, and give the same text.
 */

/** Where `$` with the `m` flag ends a line. */
const LINE_END = new Set(["\n", "\r", "\u2028", "\u2029", undefined]);

/** Each line less the spaces and tabs at its end. */
export function trimLineEnds(text: string): string {
  return text.replace(/[ \t]+/g, (run, at: number) => (LINE_END.has(text[at + run.length]) ? "" : run));
}

/** A text less the line feeds at its end. */
export function trimFinalNewlines(text: string): string {
  let end = text.length;
  while (end > 0 && text[end - 1] === "\n") end--;
  return text.slice(0, end);
}
