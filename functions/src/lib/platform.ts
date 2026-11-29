// SPDX-License-Identifier: Apache-2.0
// Platform folders: the built-in templates and design systems, kept by the superadmins and listed to everyone they open to (SPEC §26, ADR 0046).

import * as admin from "firebase-admin";
import {
  canReadFolder,
  folderAccess,
  isTrashed,
  type DocAclData,
  type FolderAclData,
} from "./acl";
import type { Principal } from "./auth";
import { kindOf, type Kind } from "./folders";
import { superadmins } from "../config";

type Db = admin.firestore.Firestore;
type Snap = admin.firestore.DocumentSnapshot;

/**
 * A platform root is a folder at the root of the Templates or Design systems
 * space whose record says `platform: true`. Only the operator script writes
 * it (`scripts/publish-catalogue.mjs`): a folder's own visibility never makes
 * it one, or anybody's public folder could put itself in every account.
 * Everything beneath a root is in its tree, found through `ancestors`, so a
 * folder moved in or out gains or loses its place without a cascade.
 */
export function isPlatformRoot(data: object | null | undefined): boolean {
  const d = data as { platform?: unknown; parentId?: unknown } | null | undefined;
  return d?.platform === true && (d.parentId === null || d.parentId === undefined);
}

/** Is this address one of the deployment's superadmins (`BIKESHED_SUPERADMINS`)? */
export function isSuperadmin(emailLower: string | null | undefined): boolean {
  return typeof emailLower === "string" && emailLower !== "" && superadmins().has(emailLower.toLowerCase());
}

function strings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** The platform root a folder is in, itself included, or null. One or two reads. */
export async function platformRootOf(db: Db, folderId: string | null | undefined): Promise<string | null> {
  if (typeof folderId !== "string" || !folderId) return null;
  const folders = db.collection("folders");
  const own = await folders.doc(folderId).get();
  if (!own.exists) return null;
  const data = own.data() ?? {};
  const rootId = strings(data.ancestors)[0] ?? folderId;
  const root = rootId === folderId ? own : await folders.doc(rootId).get();
  return root.exists && isPlatformRoot(root.data()) && !isTrashed(root.data()) ? rootId : null;
}

/**
 * Does this caller manage what is filed in `folderId` (or that folder itself)
 * as its owner does: its sharing, visibility and expiry, where it is filed,
 * the Trash? Any superadmin does, for what is in a platform folder (§26). It
 * is the only power over a built-in that a superadmin's grants do not give,
 * and every owner-only check asks it beside the owner's own.
 */
export async function maintainsPlatform(db: Db, emailLower: string, folderId: unknown): Promise<boolean> {
  if (!isSuperadmin(emailLower)) return false;
  return (await platformRootOf(db, typeof folderId === "string" ? folderId : null)) !== null;
}

/** A platform folder as anybody it opens to may see it: never its grants, members or key. */
export interface PlatformFolder {
  folderId: string;
  name: string;
  parentId: string | null;
  kind: Kind;
  /** Root first, as stored. */
  ancestors: string[];
  /** Set on the root alone. */
  platform?: true;
}

export interface PlatformTree {
  folders: PlatformFolder[];
  /** The items filed in them that the caller may read, unfiltered by kind. */
  items: Snap[];
  /** Each listed folder's path, root first, by name: "Built in ▸ Career". */
  paths: Map<string, string>;
}

/** May the caller see this folder listed? A member may; so may anyone, for one its reach makes public. */
function opensTo(data: FolderAclData, caller: Principal | null, nowMs: number): boolean {
  if (isTrashed(data)) return false;
  if (caller && canReadFolder(data, caller.uid, caller.emailLower)) return true;
  return folderAccess(data, null, nowMs)?.basis === "folder-public";
}

/**
 * Every platform folder the caller may see, and what is filed in them that
 * they may read. Signed out, only what is public: the answer is cached for
 * everybody. An unlisted folder is listed to its members alone, as anywhere.
 */
export async function listPlatform(
  db: Db,
  caller: Principal | null,
  readable: (doc: DocAclData) => Promise<boolean>,
  nowMs: number = Date.now(),
): Promise<PlatformTree> {
  const folders = db.collection("folders");
  const roots = (await folders.where("platform", "==", true).get()).docs.filter((s) => isPlatformRoot(s.data()));
  const below = await Promise.all(roots.map((r) => folders.where("ancestors", "array-contains", r.id).get()));
  const all = [...roots, ...below.flatMap((q) => q.docs)];
  const byId = new Map(all.map((s) => [s.id, s]));
  // A folder is listed when it opens to the caller and so does every level
  // above it: a tree never shows a branch whose trunk the caller cannot see.
  const shown = new Set<string>();
  for (const s of all) {
    const chain = [...strings(s.data()?.ancestors), s.id];
    if (chain.every((id) => byId.has(id) && opensTo(byId.get(id)!.data() as FolderAclData, caller, nowMs))) shown.add(s.id);
  }
  const listed = all.filter((s) => shown.has(s.id));
  const nameOf = (id: string) => String(byId.get(id)?.data()?.name ?? "Untitled folder");
  const paths = new Map(listed.map((s) => [s.id, [...strings(s.data()?.ancestors), s.id].map(nameOf).join(" ▸ ")]));
  const out: PlatformFolder[] = listed
    .map((s) => {
      const d = s.data() ?? {};
      return {
        folderId: s.id,
        name: nameOf(s.id),
        parentId: typeof d.parentId === "string" ? d.parentId : null,
        kind: kindOf(d),
        ancestors: strings(d.ancestors),
        ...(isPlatformRoot(d) ? { platform: true as const } : {}),
      };
    })
    .sort((a, b) => a.ancestors.length - b.ancestors.length || a.name.localeCompare(b.name));

  const ids = listed.map((s) => s.id);
  const items: Snap[] = [];
  for (let i = 0; i < ids.length; i += 30) {
    const chunk = await db.collection("docs").where("folderId", "in", ids.slice(i, i + 30)).get();
    for (const s of chunk.docs) if (await readable(s.data() as DocAclData)) items.push(s);
  }
  return { folders: out, items, paths };
}

/** The kind a platform folder may hold: never a document's (§26). */
export function holdsKind(folder: PlatformFolder, kinds: readonly Kind[]): boolean {
  return kinds.includes(folder.kind);
}
