// SPDX-License-Identifier: Apache-2.0
// What a draft save stores for the page the editor posted: the base's own bytes kept where the edit left them alone (SPEC §11).

import type { DraftContent, VersionMeta } from "./draft";
import { renderMarkdown } from "./markdown/render";
import { htmlToMarkdown } from "./markdown/serialize";
import { logger } from "firebase-functions/v2";
import { spliceMarkdown, wholeFileSave } from "./markdown/splice";
import { keepProlog } from "./prolog";

/**
 * The editor's HTML already holds every edit since the base version, so it is
 * laid over that version's source, never over the draft. A base that cannot be
 * read, by absence or by a failure, is today's save: the editor's output as
 * posted, a whole-file rewrite for Markdown.
 */
export async function draftContent(args: {
  version: VersionMeta;
  html: string;
  title?: string;
  designHref?: string;
  read: (rel: string) => Promise<string | null>;
  /** For the log line only; never content. */
  docId?: string;
  /** Injected by tests; the real splice otherwise. */
  splice?: typeof spliceMarkdown;
}): Promise<DraftContent> {
  const { version, html } = args;
  const base = async (rel: string): Promise<string | null> => {
    try {
      return await args.read(rel);
    } catch {
      logger.warn("draft save could not read its base", { docId: args.docId, versionId: version.versionId });
      return null;
    }
  };
  if (version.format === "markdown") {
    const source = await base(version.sourceEntry ?? "index.md");
    let markdown: string;
    if (source === null) markdown = htmlToMarkdown(html);
    else {
      try {
        markdown = (args.splice ?? spliceMarkdown)(source, html).markdown;
      } catch {
        logger.warn("draft save could not splice into its base", { docId: args.docId, versionId: version.versionId });
        markdown = wholeFileSave(source, html);
      }
    }
    return { markdown, html: renderMarkdown(markdown, { title: args.title, designHref: args.designHref }).html };
  }
  const source = await base(version.entry);
  return { html: source === null ? html : keepProlog(source, html) };
}
