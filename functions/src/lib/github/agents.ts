// SPDX-License-Identifier: Apache-2.0
// What an agent reads of GitHub sync: a synced document's file name and where it stands, a synced folder's repository, path, state and attention, and which repository a write sends a document to (SPEC §27).

import type { DocumentData, DocumentSnapshot, Firestore } from "firebase-admin/firestore";
import { canReadFolder, isMember, type DocAclData, type FolderAclData } from "../acl";
import { connectionRef } from "./lease";
import { githubUrl, httpWeb } from "./links";
import { isMappingRoot, markerOf, viaOf, type SyncMarker } from "./marker";
import { githubSync } from "../../config";
import { sendWouldHold } from "../placements";

/**
 * Agents read sync as readers
 * ---------------------------
 * Every field here is derived from what a read already holds, or from records
 * only a marked item costs, and is absent, never null, for an item with no
 * marker: an item outside every synced tree answers exactly as it did before
 * agents learnt of sync (O4), and reads nothing more.
 *
 * An agent is told what a person would be shown. A document's file name and
 * how it stands, only to a member of it (`isMember`), shared with directly or
 * through a folder, since only a member may read its record in the app
 * (firestore.rules `match /docs/{docId}`); anyone else who reads it, by its
 * link, as a public document or through a folder's link, gets the reader
 * projection there (`READER_KEYS`, publicdoc.ts), which has neither, and
 * nothing of GitHub here.
 *
 * The repository is named to an agent where it is named to a person. A
 * document's, only to a member who can read the mapping's root folder, as the
 * links op and the app name it; any other member learns how the document
 * stands, and that it is GitHub, never which repository. A folder's, to its
 * member readers, as the `status` op names it; a folder read through its link
 * gains nothing.
 */

type Reader = { db: Firestore; caller: { uid: string; emailLower: string } };

/** Where a synced document stands with GitHub, as `get_document` says it. */
export interface DocumentGithub {
  /** Its status's state and reason, once a pass has written one (ItemState, ItemReason). */
  state?: string;
  reason?: string;
  /** A conflict's pull request, by its number. */
  pr?: number;
  /** The repository, branch and its own path there: only for a caller who can read the mapping's root folder. */
  repo?: string;
  branch?: string;
  path?: string;
  /** Its page on GitHub, only while GitHub holds it at its own path. */
  url?: string;
}

/** Where a synced folder stands with GitHub, as `get_folder` says it to a member. */
export interface FolderGithub {
  repo: string;
  branch: string;
  /** The folder's own path in the repository: its mapping's path, then the folders' names from the root down to it. */
  path?: string;
  /** The mapping's state as a person sees it (`effectiveState`, as the reconciler writes it on the root). */
  state: string;
  reason?: string;
  /** How many items beneath it need attention, documents and pages that didn't come in: the whole mapping's for the root, its own subtree's for a folder beneath it. */
  attention: number;
}

const filled = (v: unknown): v is string => typeof v === "string" && v !== "";
const syncOf = (data: DocumentData): Record<string, unknown> => data.sync as Record<string, unknown>;

/** A path at a document's own place: the place itself, or, for a directory, a file inside it, never one that only starts the same. */
const atOrIn = (path: string, place: string, directory: boolean) => path === place || (directory && path.startsWith(`${place}/`));

/**
 * Does GitHub hold the document at its own path: synced, or a status whose
 * `there` names the path, or a file inside it for a directory. A held
 * document GitHub moved or removed gets no link rather than one to wherever
 * it went, and its reason says why.
 */
function heldAtOwnPath(sync: Record<string, unknown>, path: string, directory: boolean): boolean {
  if (sync.state === "synced") return true;
  const there = Array.isArray(sync.there) ? sync.there.filter(filled) : [];
  return there.some((p) => atOrIn(p, path, directory));
}

/**
 * A marked document's mapping, as both its answers read it: its root folder
 * and its connection, two reads. `still` while that folder is still the
 * mapping's root on the document's connection, so a marker a removal hasn't
 * reached yet sends nothing and names nothing; `named` when, besides, the
 * caller can read that folder (`canReadFolder`) and the connection says its
 * repository and branch, the one rule that names a repository to an agent,
 * as the links op and the app name it to a person.
 */
async function mappingOf(ctx: Reader, marker: SyncMarker): Promise<{ conn: DocumentData | undefined; still: boolean; named: boolean }> {
  const [rootSnap, connSnap] = await ctx.db.getAll(ctx.db.collection("folders").doc(marker.root), connectionRef(ctx.db, marker.conn));
  const root = rootSnap.data();
  const conn = connSnap.data();
  const still = root !== undefined && isMappingRoot(marker.root, root) && markerOf(root)?.conn === marker.conn;
  const named = still && canReadFolder(root as FolderAclData, ctx.caller.uid, ctx.caller.emailLower) && filled(conn?.repoFullName) && filled(conn?.branch);
  return { conn, still, named };
}

/**
 * `fileName` and `github` for `get_document`: nothing at all for a document
 * with no marker, nor for a caller who isn't a member of it, whom the app
 * shows neither; either then costs no read. Otherwise a marked one reads its
 * mapping's root folder and its connection, two reads, to name the repository
 * to a member who can read the root, while that root is still the mapping's root
 * on the document's connection: a marker a removal hasn't reached yet names
 * no repository the folder no longer syncs with. Each key only when it has
 * something to say, so a document filed before its first pass, read by a
 * member who can't read the root, has no `github`.
 */
export async function documentGithub(ctx: Reader, data: DocumentData): Promise<{ fileName?: string; github?: DocumentGithub }> {
  const marker = markerOf(data);
  if (!marker || !isMember(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower)) return {};
  const sync = syncOf(data);
  const github: DocumentGithub = {};
  if (filled(sync.state)) github.state = sync.state;
  if (filled(sync.reason)) github.reason = sync.reason;
  if (typeof sync.pr === "number" && Number.isInteger(sync.pr) && sync.pr > 0) github.pr = sync.pr;

  const { conn, named } = await mappingOf(ctx, marker);
  if (named && conn) {
    github.repo = conn.repoFullName;
    github.branch = conn.branch;
    if (filled(sync.path)) {
      github.path = sync.path;
      const web = httpWeb();
      const directory = sync.shape === "directory";
      if (web !== null && heldAtOwnPath(sync, sync.path, directory)) github.url = githubUrl(web, conn.repoFullName, conn.branch, sync.path, directory ? "tree" : "blob");
    }
  }
  return {
    ...(filled(data.fileName) ? { fileName: data.fileName } : {}),
    ...(Object.keys(github).length > 0 ? { github } : {}),
  };
}

/**
 * `github` for `get_folder`, to a member reader, from the folder's record and
 * the records of the folders above it (`above`), which its audience has
 * already read: no read of its own. Null for a folder with no marker, or one
 * whose root says nothing of its repository yet.
 *
 * The path names the folders beneath the root down to this one, and `above`
 * was read with no access check, so it is said only to a caller who can read
 * every folder between: membership cascades downward alone, and a member of a
 * subfolder only is shown `…` for those levels everywhere else (`filedIn`).
 * The root's own name is never in it, only its mapping's path.
 * The repository and branch are still named to them, as the `status` op names
 * them to any member. A path is left out too when a folder between is
 * missing, since a path guessed names nothing.
 */
export function folderGithub(ctx: Reader, id: string, data: DocumentData, above: readonly DocumentSnapshot[]): FolderGithub | null {
  const marker = markerOf(data);
  if (!marker) return null;
  const rootId = marker.root;
  const isRoot = isMappingRoot(id, data);
  const root = isRoot ? data : above.find((s) => s.id === rootId)?.data();
  if (!root || !isMappingRoot(rootId, root) || markerOf(root)?.conn !== marker.conn) return null;
  const rootSync = syncOf(root);
  if (!filled(rootSync.repo) || !filled(rootSync.branch) || !filled(rootSync.state)) return null;

  // The names of the folders beneath the root down to this one: each a directory's name in the repository.
  const readable = (folder: DocumentData) => canReadFolder(folder as FolderAclData, ctx.caller.uid, ctx.caller.emailLower);
  let names: string[] | null = [];
  if (!isRoot) {
    const ancestors = Array.isArray(data.ancestors) ? (data.ancestors as unknown[]) : [];
    const from = ancestors.indexOf(rootId);
    if (from < 0) names = null;
    else {
      for (const between of ancestors.slice(from + 1)) {
        const folder = above.find((s) => s.id === between)?.data();
        if (!folder || markerOf(folder)?.root !== rootId || !filled(folder.name) || !readable(folder)) {
          names = null;
          break;
        }
        names.push(folder.name);
      }
      if (names !== null && filled(data.name)) names.push(data.name);
      else names = null;
    }
  }
  const attention = rootSync.attention as { count?: unknown; folders?: Record<string, unknown> } | undefined;
  const counted = isRoot ? attention?.count : attention?.folders?.[id];
  return {
    repo: rootSync.repo,
    branch: rootSync.branch,
    ...(names !== null ? { path: [filled(rootSync.path) ? rootSync.path : "", ...names].filter((p) => p !== "").join("/") } : {}),
    state: rootSync.state,
    ...(filled(rootSync.reason) ? { reason: rootSync.reason } : {}),
    attention: typeof counted === "number" && Number.isFinite(counted) && counted > 0 ? counted : 0,
  };
}

/** Which repository a write sends a document to, as `access.github` says it. */
export interface AccessGithub {
  /** The repository and who can read it there: only for a caller who can read the mapping's root folder. */
  repo?: string;
  visibility?: "public" | "internal" | "private";
  /** Exactly when `repo` is absent: it goes to GitHub, and this caller isn't told where. */
  unnamed?: true;
  /** Filed here by somebody, it syncs through their listing, and the repository would withhold it, by the rule the send holds it by. */
  withheld?: true;
  /** The flag is off: nothing goes until it is on again. */
  paused?: true;
}

const VISIBILITIES: readonly string[] = ["public", "internal", "private"];

/**
 * `access.github` for every write that answers `access`, read after the
 * write: nothing at all for a document with no marker, which then costs no
 * read, nor for one whose mapping is being removed or whose connection is
 * gone, since nothing goes from there. Otherwise it is there, so its presence
 * says the document goes to GitHub, and it is never empty. It asks nothing of
 * membership, since no write that answers `access` is open to somebody who
 * isn't a member: a publish, a fork and a template copy's first publish are
 * its owner's, and a move takes a role on it (`memberRole`). `repo` and
 * `visibility` follow `documentGithub`'s rule for the repository, and a caller
 * who can't read the mapping's root folder is told `unnamed: true` instead, as the first-publish
 * notice tells them "It also goes to GitHub." `visibility` is the
 * connection's, which the send decides by. `withheld` only for a document
 * that syncs through somebody's listing (`via`), the one the send holds back
 * from a repository that may not hold it (`d.placed`, `send.ts`), by its rule
 * (`sendWouldHold`, which reads the document's home folder only when that
 * decides); one stored in the synced folder is never withheld, since a
 * folder that may not be in its repository pauses the whole mapping
 * instead. `paused` while the flag is off.
 */
export async function accessGithub(ctx: Reader, data: DocumentData): Promise<AccessGithub | null> {
  const marker = markerOf(data);
  if (!marker) return null;
  const { conn, still, named } = await mappingOf(ctx, marker);
  if (!still || !conn) return null;
  // The send holds back only a document somebody else filed here, which syncs through their listing: its marker's `via`.
  const withheld = viaOf(data) !== null && (await sendWouldHold(ctx.db, conn, data)).withheld;
  const paused = githubSync() === "off";
  const visibility = typeof conn.visibility === "string" && VISIBILITIES.includes(conn.visibility) ? (conn.visibility as AccessGithub["visibility"]) : undefined;
  return {
    ...(named ? { repo: conn.repoFullName as string, ...(visibility ? { visibility } : {}) } : { unnamed: true as const }),
    ...(withheld ? { withheld: true as const } : {}),
    ...(paused ? { paused: true as const } : {}),
  };
}
