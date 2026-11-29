// SPDX-License-Identifier: Apache-2.0
// A design's logo, patterns and ornaments: which files they are, and the checks each passes before it reaches a document (SPEC §25).

import { DESIGN_DIR } from "../markdown/theme";
import { EFFECTS_SOURCE, namedImages } from "./effects";

/**
 * A design's graphics spread into other people's documents with its
 * stylesheet, so each is checked as strictly as the stylesheet is. Only the
 * files a design uses are copied, to `_design/graphics/<its path>`: those its
 * `effects.css` names, and, when it does not set `--logo`, its logo, found as
 * the design's page finds one. The compiler alone writes the `url()` to each.
 */

export const GRAPHICS_DIR = `${DESIGN_DIR}/graphics`;
export const GRAPHICS_RULE = "bikeshed/graphics";
export const GRAPHIC_MAX_BYTES = 200 * 1024;
export const GRAPHIC_FILE = /\.(svg|png|webp)$/i;

/** A logo, as the design's page shows logos: `logo*` at the root, or any file under `logo/` or `logos/`. */
const LOGO_FILE = /^(?:logos?\/[^/]+|logo[^/]*)\.(?:svg|png|jpe?g|webp)$/i;
/** A name that says it is a variant, for a dark ground or a coloured one: never the first choice. */
const VARIANT = /(?:^|[-_.])(?:dark|white|light|inverse|reverse|negative|mono|on-[a-z]+)(?:$|[-_.])/i;

/**
 * Every logo file, the plainest first: at the root before in a folder, a
 * file called just `logo` before any other, a variant last, then by name, so
 * the same files always give the same first one.
 */
export function logoFiles(files: Iterable<string>): string[] {
  const rank = (f: string) => {
    const base = f.slice(f.lastIndexOf("/") + 1).replace(/\.[^.]+$/, "");
    return [f.includes("/") ? (f.toLowerCase().startsWith("logos/") ? 3 : 2) : /^logo$/i.test(base) ? 0 : 1, VARIANT.test(base.replace(/^logos?/i, "")) ? 1 : 0];
  };
  return [...files]
    .filter((f) => LOGO_FILE.test(f))
    .sort((a, b) => {
      const [x, y] = [rank(a), rank(b)];
      return x[0] - y[0] || x[1] - y[1] || (a < b ? -1 : a > b ? 1 : 0);
    });
}

/** The logo `--logo` is, when the effects layer does not say: the first logo that is an SVG, PNG or WebP. */
export function logoCandidate(files: Iterable<string>): string | null {
  return logoFiles(files).find((f) => GRAPHIC_FILE.test(f)) ?? null;
}

/**
 * The files a compile may check as graphics, so a revision fetches them from
 * the store as it fetches the text it compiles: those an effects.css names,
 * and the logo. Read loosely, so it may name a file the parse then refuses,
 * or a logo the effects layer then replaces: one small file too many.
 */
export function wantedGraphics(effects: string | undefined, files: Iterable<string>): string[] {
  const all = new Set(files);
  const wanted = new Set(effects ? namedImages(effects).filter((f) => all.has(f) && GRAPHIC_FILE.test(f)) : []);
  const logo = logoCandidate(all);
  if (logo) wanted.add(logo);
  wanted.delete(EFFECTS_SOURCE);
  return [...wanted].sort();
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/**
 * Why a graphic may not reach a document, or null. An SVG carries no script,
 * no foreignObject, no event handler, no link outside itself, no DOCTYPE or
 * entity, and loads nothing; a PNG or WebP is what its bytes say it is. Each
 * is at most 200 KB.
 */
export function graphicProblem(rel: string, data: Buffer): string | null {
  if (data.length > GRAPHIC_MAX_BYTES) return `${rel} is ${Math.ceil(data.length / 1024)} KB; a design's graphic is at most ${GRAPHIC_MAX_BYTES / 1024} KB`;
  const ext = rel.slice(rel.lastIndexOf(".") + 1).toLowerCase();
  if (ext === "png") return data.subarray(0, 8).equals(PNG) ? null : `${rel} is not a PNG, whatever its name says`;
  if (ext === "webp") {
    return data.subarray(0, 4).toString("latin1") === "RIFF" && data.subarray(8, 12).toString("latin1") === "WEBP" ? null : `${rel} is not a WebP, whatever its name says`;
  }
  if (ext !== "svg") return `${rel} is not an SVG, PNG or WebP`;
  if (data.includes(0)) return `${rel} is not UTF-8 text, so it cannot be checked as an SVG`;
  const text = data.toString("utf8");
  if (!/<(?:[\w.-]+:)?svg[\s>/]/i.test(text)) return `${rel} is not an SVG`;
  if (/<!(?:DOCTYPE|ENTITY)/i.test(text)) return `${rel} declares a DOCTYPE or an entity`;
  if (/<(?:[\w.-]+:)?script[\s>/]/i.test(text)) return `${rel} has a script`;
  if (/foreignObject/i.test(text)) return `${rel} has a foreignObject`;
  if (/[\s/"':]on[a-z]+\s*=/i.test(text)) return `${rel} has an event handler (an on… attribute)`;
  for (const m of text.matchAll(/href\s*=\s*(["']?)/gi)) {
    const after = text.slice((m.index ?? 0) + m[0].length);
    if (!m[1] || !after.startsWith("#")) return `${rel} links to something outside itself; an SVG here links only within itself, href="#…"`;
  }
  if (/attributeName\s*=\s*["']?\s*(?:[\w.-]+:)?href/i.test(text)) return `${rel} animates a link`;
  if (/url\(\s*(?!["']?\s*#)/i.test(text)) return `${rel} loads something with url(); an SVG here may name only its own parts, url(#…)`;
  if (/@import/i.test(text)) return `${rel} imports a stylesheet`;
  return null;
}
