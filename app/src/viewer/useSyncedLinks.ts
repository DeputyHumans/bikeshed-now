// SPDX-License-Identifier: Apache-2.0
// Where a synced page's relative links go, asked once per opening and held for the reading frame's links (SPEC §27).

import { useEffect, useMemo, useState } from "react";
import { HREF_MAX, LINKS_PER_REQUEST, syncedLinks } from "../github";
import type { DocSync, SourceFormat } from "../types";
import type { FrameMode } from "./frameMode";
import { authorHref, entryOf } from "./outboundLinks";

/**
 * A page synced with GitHub links its neighbours by their paths in the
 * repository (`../policies/travel.md#costs`), which name no file here. Once
 * the page has loaded, this asks the server, once, about exactly the relative
 * links it holds, and hands the answer to the annotation layer as a resolver:
 * the href as the author wrote it in, the other document's page in the app or
 * the file on GitHub out (functions/src/lib/github/links.ts).
 *
 * It reads the document and writes nothing to it. What it answers reaches the
 * document only through the annotation layer, declared before the editor,
 * whose cleanup puts every author's href back (outboundLinks.ts).
 *
 * Only a signed-in reader of a document that carries a marker asks
 * (`asksSyncedLinks`), so an unconnected document, an anonymous reader and the
 * embed page ask nothing and behave as before (O2). An answer is kept for the
 * tab by account, document, version and page, since a version's bytes never
 * change; a draft's do, so a draft asks on every load. A failure is not kept.
 */

/** Whether a document carries a marker: synced with GitHub, so its links and anchors are read as GitHub reads them. */
export function carriesMarker(sync: Pick<DocSync, "conn"> | null | undefined): boolean {
  const conn = sync?.conn;
  return typeof conn === "string" && conn !== "";
}

/**
 * Whether a document's fragments are also read as GitHub's anchors
 * (viewer/githubSlug.ts): a synced Markdown document only. GitHub slugs the
 * headings of the Markdown it renders, and serves an HTML file as its source,
 * so an HTML page's own `#tab` links are the page's and are left to it.
 */
export function followsGitHubAnchors(input: { sync: Pick<DocSync, "conn"> | null | undefined; format: SourceFormat }): boolean {
  return carriesMarker(input.sync) && input.format === "markdown";
}

/**
 * `followsGitHubAnchors` for a document whose version may not have answered yet: null while a synced document's format isn't
 * settled, since it comes with the version, which can arrive after the frame is measured, and an arrival decided on the fallback
 * format would land nowhere (viewer/useTarget.ts). A document with no marker never reads them, so it is decided at once.
 */
export function githubAnchorsOf(input: { sync: Pick<DocSync, "conn"> | null | undefined; format: SourceFormat; formatSettled: boolean }): boolean | null {
  if (!carriesMarker(input.sync)) return false;
  return input.formatSettled ? followsGitHubAnchors(input) : null;
}

/** Whether this opening asks where its links go: a signed-in reader, reading, a document with a marker. */
export function asksSyncedLinks(input: { signedIn: boolean; sync: Pick<DocSync, "root" | "conn"> | null | undefined; mode: FrameMode }): boolean {
  return input.signedIn && carriesMarker(input.sync) && input.mode.kind === "reading";
}

/** An href that names a page by a relative path: not empty, no fragment alone, no scheme, no path from the root, and not too long. */
function relative(raw: string): boolean {
  if (raw.length > HREF_MAX) return false;
  // As a browser reads it: spaces and controls at either end dropped, and tabs and newlines anywhere.
  const s = raw.replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, "").replace(/[\t\n\r]/g, "");
  return s !== "" && !/^(?:#|\/|\\|[A-Za-z][A-Za-z0-9+.-]*:)/.test(s);
}

/** The relative hrefs a page holds, as its author wrote them, each once, in document order, at most `LINKS_PER_REQUEST`. */
export function hrefsToAsk(doc: Document): string[] {
  const found = new Set<string>();
  for (const link of Array.from(doc.querySelectorAll("a[href], area[href]"))) {
    const raw = authorHref(link);
    if (raw === null || !relative(raw)) continue;
    found.add(raw);
    if (found.size === LINKS_PER_REQUEST) break;
  }
  return [...found];
}

/** The most answers a tab keeps; the oldest goes first. */
const KEPT = 50;
const answers = new Map<string, Promise<Record<string, string>>>();

/** Forget every answer kept, for a test. */
export function forgetSyncedLinks(): void {
  answers.clear();
}

/**
 * The resolver for the page in `doc`, once the server has answered with at
 * least one link; undefined before, while not `enabled`, and for any other
 * page. `version` is null for a draft, whose answer is never kept.
 */
export function useSyncedLinks(options: {
  enabled: boolean;
  account: string | null;
  docId: string;
  version: string | null;
  doc: Document | null;
  epoch: number;
}): ((rawHref: string) => string | undefined) | undefined {
  const { enabled, account, docId, version, doc, epoch } = options;
  const [answer, setAnswer] = useState<{ doc: Document; links: Record<string, string> } | null>(null);

  useEffect(() => {
    if (!enabled || !account || !doc) return;
    const entry = entryOf(doc.URL);
    if (entry === null) return;
    const hrefs = hrefsToAsk(doc);
    if (hrefs.length === 0) return;
    const key = version === null ? null : JSON.stringify([account, docId, version, entry]);
    let asked = key === null ? undefined : answers.get(key);
    if (!asked) {
      asked = syncedLinks(docId, entry, hrefs);
      if (key !== null) {
        if (answers.size >= KEPT) answers.delete(answers.keys().next().value!);
        answers.set(key, asked);
        const kept = asked;
        kept.catch(() => {
          if (answers.get(key) === kept) answers.delete(key);
        });
      }
    }
    let live = true;
    asked.then(
      (links) => {
        if (live && Object.keys(links).length > 0) setAnswer({ doc, links });
      },
      () => {
        /* nothing to follow: the links behave as before */
      },
    );
    return () => {
      live = false;
    };
  }, [enabled, account, docId, version, doc, epoch]);

  return useMemo(() => {
    if (!enabled || !answer || answer.doc !== doc) return undefined;
    const { links } = answer;
    return (rawHref: string) => (Object.hasOwn(links, rawHref) ? links[rawHref] : undefined);
  }, [enabled, answer, doc]);
}
