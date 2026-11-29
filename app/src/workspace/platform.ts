// SPDX-License-Identifier: Apache-2.0
// Built in: the platform folders and what they hold, drawn beside a person's own folders and items (SPEC §13, §26).

import { useEffect, useMemo, useState } from "react";
import type { Timestamp } from "firebase/firestore";

import { fetchCatalogue, NO_CATALOGUE, type Catalogue, type CatalogueItem, type PlatformFolder } from "../templates";
import type { DocMeta, FolderMeta } from "../types";
import { itemKind, type Kind } from "./spaces";

/**
 * Nobody is a member of a platform folder but the superadmins who keep it,
 * so nobody else's listeners return one. Every other account learns them
 * from `GET /template`, projected: a folder's name, parent and kind, an
 * item's title, kind, cover and folder, and nothing that names anyone
 * (SPEC §26). They are drawn here as records, so the rail, the workspace and
 * the explorer list them as they list the person's own, and a record the
 * person's own listener returned is the one kept, because it is the whole of
 * it: a superadmin sees them both ways.
 */
export interface Platform {
  folders: FolderMeta[];
  docs: DocMeta[];
  /** The platform roots the listing names. */
  roots: ReadonlySet<string>;
  /** The caller keeps the platform folders, as their owners keep any folder. */
  maintains: boolean;
}

/** A time the catalogue gives as text, read as a record's is. */
function timestamp(iso: string | null): Timestamp {
  const ms = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(ms)) return null as unknown as Timestamp;
  return { toMillis: () => ms, toDate: () => new Date(ms) } as unknown as Timestamp;
}

/** A platform folder as a folder record: no owner, no grant and no member, because none is the reader's to know. */
export function folderRecord(f: PlatformFolder): FolderMeta {
  return {
    folderId: f.folderId,
    name: f.name,
    slug: "",
    parentId: f.parentId,
    ownerUid: null,
    ownerEmail: "",
    viewers: [],
    editors: [],
    members: [],
    editorMembers: [],
    ancestors: f.ancestors,
    depth: f.ancestors.length,
    kind: f.kind,
    ...(f.platform ? { platform: true } : {}),
    createdAt: null as unknown as Timestamp,
    updatedAt: null as unknown as Timestamp,
  };
}

/** What a platform folder holds, as a document record: its cover, its folder and its time, and no reader's role in it. */
export function itemRecord(item: CatalogueItem): DocMeta {
  const at = timestamp(item.updatedAt);
  return {
    docId: item.id,
    title: item.title,
    slug: item.id,
    ownerUid: null,
    ownerEmail: "",
    currentVersion: "",
    viewers: [],
    editors: [],
    members: [],
    folderId: item.folderId ?? null,
    kind: item.kind,
    ...(item.thumb ? { thumb: item.thumb } : {}),
    createdAt: at,
    updatedAt: at,
  };
}

export const NO_PLATFORM: Platform = { folders: [], docs: [], roots: new Set(), maintains: false };

export function platformOf(catalogue: Pick<Catalogue, "folders" | "builtIn" | "maintains"> | null): Platform {
  if (!catalogue || (!catalogue.folders.length && !catalogue.maintains)) return NO_PLATFORM;
  const folders = catalogue.folders.map(folderRecord);
  const listed = new Set(folders.map((f) => f.folderId));
  return {
    folders,
    // Only what is filed in a folder listed with it: an item is built in by where it is.
    docs: catalogue.builtIn.filter((i) => i.folderId && listed.has(i.folderId)).map(itemRecord),
    roots: new Set(catalogue.folders.filter((f) => f.platform).map((f) => f.folderId)),
    maintains: catalogue.maintains,
  };
}

/**
 * The person's own records, then whatever the platform adds that they do
 * not hold already. The list given back is the very one given when nothing
 * is added, so what is memoized on it is not worked out again.
 */
export function withPlatform<T>(own: T[], more: readonly T[], id: (item: T) => string): T[] {
  if (!more.length) return own;
  const have = new Set(own.map(id));
  const extra = more.filter((item) => !have.has(id(item)));
  return extra.length ? [...own, ...extra] : own;
}

/**
 * Every folder here that is built in: a platform root, or a folder whose root
 * is one. Read from the root, not from the listing, so a folder a superadmin
 * has just made inside one is built in at once, and never from a folder's
 * visibility: a public folder does not put itself in everyone's workspace.
 */
export function builtInFolders(folders: readonly FolderMeta[], platform: Platform): ReadonlySet<string> {
  const roots = new Set(platform.roots);
  for (const f of folders) if (f.platform === true && !f.parentId) roots.add(f.folderId);
  const out = new Set<string>();
  if (!roots.size) return out;
  for (const f of folders) if (roots.has(f.ancestors[0] ?? f.folderId)) out.add(f.folderId);
  return out;
}

/**
 * The platform listing, both spaces at once, while `enabled`, and again
 * whenever `again` changes. `null` until it has answered; a failed answer is
 * an empty one, as the gallery's is, and an answer already in hand is kept
 * while the next is on its way, so nothing it draws blinks.
 */
export function usePlatform(enabled: boolean, again: unknown = null): { catalogue: Catalogue | null; platform: Platform } {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    fetchCatalogue(null).then(
      (c) => live && setCatalogue(c),
      () => live && setCatalogue((was) => was ?? NO_CATALOGUE),
    );
    return () => {
      live = false;
    };
  }, [enabled, again]);
  const shown = enabled ? catalogue : null;
  const platform = useMemo(() => platformOf(shown), [shown]);
  return { catalogue: shown, platform };
}

/**
 * The viewer's trail (SPEC §13, §26): it starts in the item's own space, read
 * from the record or, for a reader who is not a member, from the projection
 * they read, and runs through its folder, from the record or else from the
 * platform listing, past the person's own folders and the platform's.
 */
export function viewerTrail(args: {
  docId: string;
  record: { kind?: unknown; folderId?: string | null } | null | undefined;
  projection: { kind?: unknown } | null | undefined;
  folders: FolderMeta[];
  platform: Platform;
}): { kind: Kind; folderId: string | null; folders: FolderMeta[] } {
  const kind = itemKind(args.record ?? null, args.projection ?? null);
  const folderId = args.record?.folderId ?? args.platform.docs.find((d) => d.docId === args.docId)?.folderId ?? null;
  return { kind, folderId, folders: withPlatform(args.folders, args.platform.folders, (f) => f.folderId) };
}
