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

const CLOSE = "</html>";

/** Where each `</html>` (any case) starts, in one pass. */
function closes(text: string): number[] {
  const at: number[] = [];
  const re = /<\/html>/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) at.push(m.index);
  return at;
}

/** Whether `c` is a whitespace character, as `\s` says. */
const isSpace = (c: string): boolean => /\s/.test(c);

/**
 * The base's tail: what follows the last `</html>` that is followed by only
 * whitespace and whole comments. A `</html>` inside a comment or a script is
 * not a close. A linear scan with no backtracking, memoised by position, so no
 * base can cost more than its own length (times a logarithm).
 */
function tailOf(base: string): string {
  let cut = base.length;
  while (cut > 0 && isSpace(base[cut - 1]!)) cut--;
  const trailing = base.slice(cut);
  const candidates = closes(base);
  if (candidates.length === 0) return trailing;
  const ends: number[] = []; // every "-->", ascending
  for (let at = base.indexOf("-->"); at >= 0; at = base.indexOf("-->", at + 3)) ends.push(at);
  const nextEnd = (from: number): number => {
    let lo = 0;
    let hi = ends.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (ends[mid]! < from) lo = mid + 1;
      else hi = mid;
    }
    return lo < ends.length ? ends[lo]! : -1;
  };
  const clean = new Map<number, boolean>();
  const cleanFrom = (start: number): boolean => {
    const seen: number[] = [];
    let at = start;
    let result: boolean;
    for (;;) {
      const known = clean.get(at);
      if (known !== undefined) {
        result = known;
        break;
      }
      seen.push(at);
      let k = at;
      while (k < base.length && isSpace(base[k]!)) k++;
      if (k >= base.length) {
        result = true;
        break;
      }
      if (!base.startsWith("<!--", k)) {
        result = false;
        break;
      }
      const end = nextEnd(k + 4);
      if (end < 0) {
        result = false;
        break;
      }
      at = end + 3;
    }
    for (const p of seen) clean.set(p, result);
    return result;
  };
  for (let n = candidates.length - 1; n >= 0; n--) {
    const from = candidates[n]! + CLOSE.length;
    if (cleanFrom(from)) return base.slice(from);
  }
  return trailing;
}

export function keepProlog(base: string, edited: string): string {
  try {
    const prolog = PROLOG.exec(base)?.[0] ?? "";
    if (!/^<html(?=[\s>/])/i.test(base.slice(prolog.length))) return edited;
    const start = edited.search(HTML_START);
    if (start < 0) return edited;
    const editedCloses = closes(edited);
    const close = editedCloses.length > 0 ? editedCloses[editedCloses.length - 1]! : -1;
    const end = close < start ? edited.length : close + CLOSE.length;
    return prolog + edited.slice(start, end) + tailOf(base);
  } catch {
    return edited;
  }
}
