// SPDX-License-Identifier: Apache-2.0
// Downloading a document as its own files (SPEC §2, §11).

/**
 * A single-file document downloads its entry directly through the gated proxy.
 * A multi-file bundle comes from the server as a .zip, because assembling one
 * in the browser would mean a zip library — and the app ships with no zip
 * library, no PDF library and no UI kit, which is the discipline worth keeping.
 */

import { contentBase } from "../viewer/frameMode";

function saveBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * A filename derived from a title the user chose.
 *
 * Separators are replaced rather than removed, so a title reads the same in the
 * download. Leading dots and dashes are then stripped too: a file called
 * `..-..-etc-passwd` is hidden on Unix, confusing everywhere, and tells the
 * reader nothing about what they downloaded.
 */
function safeFilename(name: string): string {
  const cleaned = (name || "document")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
  return cleaned || "document";
}

/** A page's link to its design's stylesheet, as the server's `linksDesign` finds it, with its address captured. */
const DESIGN_LINK = /<link\b[^>]*\bhref\s*=\s*["']?((?:\.\/|(?:\.\.\/)+)?_design\/design\.css)(?:[?#][^"'\s>]*)?["']?[^>]*>/i;

/** A stylesheet's `url(fonts/…)`, quoted or not, as the design compiler writes it. */
const FONT_URL = /url\(\s*(["']?)(fonts\/[^"')\s]+)\1\s*\)/g;

const FONT_TYPES: Record<string, string> = { woff2: "font/woff2", woff: "font/woff", ttf: "font/ttf", otf: "font/otf" };

/** Bytes as a `data:` address, typed by the response, else by the file's extension. */
async function dataUri(res: Response, path: string): Promise<string> {
  const bytes = new Uint8Array(await res.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const type = res.headers.get("content-type")?.split(";")[0].trim() || FONT_TYPES[path.split(".").pop()?.toLowerCase() ?? ""] || "application/octet-stream";
  return `data:${type};base64,${btoa(binary)}`;
}

/**
 * A page wearing a design, with its design in it (SPEC §25): the stylesheet
 * it links, `_design/design.css`, put in a `<style>` where the link was, and
 * the fonts that stylesheet names as `data:` addresses, so the one file keeps
 * its look offline. Anything that cannot be fetched is left as it was: a
 * download that needs its folder beside it is better than none. Nothing in
 * the stylesheet may close the element it now sits in, so `</` is escaped,
 * as the server does for the design's own preview.
 */
export async function inlineDesign(html: string, pageUrl: string): Promise<string> {
  const link = DESIGN_LINK.exec(html);
  if (!link) return html;
  const cssUrl = new URL(link[1], pageUrl);
  const res = await fetch(cssUrl.pathname + cssUrl.search, { credentials: "same-origin" }).catch(() => null);
  if (!res?.ok) return html;
  let css = await res.text();
  const fonts = new Set(Array.from(css.matchAll(FONT_URL), (m) => m[2]));
  for (const font of fonts) {
    const url = new URL(font, cssUrl);
    const got = await fetch(url.pathname + url.search, { credentials: "same-origin" }).catch(() => null);
    if (!got?.ok) continue;
    const data = await dataUri(got, font);
    css = css.replace(FONT_URL, (whole: string, _quote: string, path: string) => (path === font ? `url("${data}")` : whole));
  }
  const style = `<style>${css.replace(/<\//g, "<\\/")}</style>`;
  return html.slice(0, link.index) + style + html.slice(link.index + link[0].length);
}

/**
 * Download the entry file, named from the document's title. `linkKey` is an
 * unlisted document's token, for a reader whose only access is the link. A
 * page wearing a design downloads with its design in it.
 */
export async function downloadEntry(
  docId: string,
  versionId: string,
  entry: string,
  title: string,
  { extension = "html", linkKey }: { extension?: string; linkKey?: string } = {},
): Promise<void> {
  const res = await fetch(`${contentBase(docId, versionId, linkKey)}${entry}`, {
    credentials: "same-origin",
  });
  if (!res.ok) {
    throw new Error(
      res.status === 401
        ? "Your session expired — sign in again."
        : `Could not fetch the document (${res.status}).`,
    );
  }
  const name = `${safeFilename(title)}.${extension}`;
  if (extension === "html") {
    // Read from a copy, so a page that wears no design downloads as the very bytes it was served.
    const html = await res.clone().text();
    if (DESIGN_LINK.test(html)) {
      const pageUrl = new URL(`${contentBase(docId, versionId, linkKey)}${entry}`, window.location.origin).href;
      saveBlob(new Blob([await inlineDesign(html, pageUrl)], { type: "text/html;charset=utf-8" }), name);
      return;
    }
  }
  saveBlob(await res.blob(), name);
}

/**
 * Download the Markdown SOURCE of a Markdown-authored document.
 *
 * Served from the same gated path as everything else, because the source is
 * part of the bundle rather than a separate artifact — which is also why
 * republishing it is idempotent.
 */
export function downloadSource(
  docId: string,
  versionId: string,
  sourceEntry: string,
  title: string,
  linkKey?: string,
): Promise<void> {
  const extension = sourceEntry.split(".").pop() || "md";
  return downloadEntry(docId, versionId, sourceEntry, title, { extension, linkKey });
}

/** Download a multi-file bundle as a .zip, assembled by the server. */
export function downloadZip(docId: string, versionId: string, linkKey?: string): void {
  // The endpoint sets Content-Disposition, so a same-origin anchor click
  // downloads it with the session cookie attached. One request, so the token
  // can ride in the query.
  const a = document.createElement("a");
  const key = linkKey ? `?k=${encodeURIComponent(linkKey)}` : "";
  a.href = `/download/${docId}/${versionId}${key}`;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
}
