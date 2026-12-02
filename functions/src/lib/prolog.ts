// SPDX-License-Identifier: Apache-2.0
// The prolog and tail an HTML page's author wrote around its <html> element, kept across a save (SPEC §11).

/**
 * The editor serializes the page as a doctype, then `<html>` through `</html>`:
 * a comment before the element, a lower-case doctype and the final newline are
 * not in what it posts. This puts the base's own back, so an edit to a word
 * does not rewrite the first and last lines of the file.
 *
 * The prolog is a run, from the start, of whitespace, doctypes, comments and
 * XML declarations, and counts only when `<html` follows it. When in doubt the
 * edit is returned as it came.
 */
const PROLOG = /^(?:\s+|<!doctype[^>]*>|<!--[\s\S]*?-->|<\?xml[\s\S]*?\?>)*/i;
const HTML_START = /<html(?=[\s>/])/i;

export function keepProlog(base: string, edited: string): string {
  try {
    const prolog = PROLOG.exec(base)?.[0] ?? "";
    if (!/^<html(?=[\s>/])/i.test(base.slice(prolog.length))) return edited;
    const start = edited.search(HTML_START);
    if (start < 0) return edited;
    const close = edited.toLowerCase().lastIndexOf("</html>");
    const end = close < start ? edited.length : close + "</html>".length;
    const baseClose = base.toLowerCase().lastIndexOf("</html>");
    const tail = baseClose >= 0 ? base.slice(baseClose + "</html>".length) : (/\s*$/.exec(base)?.[0] ?? "");
    return prolog + edited.slice(start, end) + tail;
  } catch {
    return edited;
  }
}
