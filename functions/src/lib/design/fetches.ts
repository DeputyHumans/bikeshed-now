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
  /** Where an unquoted address ends. */
  ends: RegExp;
}

const ATTRIBUTE_END = /[\s>]/;
const PATTERNS: readonly Pattern[] = [
  { re: /\b(src|srcset|poster|data)\s*=\s*(["']?)\s*/gi, how: "a src=", kinds: ["html", "markdown"], ends: ATTRIBUTE_END },
  { re: /\b(href)\s*=\s*(["']?)\s*/gi, how: "a <link href>", kinds: ["html", "markdown"], inside: /<link\b/gi, ends: ATTRIBUTE_END },
  { re: /url\((\s*)(['"]?)\s*/gi, how: "a url()", kinds: ["html", "markdown", "css"], ends: /[\s)]/ },
  { re: /@import\s+(url\()?\s*(['"]?)\s*/gi, how: "an @import", kinds: ["html", "markdown", "css"], ends: /[\s;]/ },
  { re: /!\[[^\]]*\]\((\s*)(<?)/gi, how: "a Markdown image", kinds: ["markdown"], ends: /[\s)]/ },
  { re: /\b(src|data)\s*=\s*(["']?)\s*/gi, how: "an embedded page", kinds: ["html", "markdown"], inside: /<(?:iframe|object|embed)\b/gi, ends: ATTRIBUTE_END },
];

/** The scanner's own phrases, in its order: what `externalFetches` says. */
const SCANNED = PATTERNS.map((p) => p.how);

/** Another site's address: one with `//` and maybe a scheme first, never a page's own file. */
const EXTERNAL = /^(?:https?:)?\/\//i;

/** Where each match of `re` ends, for an element's opening: the tag's name ends there, and its attributes run to its first `>`. */
function openings(text: string, re: RegExp): number[] {
  return [...text.matchAll(new RegExp(re.source, "gi"))].map((m) => m.index + m[0].length);
}

/** The address beginning at `at`, as far as its quote, or for none as far as `ends` says. */
function addressAt(text: string, at: number, quote: string, ends: RegExp): string {
  const close = quote === "<" ? ">" : quote;
  if (close !== "") {
    const end = text.indexOf(close, at);
    return text.slice(at, end === -1 ? text.length : end).trim();
  }
  let end = at;
  while (end < text.length && !ends.test(text[end])) end++;
  return text.slice(at, end);
}

/**
 * Every load the scanner's patterns find in `text`, read as `kind`, another
 * site's or a file's beside it, in the order they appear: each with its
 * address and how it loads, in the words `externalFetches` uses. A `srcset`
 * gives each of its entries, the first as the scanner finds it and the rest
 * as `a srcset entry`.
 */
export function referencesIn(text: string, kind: Kind): { url: string; how: string }[] {
  const found: { at: number; order: number; url: string; how: string }[] = [];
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
    // An attribute counts only inside its element: after the element's name, before the first `>` that follows it. The
    // nearest such opening before it decides, since any earlier one's attributes end no later.
    const tags = p.inside ? openings(text, p.inside) : null;
    let tag = 0;
    for (const m of text.matchAll(new RegExp(p.re.source, "gi"))) {
      if (tags) {
        while (tag + 1 < tags.length && tags[tag + 1] <= m.index) tag++;
        if (tags.length === 0 || tags[tag] > m.index || closeAfter(tags[tag]) < m.index) continue;
      }
      const at = m.index + m[0].length;
      // `@import url(` reads as far as `url(` does.
      const ends = p.how === "an @import" && m[1] ? /[\s)]/ : p.ends;
      const quote = m[2] ?? "";
      const url = addressAt(text, at, quote, ends);
      if (p.how === "a src=" && m[1].toLowerCase() === "srcset") {
        const quoted = quote !== "" ? url : addressAt(text, at, "", ATTRIBUTE_END);
        const entries = quoted.split(",");
        const first = entries[0].trim().split(/\s+/)[0];
        if (first !== "") found.push({ at, order, url: first, how: p.how });
        entries.slice(1).forEach((e, i) => {
          const each = e.trim().split(/\s+/)[0];
          if (each !== "") found.push({ at: at + i + 1, order, url: each, how: "a srcset entry" });
        });
        continue;
      }
      if (url !== "") found.push({ at, order, url, how: p.how });
    }
  });
  found.sort((a, b) => a.at - b.at || a.order - b.order);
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
