// SPDX-License-Identifier: Apache-2.0
// Recent: what you read and what got a new version, merged, newest first, and its quick filters (SPEC §13 "Recent").

import { currentSummary } from "./tree";
import type { DocMeta } from "../types";

/** How far back Recent looks, for a read and for a new version alike. */
export const RECENT_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;

/** How many of your own reads one visit asks for (SPEC §5 "Your own reading"). */
export const RECENT_READS_LIMIT = 100;

export interface RecentRow {
  doc: DocMeta;
  /** Your last read, epoch ms, when you have one. */
  readAt: number | null;
  /** The current version's publish, epoch ms. */
  updatedAt: number | null;
  /** The later of the two that fall inside the window: what the row is ordered by. */
  at: number;
  /** Which of them put it here; `arrived`, a document GitHub brought that you have not read yet (SPEC §27). */
  why: "read" | "updated" | "arrived";
  /** A version you did not publish came out after your last read, or GitHub brought the document and you have not read it. */
  isNew: boolean;
  /** Your own copy of a template, not published yet: these lead the list (SPEC §26). */
  unpublished?: boolean;
}

export interface RecentFilters {
  /** Only documents you have read. */
  opened: boolean;
  /** Only documents somebody else owns. */
  shared: boolean;
  /** Only documents with a version newer than your last read. */
  unread: boolean;
}

export const NO_FILTERS: RecentFilters = { opened: false, shared: false, unread: false };

export const isRecentFilters = (v: unknown): v is RecentFilters =>
  !!v &&
  typeof v === "object" &&
  ["opened", "shared", "unread"].every((k) => typeof (v as Record<string, unknown>)[k] === "boolean");

function millis(value: { toMillis?: () => number } | null | undefined): number | null {
  const ms = value?.toMillis ? value.toMillis() : null;
  return ms && ms > 0 ? ms : null;
}

/**
 * Whether the current version is known to be yours. One a sync pass brought in
 * from GitHub is nobody's in the browser, though it carries the address of the
 * account that connected the folder, so it is never yours.
 *
 * Only while the summary names the head: in the moment between a publish and
 * its summary, `currentSummary` falls back to the record's own time and nobody
 * is known, which counts as somebody else, so your own publish can read as new
 * for those seconds rather than someone else's never reading as new.
 */
function publishedBy(doc: DocMeta, me: string): boolean {
  const latest = currentSummary(doc).latest;
  return !!latest && latest.channel !== "github" && latest.byEmail === me;
}

/**
 * Whether its first version is the current one and a sync pass brought it
 * from GitHub (SPEC §27): a document that arrived, not one somebody
 * published. Read from the summary as `publishedBy` reads it, so a later
 * version, or one not summarized yet, is not one.
 */
function arrivedFromGitHub(doc: DocMeta): boolean {
  const latest = currentSummary(doc).latest;
  return !!latest && latest.channel === "github" && latest.version === "v1";
}

/**
 * Merge the workspace with your reads.
 *
 * `reads` maps a docId to your last read, or is null when your reads could not
 * be fetched, and then Recent is the new versions alone. Only documents in the
 * workspace list appear, so a read row for a document you can no longer open,
 * or one in the Trash, shows nothing (ADR 0027).
 *
 * A document GitHub brought that you have not read is new, as having
 * `arrived`: a version nobody published in the browser, though it carries the
 * address of the account that connected the folder. Only with your reads in
 * hand, since without them nobody can say you have not read it.
 */
export function recentRows(
  docs: readonly DocMeta[],
  reads: ReadonlyMap<string, number> | null,
  me: string,
  now: number,
): RecentRow[] {
  const since = now - RECENT_WINDOW_MS;
  const rows: RecentRow[] = [];
  for (const doc of docs) {
    const readAt = reads?.get(doc.docId) ?? null;
    const updatedAt = millis(currentSummary(doc).at);
    const readIn = readAt !== null && readAt >= since;
    const updatedIn = updatedAt !== null && updatedAt >= since;
    // A copy you have not published yet is work you started, however long ago.
    const unpublished = Boolean(doc.unpublished) && doc.ownerEmail === me;
    if (unpublished) {
      const at = Math.max(readAt ?? 0, updatedAt ?? 0, millis(doc.createdAt) ?? 0);
      rows.push({ doc, readAt, updatedAt, at, why: readAt !== null && readAt >= (updatedAt ?? 0) ? "read" : "updated", isNew: false, unpublished });
      continue;
    }
    if (!readIn && !updatedIn) continue;
    const arrived = reads !== null && readAt === null && arrivedFromGitHub(doc);
    const why = readIn && (!updatedIn || readAt! >= updatedAt!) ? "read" : arrived ? "arrived" : "updated";
    rows.push({
      doc,
      readAt,
      updatedAt,
      at: why === "read" ? readAt! : updatedAt!,
      why,
      isNew: arrived || (readAt !== null && updatedAt !== null && updatedAt > readAt && !publishedBy(doc, me)),
    });
  }
  return rows.sort((a, b) => Number(Boolean(b.unpublished)) - Number(Boolean(a.unpublished)) || b.at - a.at);
}

/**
 * The quick filters, combined. With no reads to go on, the two that need them
 * are not applied, and the page says why rather than showing nothing.
 */
export function filterRecent(
  rows: readonly RecentRow[],
  filters: RecentFilters,
  me: string,
  haveReads: boolean,
): RecentRow[] {
  return rows.filter(
    (r) =>
      (!filters.shared || r.doc.ownerEmail !== me) &&
      (!haveReads || !filters.opened || r.readAt !== null) &&
      (!haveReads || !filters.unread || r.isNew),
  );
}
