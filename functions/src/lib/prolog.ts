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
 *
 * The tail is subtler, because the browser has already read it. The HTML
 * parser moves whitespace after `</html>` (and after `</body>`) to the end of
 * `<body>`, and keeps comments there as the document's own. So the posted page
 * already holds the tail's whitespace, just before `</body>`; putting the tail
 * back as well would add one more final newline on every save. When `<body>`
 * ends with exactly that whitespace it moves back out, and the tail is the
 * base's, byte for byte; otherwise only the tail's comments are added. Either
 * way the page parses to the DOM the person edited, and a page saved again
 * with no change comes back byte for byte.
 */
const PROLOG = /^(?:[\t\n\f\r ]+|<!doctype[^>]*>|<!--[\s\S]*?-->|<\?xml[\s\S]*?\?>)*/i;
const HTML_START = /<html(?=[\s>/])/i;
/** What the editor posts before `<html>`: a doctype at most. */
const BARE_PROLOG = /^[\t\n\f\r ]*(?:<!doctype[^>]*>)?[\t\n\f\r ]*$/i;

const CLOSE = "</html>";
const BODY_CLOSE = "</body>";
const COMMENT = /<!--[\s\S]*?-->/g;

/** Where each `</html>` (any case) starts, in one pass. */
function closes(text: string): number[] {
  const at: number[] = [];
  const re = /<\/html>/gi;
  for (let m = re.exec(text); m; m = re.exec(text)) at.push(m.index);
  return at;
}

/** HTML's own whitespace, the characters its parser moves into <body>: not `\s`, which takes a no-break space too. */
function isSpace(c: number): boolean {
  return c === 0x20 || c === 0x0a || c === 0x09 || c === 0x0d || c === 0x0c;
}

/** The whitespace that ends `text`. */
function trailingSpace(text: string): string {
  let cut = text.length;
  while (cut > 0 && isSpace(text.charCodeAt(cut - 1))) cut--;
  return text.slice(cut);
}

/**
 * What follows the first `</html>` that is followed by only whitespace and
 * whole comments, or null when none is. A `</html>` inside a comment or a
 * script is not a close: the first clean one is the real one, because a later
 * one inside a trailing comment can be followed by a clean run too. A linear
 * scan with no backtracking, memoised by position, so no base can cost more
 * than its own length (times a logarithm).
 */
function afterClose(base: string): string | null {
  const candidates = closes(base);
  if (candidates.length === 0) return null;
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
      while (k < base.length && isSpace(base.charCodeAt(k))) k++;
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
  for (const candidate of candidates) {
    const from = candidate + CLOSE.length;
    if (cleanFrom(from)) return base.slice(from);
  }
  return null;
}

/**
 * Where the `</body>` that ends `core` starts: the one followed by nothing but
 * whole comments (the parser hangs a comment after `</body>` on <html>) and
 * the closing `</html>`. -1 when there is none, as in a frameset page.
 */
function bodyCloseAtEnd(core: string): number {
  if (core.length < CLOSE.length || core.slice(-CLOSE.length).toLowerCase() !== CLOSE) return -1;
  let end = core.length - CLOSE.length;
  while (core.endsWith("-->", end)) {
    const open = core.lastIndexOf("<!--", end - 3);
    if (open < 0) return -1;
    end = open;
  }
  const at = end - BODY_CLOSE.length;
  return at >= 0 && core.slice(at, end).toLowerCase() === BODY_CLOSE ? at : -1;
}

/**
 * `core`, the posted `<html>` element, with the base's tail after it. The
 * tail's whitespace, as the parser reads it (a CRLF is one LF), is what the
 * browser left at the end of <body>: when it is there it moves back out and
 * the tail goes on verbatim; when it is not, only the tail's comments do.
 * A raw page (curl, the CLI, MCP) has no whitespace moved into <body>: its own
 * whitespace after `</html>`, `own`, is the person's and is kept as posted.
 */
function withTail(core: string, tail: string, own: string): string {
  const comments = tail.match(COMMENT)?.join("") ?? "";
  const space = tail.replace(COMMENT, "").replace(/\r\n?/g, "\n");
  if (own !== "") return core + comments + own;
  const body = bodyCloseAtEnd(core);
  if (body >= 0 && core.slice(0, body).endsWith(space)) {
    return core.slice(0, body - space.length) + core.slice(body) + tail;
  }
  return core + comments;
}

/** A page's two ends: its first and last bytes as text, or, when `whole`, the whole page as both. */
export interface PageEnds {
  head: string;
  tail: string;
  whole: boolean;
}

/**
 * The edit with the base's prolog and tail around its `<html>` element. The
 * editor posts neither comments before that element nor anything after it, so
 * a page that has some was sent whole, by curl, the CLI or an agent, and that
 * end is its sender's own: it stays as posted, the base's left out. The
 * base may be the page, or only its two ends (readVersionEnds): then the
 * prolog must lie within the head and the real `</html>` within the tail, and
 * the edit is returned as it came when either does not.
 */
export function keepProlog(base: string | PageEnds, edited: string): string {
  try {
    const { head, tail, whole } = typeof base === "string" ? { head: base, tail: base, whole: true } : base;
    const prolog = PROLOG.exec(head)?.[0] ?? "";
    if (!/^<html(?=[\s>/])/i.test(head.slice(prolog.length))) return edited;
    const after = afterClose(tail) ?? (whole ? trailingSpace(tail) : null);
    if (after === null) return edited;
    const start = edited.search(HTML_START);
    if (start < 0) return edited;
    const editedCloses = closes(edited);
    const close = editedCloses.length > 0 ? editedCloses[editedCloses.length - 1]! : -1;
    const end = close < start ? edited.length : close + CLOSE.length;
    const before = edited.slice(0, start);
    const ahead = BARE_PROLOG.test(before) ? prolog : before;
    const own = trailingSpace(edited);
    if (own.length < edited.length - end) return ahead + edited.slice(start);
    return ahead + withTail(edited.slice(start, end), after, edited.slice(end));
  } catch {
    return edited;
  }
}
