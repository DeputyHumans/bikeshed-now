// SPDX-License-Identifier: Apache-2.0
// What in a design or template would make a reader's browser fetch from another site (SPEC §25, §26).

/**
 * A design and a template spread into other people's documents, so neither
 * may load anything from another site: a reader's browser would contact that
 * site to render a confidential document. The rule is the one
 * scripts/check-content.mjs holds the samples to, about what the browser
 * FETCHES, not what the text mentions: an `<a href>` a reader may follow is
 * fine; `src=`, a stylesheet link, `url()`, `@import` and a Markdown image are
 * requests made before the reader does anything.
 */
const FETCHES: Array<[RegExp, string]> = [
  [/\b(?:src|srcset|poster|data)\s*=\s*["']?\s*(?:https?:)?\/\//i, "a src="],
  [/<link\b[^>]*\bhref\s*=\s*["']?\s*(?:https?:)?\/\//i, "a <link href>"],
  [/url\(\s*['"]?\s*(?:https?:)?\/\//i, "a url()"],
  [/@import\s+(?:url\()?\s*['"]?\s*(?:https?:)?\/\//i, "an @import"],
  [/!\[[^\]]*\]\(\s*<?(?:https?:)?\/\//i, "a Markdown image"],
  [/<(?:iframe|object|embed)\b[^>]*\b(?:src|data)\s*=\s*["']?\s*(?:https?:)?\/\//i, "an embedded page"],
];

/** Each kind of third-party fetch the text makes, once, in a phrase that fits "it loads …". */
export function externalFetches(text: string): string[] {
  const found: string[] = [];
  for (const [re, what] of FETCHES) if (re.test(text)) found.push(what);
  return found;
}

/** A token's value may not name another site, or any URL at all: tokens are values, not addresses. */
export function looksLikeAddress(value: string): boolean {
  return /url\(|@import|(?:^|[\s"'(])(?:https?:|data:|javascript:)|\/\//i.test(value);
}
