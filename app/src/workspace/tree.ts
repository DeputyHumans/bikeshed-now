// SPDX-License-Identifier: Apache-2.0
// Folder-tree construction, filtering and sorting (SPEC §13).

import type { Timestamp } from "firebase/firestore";
import { isTrashed } from "../trash";
import type { DocLatest, DocMeta, FolderMeta } from "../types";
import { kindOf, SPACE, type Kind } from "./spaces";

/**
 * Extracted, rather than living inline in the three components that need it.
 *
 * In the design this replaces, tree building was written three times — in the
 * rail, in the list, and in the move dialog — so a fix in one was a bug in the
 * other two, and none of it could be tested because there was nothing to call.
 * This module is pure: it takes arrays and returns arrays, which is what makes
 * the workspace's behaviour assertable without mounting anything.
 */

export interface TreeNode {
  folder: FolderMeta;
  children: TreeNode[];
  depth: number;
}

/**
 * Build the forest.
 *
 * A folder whose parent is not in the list is treated as a ROOT rather than
 * dropped. That case is real and not exceptional: you can be granted a folder
 * without being granted its parent, and the alternative is that the folder
 * silently disappears from a workspace it was deliberately shared into.
 */
export function buildTree(folders: readonly FolderMeta[]): TreeNode[] {
  const byId = new Map<string, FolderMeta>();
  for (const f of folders) byId.set(f.folderId, f);

  const childrenOf = new Map<string | null, FolderMeta[]>();
  for (const f of folders) {
    const parent = f.parentId && byId.has(f.parentId) ? f.parentId : null;
    const list = childrenOf.get(parent) ?? [];
    list.push(f);
    childrenOf.set(parent, list);
  }

  const byName = (a: FolderMeta, b: FolderMeta) =>
    a.name.localeCompare(b.name, undefined, { sensitivity: "base" });

  const build = (parentId: string | null, depth: number, seen: Set<string>): TreeNode[] =>
    (childrenOf.get(parentId) ?? [])
      .slice()
      .sort(byName)
      .filter((f) => !seen.has(f.folderId))
      .map((folder) => {
        // A corrupt parent chain must not hang the workspace. The cycle guard
        // in the move endpoint should make this impossible; this is what
        // happens if it ever does not.
        const next = new Set(seen).add(folder.folderId);
        return { folder, depth, children: build(folder.folderId, depth + 1, next) };
      });

  return build(null, 0, new Set());
}

/** Flatten for rendering, honouring which folders are expanded. */
export function flattenTree(
  nodes: readonly TreeNode[],
  expanded: ReadonlySet<string>,
): TreeNode[] {
  const out: TreeNode[] = [];
  const walk = (list: readonly TreeNode[]) => {
    for (const node of list) {
      out.push(node);
      if (expanded.has(node.folder.folderId)) walk(node.children);
    }
  };
  walk(nodes);
  return out;
}

/**
 * Every folder that must be open for `folderId` to be visible.
 *
 * Uses the stored `ancestors` array rather than walking parents, because that
 * array is maintained server-side by the same cascade that maintains membership
 * — so it is correct even when an intermediate folder is not in this user's
 * list at all.
 */
export function pathToFolder(
  folderId: string | null,
  folders: readonly FolderMeta[],
): string[] {
  if (!folderId) return [];
  const folder = folders.find((f) => f.folderId === folderId);
  if (!folder) return [];
  return [...folder.ancestors, folder.folderId];
}

/** The breadcrumb trail for a folder, root first. */
export function breadcrumbFor(
  folderId: string | null,
  folders: readonly FolderMeta[],
): FolderMeta[] {
  if (!folderId) return [];
  const byId = new Map(folders.map((f) => [f.folderId, f]));
  const folder = byId.get(folderId);
  if (!folder) return [];
  const trail = folder.ancestors
    .map((id) => byId.get(id))
    .filter((f): f is FolderMeta => Boolean(f));
  return [...trail, folder];
}

/**
 * Where something is filed, in words: its space's name at the top of it
 * ("Documents", "Templates", "Design systems"), the folder's path otherwise,
 * or null for a folder this account cannot open. That last is real, not an
 * error: somebody can share a document with you without sharing the folder it
 * is in (SPEC §13), and its name is then not yours to see.
 */
export function locationOf(
  folderId: string | null | undefined,
  folders: readonly FolderMeta[],
  kind: Kind = "document",
): string | null {
  if (!folderId) return SPACE[kind].name;
  const trail = breadcrumbFor(folderId, folders);
  return trail.length ? trail.map((f) => f.name).join(" / ") : null;
}

/**
 * Where the wordmark goes from a document: to where the workspace lists it.
 * Its folder, when this account can open that folder, or else a folder it was
 * filed in that they can open; its space's root (Documents, Templates or
 * Design systems) when no folder of theirs holds it, which is where that root
 * lists it; and Recent for the rest, which no page of theirs lists: a
 * document read through its link alone, and one in the Trash. "In the workspace" is what `listMyDocs` returns
 * (`members`, and not in the Trash), and a folder can be opened when
 * `listMyFolders` returned it, which is also when the breadcrumb links it.
 *
 * Built in is the one place a reader who is no member can open: the platform
 * folder the catalogue lists an item in (`builtIn`), signed in or out, since
 * that folder is listed to them (SPEC §26).
 */
export function homeFrom(
  meta: Pick<DocMeta, "members" | "folderId" | "placedIn" | "trashed" | "kind"> | null | undefined,
  folders: readonly FolderMeta[],
  me: string | null | undefined,
  builtIn: string | null = null,
): string {
  const member = Boolean(meta && me && meta.members?.includes(me));
  if (!member && builtIn) return `/folder/${builtIn}`;
  if (!meta || !me || !member || isTrashed(meta)) return "/";
  // Where it is listed for this reader: its home, then a folder somebody
  // filed it in, then its space's root, which lists what no folder they can
  // open holds (ADR 0055).
  const open = new Set(folders.map((f) => f.folderId));
  const listed = holdersOf(meta).find((id) => open.has(id));
  return listed ? `/folder/${listed}` : SPACE[kindOf(meta)].root;
}

/** Folders a given folder may legally move into: not itself, not its subtree. */
export function validMoveTargets(
  folderId: string,
  folders: readonly FolderMeta[],
): FolderMeta[] {
  return folders.filter(
    (f) => f.folderId !== folderId && !f.ancestors.includes(folderId),
  );
}

// --- Documents -------------------------------------------------------------

export type SortKey = "recent" | "name" | "views" | "lastViewed";

export const SORT_KEYS: readonly SortKey[] = ["recent", "name", "views", "lastViewed"];

export const isSortKey = (v: unknown): v is SortKey => SORT_KEYS.includes(v as SortKey);

/**
 * Documents listed in a folder: those it is the home of, and those somebody
 * filed there besides (`placedIn`, ADR 0055). With null, those filed in no
 * folder at all; a space's root lists more than that (`docsAtSpaceRoot`).
 */
export function docsInFolder(
  docs: readonly DocMeta[],
  folderId: string | null,
): DocMeta[] {
  if (folderId === null) return docs.filter((d) => (d.folderId ?? null) === null);
  return docs.filter((d) => d.folderId === folderId || (d.placedIn ?? []).includes(folderId));
}

/** The folders a document is listed in: its home first, then where people filed it. */
export function holdersOf(doc: Pick<DocMeta, "folderId" | "placedIn">): string[] {
  return [doc.folderId ?? null, ...(doc.placedIn ?? [])].filter((id): id is string => typeof id === "string" && id !== "");
}

/**
 * What a space's root lists: every document no folder this reader can open
 * holds, as its home or a filing. One rule for the Documents page and the
 * explorer (ADR 0039, ADR 0055), so a document shared without its folder is
 * at the root until its reader files it somewhere of theirs, and then only there.
 */
export function docsAtSpaceRoot(docs: readonly DocMeta[], folders: readonly FolderMeta[]): DocMeta[] {
  const open = new Set(folders.map((f) => f.folderId));
  return docs.filter((d) => !holdersOf(d).some((id) => open.has(id)));
}

function millis(value: { toMillis?: () => number } | null | undefined): number {
  return value?.toMillis ? value.toMillis() : 0;
}

/**
 * What a card says of a document's current version: its summary while that
 * names the head, else the record's own time, which a rename also moves, for
 * a document not summarized yet or in the moment between a publish and its
 * summary. The server's summaryOf (functions/src/lib/latest.ts) answers a
 * reader the same way, and the card and the sort read this one answer.
 */
export function currentSummary(doc: Pick<DocMeta, "latest" | "currentVersion" | "updatedAt">): {
  at: Timestamp | null;
  words: number | null;
  latest: DocLatest | null;
} {
  const latest = doc.latest && doc.latest.version === doc.currentVersion ? doc.latest : null;
  return { at: latest?.at ?? doc.updatedAt ?? null, words: typeof latest?.words === "number" ? latest.words : null, latest };
}

export function sortDocs(docs: readonly DocMeta[], key: SortKey): DocMeta[] {
  const list = docs.slice();
  switch (key) {
    case "name":
      return list.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      );
    case "views":
      return list.sort((a, b) => (b.stats?.views ?? 0) - (a.stats?.views ?? 0));
    case "lastViewed":
      return list.sort(
        (a, b) => millis(b.stats?.lastViewedAt) - millis(a.stats?.lastViewedAt),
      );
    default:
      // By the current version's publish: a rename or a share is not an update.
      return list.sort((a, b) => millis(currentSummary(b).at) - millis(currentSummary(a).at));
  }
}

/**
 * Client-side filter over a set that fits in memory.
 *
 * Deliberately not a search index. The workspace is one person's documents, and
 * an index would be a subsystem to keep in sync with the ACL — which is exactly
 * the kind of thing that leaks a title to somebody who cannot read the document.
 */
export function filterDocs(docs: readonly DocMeta[], queryText: string): DocMeta[] {
  const q = queryText.trim().toLowerCase();
  if (!q) return docs.slice();
  return docs.filter(
    (d) =>
      d.title.toLowerCase().includes(q) ||
      d.slug.toLowerCase().includes(q) ||
      d.ownerEmail.toLowerCase().includes(q),
  );
}

export function filterFolders(
  folders: readonly FolderMeta[],
  queryText: string,
): FolderMeta[] {
  const q = queryText.trim().toLowerCase();
  if (!q) return folders.slice();
  return folders.filter((f) => f.name.toLowerCase().includes(q));
}
