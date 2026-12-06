// SPDX-License-Identifier: Apache-2.0
// What in a design or template would make a reader's browser fetch from another site, and what a page loads at all (SPEC §25, §26, §27).

/**
 * A design and a template spread into other people's documents, so neither
 * may load anything from another site: a reader's browser would contact that
 * site to render a confidential document. The rule is the one
 * scripts/check-content.mjs holds the samples to, about what the browser
 * FETCHES, not what the text mentions: an `<a href>` a reader may follow is
 * fine; `src=`, a stylesheet link, `url()`, `@import` and a Markdown image are
 * requests made before the reader does anything.
 *
 * The same scanner says what a page that came from GitHub loose loads from
 * beside it (lib/github/shown.ts), so the two never read a page apart: each
 * pattern below is what comes before an address, and the address is read
 * from where it ends. A pattern is read in the kinds of text it means
 * something in: a stylesheet only loads through `url()` and `@import`, an
 * HTML page through all but Markdown's image, and a Markdown file, which may
 * hold HTML, through every one.
 */
type Kind = "html" | "markdown" | "css";

interface Pattern {
  /** What comes before the address, ending where the address starts, with the quote it opens with, if any, captured. */
  re: RegExp;
  how: string;
  kinds: readonly Kind[];
  /** The element an attribute must be inside: a tag it is in, before that tag's first `>`. */
  inside?: RegExp;
  /** Where an unquoted address ends: one of these characters. */
  ends: string;
}

/** Whitespace, as `\s` reads it, which ends an unquoted address of every kind. */
const SPACE = /\s/;
/** An attribute's unquoted value ends at a character it may not hold, as HTML reads one. */
const ATTRIBUTE_END = ">\"'<`";
const PATTERNS: readonly Pattern[] = [
  { re: /\b(src|srcset|poster|data)\s*=\s*(["']?)\s*/gi, how: "a src=", kinds: ["html", "markdown"], ends: ATTRIBUTE_END },
  { re: /\b(href)\s*=\s*(["']?)\s*/gi, how: "a <link href>", kinds: ["html", "markdown"], inside: /<link\b/gi, ends: ATTRIBUTE_END },
  { re: /url\((\s*)(['"]?)\s*/gi, how: "a url()", kinds: ["html", "markdown", "css"], ends: ")\"'" },
  { re: /@import\s+(url\()?\s*(['"]?)\s*/gi, how: "an @import", kinds: ["html", "markdown", "css"], ends: ";\"'" },
  // Read by `markdownImages`, which finds what this finds in linear time: its `[^\]]*` would otherwise run to the end of the text
  // from every `![` where no `]` follows.
  { re: /!\[[^\]]*\]\((\s*)(<?)/gi, how: "a Markdown image", kinds: ["markdown"], ends: ")" },
  { re: /\b(src|data)\s*=\s*(["']?)\s*/gi, how: "an embedded page", kinds: ["html", "markdown"], inside: /<(?:iframe|object|embed)\b/gi, ends: ATTRIBUTE_END },
];

/** The scanner's own phrases, in its order: what `externalFetches` says. */
const SCANNED = PATTERNS.map((p) => p.how);

/** Another site's address: one with `//` and maybe a scheme first, never a page's own file. */
const EXTERNAL = /^(?:https?:)?\/\//i;

/** The longest address read: far past any real one, and a bound on what one match reads. */
const ADDRESS_MAX = 2048;

/** One match of a pattern: where it starts, where its address starts, and its two captures. */
interface Found {
  index: number;
  at: number;
  name: string;
  quote: string;
}

/** Where each match of `re` ends, for an element's opening: the tag's name ends there, and its attributes run to its first `>`. */
function openings(text: string, re: RegExp): number[] {
  return [...text.matchAll(new RegExp(re.source, "gi"))].map((m) => m.index + m[0].length);
}

/**
 * Every match of the Markdown image pattern, as a global search for it
 * finds them, each in one step: from a `![`, the first `]` after it decides,
 * and every `![` before that `]` meets the same one, so none is read twice.
 */
function markdownImages(text: string): Found[] {
  const out: Found[] = [];
  for (let i = text.indexOf("!["); i !== -1; ) {
    const close = text.indexOf("]", i + 2);
    if (close === -1) break;
    if (text[close + 1] !== "(") {
      i = text.indexOf("![", close + 1);
      continue;
    }
    let at = close + 2;
    while (at < text.length && SPACE.test(text[at])) at++;
    const quote = text[at] === "<" ? "<" : "";
    at += quote.length;
    out.push({ index: i, at, name: "", quote });
    i = text.indexOf("![", at);
  }
  return out;
}

/**
 * The address beginning at `at`: as far as its quote, or for none as far as
 * whitespace or one of `ends`, and never past `limit`, the next match of its
 * pattern or `ADDRESS_MAX`, so no two of one pattern's addresses overlap and
 * the whole scan reads each character a bounded number of times. Another
 * site's address is told by its first eight characters, which no match of
 * any pattern can start inside, so the bound never changes which ones are.
 */
function addressAt(text: string, at: number, limit: number, quote: string, ends: string): string {
  const close = quote === "<" ? ">" : quote;
  let end = at;
  if (close !== "") {
    while (end < limit && text[end] !== close) end++;
    return text.slice(at, end).trim();
  }
  while (end < limit && !SPACE.test(text[end]) && !ends.includes(text[end])) end++;
  return text.slice(at, end);
}

/**
 * Every load the scanner's patterns find in `text`, read as `kind`, another
 * site's or a file's beside it, in the order they appear: each with its
 * address and how it loads, in the words `externalFetches` uses. A `srcset`
 * gives each of its entries, the first as the scanner finds it and the rest
 * as `a srcset entry`. It reads in time linear in the text.
 */
export function referencesIn(text: string, kind: Kind): { url: string; how: string }[] {
  const found: { at: number; order: number; sub: number; url: string; how: string }[] = [];
  let closes: number[] | null = null;
  /** The first `>` at or after `from`, or the text's end. */
  const closeAfter = (from: number): number => {
    closes ??= [...text.matchAll(/>/g)].map((m) => m.index);
    let lo = 0;
    let hi = closes.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (closes[mid] < from) lo = mid + 1;
      else hi = mid;
    }
    return lo < closes.length ? closes[lo] : text.length;
  };
  PATTERNS.forEach((p, order) => {
    if (!p.kinds.includes(kind)) return;
    const matches: Found[] =
      p.how === "a Markdown image"
        ? markdownImages(text)
        : [...text.matchAll(new RegExp(p.re.source, "gi"))].map((m) => ({ index: m.index, at: m.index + m[0].length, name: m[1] ?? "", quote: m[2] ?? "" }));
    // An attribute counts only inside its element: after the element's name, before the first `>` that follows it. The
    // nearest such opening before it decides, since any earlier one's attributes end no later.
    const tags = p.inside ? openings(text, p.inside) : null;
    let tag = 0;
    matches.forEach((m, k) => {
      if (tags) {
        while (tag + 1 < tags.length && tags[tag + 1] <= m.index) tag++;
        if (tags.length === 0 || tags[tag] > m.index || closeAfter(tags[tag]) < m.index) return;
      }
      const { at, quote } = m;
      const limit = Math.min(k + 1 < matches.length ? matches[k + 1].index : text.length, at + ADDRESS_MAX);
      // `@import url(` reads as far as `url(` does.
      const ends = p.how === "an @import" && m.name ? ")\"'" : p.ends;
      const url = addressAt(text, at, limit, quote, ends);
      if (p.how === "a src=" && m.name.toLowerCase() === "srcset") {
        const entries = url.split(",");
        entries.forEach((e, sub) => {
          const each = e.trim().split(/\s+/)[0];
          if (each !== "") found.push({ at, order, sub, url: each, how: sub === 0 ? p.how : "a srcset entry" });
        });
        return;
      }
      if (url !== "") found.push({ at, order, sub: 0, url, how: p.how });
    });
  });
  found.sort((a, b) => a.at - b.at || a.order - b.order || a.sub - b.sub);
  return found.map(({ url, how }) => ({ url, how }));
}

/**
 * Each kind of third-party fetch the text makes, once, in a phrase that fits "it loads …": the scanner's own finds whose address
 * is another site's. Any file is read as Markdown, which every pattern applies to.
 */
export function externalFetches(text: string): string[] {
  const found = new Set(referencesIn(text, "markdown").filter((r) => EXTERNAL.test(r.url)).map((r) => r.how));
  return SCANNED.filter((how) => found.has(how));
}

/** A token's value may not name another site, or any URL at all: tokens are values, not addresses. */
export function looksLikeAddress(value: string): boolean {
  return /url\(|@import|(?:^|[\s"'(])(?:https?:|data:|javascript:)|\/\//i.test(value);
}
