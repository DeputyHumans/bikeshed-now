// SPDX-License-Identifier: Apache-2.0
// A design's own poster, poster.html: the author's page that the design's page opens on, and what is wrong with it (SPEC §25, ADR 0060).

import { isUtf8 } from "node:buffer";
import { posix } from "node:path";
import { linksDesign } from "../markdown/theme";
import { referencesIn } from "./fetches";

/**
 * A design may bring a page of its own that shows how to use it. It is an
 * ordinary design-aware page: it links `_design/design.css`, and the styles,
 * scripts and pictures it uses are the design's own files beside it. The
 * design's page shows it first, in a frame (preview.ts), so it is the design's
 * cover too, and an agent working in the design reads it as the author's own
 * implementation (lib/conventions.ts).
 *
 * Nothing here is an error. A design whose poster is broken is still a design
 * every document can wear, because a poster never reaches a document: only
 * `_design/` does. What would contact another site is refused where every
 * other text of a design is (rules.ts). A script is no finding at all: it runs
 * under the design document's own trust, as a document's does (SPEC §6c).
 */

export const POSTER_SOURCE = "poster.html";
export const POSTER_RULE = "bikeshed/poster";
export const POSTER_MAX_BYTES = 256 * 1024;

/** How many missing files one finding names. */
const NAMED = 5;

export interface PosterRead {
  /** Whether the design's page opens on it. */
  shown: boolean;
  problems: string[];
}

/** The text with everything from each `open` to the next `close` left out, read once from front to back. */
function without(text: string, open: RegExp, close: string): string {
  const lower = text.toLowerCase();
  let out = "";
  let from = 0;
  for (const m of text.matchAll(open)) {
    if (m.index < from) continue;
    const body = m.index + m[0].length;
    const end = lower.indexOf(close, body);
    out += text.slice(from, body);
    if (end < 0) return out;
    from = end;
  }
  return out + text.slice(from);
}

/** Each file of the design's own that the page loads and the design does not have, once, in the order it loads them. */
function missingFiles(html: string, has: (path: string) => boolean): string[] {
  // What a script's body or a comment mentions is not a load of the page's.
  const markup = without(without(html, /<!--/g, "-->"), /<script\b[^>]*>/gi, "</script");
  const out = new Set<string>();
  for (const { url } of referencesIn(markup, "html")) {
    // A part of the page itself, data: and the like, and another site's address, which rules.ts refuses.
    if (url.startsWith("#") || url.startsWith("//") || /^[a-z][a-z0-9+.-]*:/i.test(url)) continue;
    const bare = url.split(/[?#]/, 1)[0];
    if (bare === "") continue;
    let path = bare;
    try {
      path = decodeURIComponent(bare);
    } catch {
      /* not an encoded address: read as written */
    }
    path = posix.normalize(path);
    if (!has(path)) out.add(path);
  }
  return [...out];
}

/** What the design's page does with its poster. `has` answers for the author's files and the compiled ones alike. */
export function readPoster(file: Buffer, has: (path: string) => boolean): PosterRead {
  if (file.length > POSTER_MAX_BYTES) {
    return { shown: false, problems: [`${POSTER_SOURCE} is over ${POSTER_MAX_BYTES / 1024} KB, so the design's page does not show it. Keep its styles, scripts and pictures in files of their own.`] };
  }
  if (!isUtf8(file)) return { shown: false, problems: [`${POSTER_SOURCE} is not UTF-8 text, so the design's page does not show it.`] };
  const html = file.toString("utf8");
  const problems: string[] = [];
  if (!linksDesign(html)) {
    problems.push(`${POSTER_SOURCE} does not link _design/design.css, so it does not wear this design. Add <link rel="stylesheet" href="_design/design.css"> to its head.`);
  }
  const missing = missingFiles(html, has);
  if (missing.length) {
    const more = missing.length > NAMED ? ` and ${missing.length - NAMED} more` : "";
    problems.push(`${POSTER_SOURCE} loads ${missing.slice(0, NAMED).join(", ")}${more}, which this design does not have. Publish ${missing.length === 1 ? "it" : "them"} with the design, or take ${missing.length === 1 ? "it" : "them"} out of the page.`);
  }
  return { shown: true, problems };
}
