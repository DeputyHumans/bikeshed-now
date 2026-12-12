// SPDX-License-Identifier: Apache-2.0
// What a draft save stores for the page the editor posted: the base's own bytes kept where the edit left them alone (SPEC §11).

import type { DraftContent, VersionMeta } from "./draft";
import { renderMarkdown } from "./markdown/render";
import { htmlToMarkdown } from "./markdown/serialize";
import { logger } from "firebase-functions/v2";
import { spliceMarkdown, wholeFileSave, type SpliceFallback } from "./markdown/splice";
import { keepProlog, type PageEnds } from "./prolog";

/**
 * Why a save did not keep the base's bytes: the splice fell back, the base
 * was not there, it could not be read, or the splice threw.
 */
/** When each oversize save was last logged, by document and version, so a typing editor does not log it every second. */
const OVERSIZE_LOGGED = new Map<string, number>();
const OVERSIZE_EVERY_MS = 10 * 60 * 1000;
const OVERSIZE_KEYS = 200;

/** Whether an oversize save of this version has not been logged in the last ten minutes; records it when so. */
function oversizeDue(docId: string | undefined, versionId: string | undefined): boolean {
  const key = `${docId}@${versionId}`;
  const now = Date.now();
  const last = OVERSIZE_LOGGED.get(key);
  if (last !== undefined && now - last < OVERSIZE_EVERY_MS) return false;
  OVERSIZE_LOGGED.delete(key);
  if (OVERSIZE_LOGGED.size >= OVERSIZE_KEYS) {
    for (const [k, at] of OVERSIZE_LOGGED) if (now - at >= OVERSIZE_EVERY_MS) OVERSIZE_LOGGED.delete(k);
    // Still full: drop the oldest, which a Map keeps first.
    if (OVERSIZE_LOGGED.size >= OVERSIZE_KEYS) OVERSIZE_LOGGED.delete(OVERSIZE_LOGGED.keys().next().value as string);
  }
  OVERSIZE_LOGGED.set(key, now);
  return true;
}

export type UncleanSave = SpliceFallback | "base-missing" | "base-error" | "splice-threw";

/**
 * The editor's HTML already holds every edit since the base version, so it is
 * laid over that version's source, never over the draft. A base that cannot be
 * read, by absence or by a failure, is today's save: the editor's output as
 * posted, a whole-file rewrite for Markdown.
 *
 * A save that does not keep the base's bytes says why in one warning, with the
 * ids and the format and never any content; a clean one says nothing, because
 * the editor saves every second while someone types. The count of these is
 * what ADR 0052's reversal condition is measured by.
 */
export async function draftContent(args: {
  version: VersionMeta;
  html: string;
  title?: string;
  designHref?: string;
  /** A Markdown version's source, whole. */
  read: (rel: string) => Promise<string | null>;
  /** An HTML version's page, as its two ends (readVersionEnds). */
  readEnds: (rel: string) => Promise<PageEnds | null>;
  /** For the log line only; never content. */
  docId?: string;
  /** Injected by tests; the real splice otherwise. */
  splice?: typeof spliceMarkdown;
}): Promise<DraftContent> {
  const { version, html } = args;
  const unclean = (reason: UncleanSave): void => {
    if (reason === "fallback-oversize" && !oversizeDue(args.docId, version.versionId)) return;
    logger.warn("draft save did not keep its base", { docId: args.docId, versionId: version.versionId, format: version.format, reason });
  };
  const base = async <T>(read: () => Promise<T | null>): Promise<T | null> => {
    let found: T | null;
    try {
      found = await read();
    } catch {
      unclean("base-error");
      return null;
    }
    if (found === null) unclean("base-missing");
    return found;
  };
  if (version.format === "markdown") {
    const rel = version.sourceEntry ?? "index.md";
    const source = await base(() => args.read(rel));
    let markdown: string;
    if (source === null) markdown = htmlToMarkdown(html);
    else {
      try {
        // A version never changes, so what the splice works out about it is kept by its name.
        const cacheKey = args.docId && version.versionId ? `${args.docId}@${version.versionId}/${rel}` : undefined;
        const result = (args.splice ?? spliceMarkdown)(source, html, { cacheKey, rendererVersion: version.record?.rendererVersion });
        if (!result.spliced) unclean(result.reason);
        markdown = result.markdown;
      } catch {
        unclean("splice-threw");
        markdown = wholeFileSave(source, html);
      }
    }
    return { markdown, html: renderMarkdown(markdown, { title: args.title, designHref: args.designHref }).html };
  }
  const ends = await base(() => args.readEnds(version.entry));
  return { html: ends === null ? html : keepProlog(ends, html) };
}
