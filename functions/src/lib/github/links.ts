// SPDX-License-Identifier: Apache-2.0
// Where a relative link between synced pages goes for the person reading it: the other page in Bikeshed, or the file on GitHub (SPEC §27).

import type { DocumentData, DocumentSnapshot } from "firebase-admin/firestore";
import { canRead, canReadFolder, frozenForReader, isFrozen, isPurged, isUnpublished, type DocAclData, type FolderAclData } from "../acl";
import { addressOf, asDocId, docRef } from "../address";
import { safeBundleRelPath } from "../bundle";
import { safeSegment } from "../http";
import { linkProofFor } from "../linkgrant";
import { load, ManagementError, type ManagementContext } from "../management";
import { versionFiles, type ListingBucket, type VersionFile } from "../storage";
import { webBase } from "./client";
import { connectionRef } from "./lease";
import { markerOf } from "./marker";
import { mainPath, recordOf, recordShape } from "./send";

/**
 * Why the server decides
 * ----------------------
 * A Markdown page synced from GitHub links its neighbours as GitHub does, by
 * their paths in the repository: `../policies/travel.md#costs`. Bikeshed
 * serves each document at its own address and rewrites no link, so in the
 * reading frame such a link names a file no version holds. Only the server
 * knows which document is at a path, and whether this reader may open it.
 *
 * So the page asks, once per opening, about exactly the links it holds, and
 * gets back an address only for a document the reader can open now: a
 * member's, a public one, or an unlisted one whose key they hold. Any other
 * path inside the repository is the file on GitHub, the same answer whether
 * a document they may not read is there or nothing is, so the answer says
 * nothing of a document they can't read, neither its address nor its title.
 * A GitHub link names the repository, which Bikeshed shows only to whoever
 * can read the mapped folder (its marker names it), so nobody else gets one.
 * A link that leaves the repository, an absolute one, a fragment alone, one
 * into the document's own directory and one to a file its own version holds
 * are left as the author wrote them, so it opens Bikeshed's copy.
 */

/** The most hrefs one request asks about. */
export const LINKS_PER_REQUEST = 200;
/** The longest href asked about, in characters. */
export const HREF_MAX = 2048;
/** The most repository paths one request looks up, its targets and the directories above them: 34 queries at most. */
const CANDIDATES_MAX = 1000;
/** The most values Firestore takes in one `in` query. */
const IN_MAX = 30;
/** The most target documents read in one `getAll`. */
const READ_MAX = 100;
/** The longest string Firestore indexes, in UTF-8 bytes: a record's path past it can't be found, and a filter on one can fail the query. */
const INDEXED_MAX_BYTES = 1500;

/** A scheme, as a browser reads one at the start of an href: an absolute link. */
const SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;
/** What a decoded path segment may never hold: a control, or a separator a decoder produced. */
const BAD_SEGMENT = /[\u0000-\u001f\u007f/\\]/;

/** An href as a browser reads it: spaces and controls at either end dropped, and tabs and newlines anywhere. */
const cleaned = (href: string) => href.replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, "").replace(/[\t\n\r]/g, "");

/** A fragment, with what a URL can't hold raw escaped as a browser would: controls, the space, `"`, `<`, `>` and the backtick. */
const escapedFragment = (raw: string) =>
  raw.replace(/[\u0000-\u0020"<>`\u007f]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase().padStart(2, "0")}`);

/** A relative href's path segments, decoded, and its fragment; null for anything else. */
function relativeParts(href: string): { segments: string[]; fragment: string } | null {
  const s = cleaned(href);
  if (s === "" || s.startsWith("#") || s.startsWith("/") || s.includes("\\") || SCHEME.test(s)) return null;
  const hash = s.indexOf("#");
  const path = hash < 0 ? s : s.slice(0, hash);
  const fragment = hash < 0 ? "" : s.slice(hash + 1);
  // A query is GitHub's own business (`?plain=1`), and names no other page.
  if (path === "" || path.includes("?")) return null;
  const segments: string[] = [];
  for (const raw of path.split("/")) {
    let segment: string;
    try {
      segment = decodeURIComponent(raw);
    } catch {
      return null;
    }
    if (BAD_SEGMENT.test(segment)) return null;
    segments.push(segment);
  }
  return { segments, fragment: fragment === "" ? "" : `#${escapedFragment(fragment)}` };
}

/**
 * `segments` followed from the directory `from`, dot segments and all, as a
 * browser resolves them (`%2e%2e` is `..` once decoded). Null for a path that
 * climbs above the repository's root, or holds an empty segment anywhere but
 * at its end, where it names the directory itself.
 */
function walk(from: readonly string[], segments: readonly string[]): string[] | null {
  const at = [...from];
  for (let i = 0; i < segments.length; i++) {
    const segment = segments[i];
    if (segment === "") {
      if (i === segments.length - 1) break;
      return null;
    }
    if (segment === ".") continue;
    if (segment === "..") {
      if (at.length === 0) return null;
      at.pop();
      continue;
    }
    at.push(segment);
  }
  return at;
}

/**
 * Each relative href's path in the repository and its fragment, for the page
 * `entry` of the document whose record has it at `path`. A one-file
 * document's page links from its file's directory, wherever its version
 * keeps the page (a page that came from GitHub loose keeps it at its path
 * from the directory it shares with what it shows); a directory document's,
 * from its own place inside the directory. Absolute links, fragments alone,
 * queries, paths that leave the repository or name its root, for a directory
 * document paths inside its own directory, and the files `own` names beside
 * its page, which its version holds too, are left out. Pure.
 */
export function resolveHrefs(
  page: { path: string; directory: boolean; entry: string; own?: readonly string[] },
  hrefs: readonly string[],
): Map<string, { repoPath: string; fragment: string }> {
  const out = new Map<string, { repoPath: string; fragment: string }>();
  const own = page.path.split("/");
  if (page.path === "" || own.some((p) => p === "")) return out;
  const from = page.directory ? [...own, ...page.entry.split("/").slice(0, -1)] : own.slice(0, -1);
  for (const href of hrefs) {
    if (out.has(href)) continue;
    const parts = relativeParts(href);
    if (!parts) continue;
    const target = walk(from, parts.segments);
    if (!target || target.length === 0) continue;
    const repoPath = target.join("/");
    if (page.directory && (repoPath === page.path || repoPath.startsWith(`${page.path}/`))) continue;
    if (repoPath !== page.path && page.own?.includes(repoPath)) continue;
    out.set(href, { repoPath, fragment: parts.fragment });
  }
  return out;
}

/**
 * Each of a version's files at the repository path its page's links name it by, as the record lays the version out: a directory
 * document's inside its directory, `at`; a loose page's beneath the directory its version's root sits at, `base`; and for any other
 * one-file document, whose record holds only its page until a pass lays its version out as a directory, from the page's own
 * directory, as the page `entry` links to it. One its link would climb above the repository's root is none. Pure.
 */
export function ownFiles(page: { at: string; directory: boolean; base?: string; entry: string }, rels: readonly string[]): string[] {
  const split = (p: string) => p.split("/").filter((s) => s !== "");
  if (page.directory) return rels.map((rel) => [...split(page.at), ...split(rel)].join("/"));
  if (page.base !== undefined) return rels.map((rel) => [...split(page.base!), ...split(rel)].join("/"));
  // The page's directory in its version stands at its file's directory on GitHub: a file elsewhere in the version is reached by the
  // same steps from there, up out of the page's directory, then down to it.
  const from = split(page.at).slice(0, -1);
  const pageDir = split(page.entry).slice(0, -1);
  const out: string[] = [];
  for (const rel of rels) {
    const parts = split(rel);
    let common = 0;
    while (common < pageDir.length && common < parts.length - 1 && pageDir[common] === parts[common]) common++;
    const reached = walk(from, [...pageDir.slice(common).map(() => ".."), ...parts.slice(common)]);
    if (reached && reached.length > 0) out.push(reached.join("/"));
  }
  return out;
}

/** The hrefs asked about, each a string of at most `HREF_MAX` characters, at most `LINKS_PER_REQUEST` of them; a 400 otherwise. */
function askedHrefs(hrefs: unknown): string[] {
  if (!Array.isArray(hrefs)) throw new ManagementError(400, "hrefs must be a list of the page's links");
  if (hrefs.length > LINKS_PER_REQUEST) throw new ManagementError(400, `at most ${LINKS_PER_REQUEST} hrefs at a time`);
  for (const href of hrefs) {
    if (typeof href !== "string" || href.length > HREF_MAX) throw new ManagementError(400, `each href must be text of at most ${HREF_MAX} characters`);
  }
  return [...new Set(hrefs as string[])];
}

/** The server's GitHub website when it is an http or https address, without a trailing slash; null for anything else. */
export function httpWeb(): string | null {
  const web = webBase();
  try {
    const url = new URL(web);
    return url.protocol === "http:" || url.protocol === "https:" ? web.replace(/\/+$/, "") : null;
  } catch {
    return null;
  }
}

/** `{web}/{repo}/{form}/{branch}/{path}`, each segment encoded and the branch's slashes kept, as the app's `githubUrl` builds it. */
export const githubUrl = (web: string, repo: string, branch: string, path: string, form: "blob" | "tree") => {
  const parts = (s: string) => s.split("/").filter((p) => p !== "").map(encodeURIComponent).join("/");
  return `${web}/${parts(repo)}/${form}/${parts(branch)}/${parts(path)}`;
};

/** A file's page on GitHub: `{web}/{repo}/blob/{branch}/{path}`. */
const blobUrl = (web: string, repo: string, branch: string, path: string) => githubUrl(web, repo, branch, path, "blob");

/** Every path a link to `repoPath` could be a document at, deepest first: the path, then each directory above it. */
function candidatesOf(repoPath: string): string[] {
  const parts = repoPath.split("/");
  return parts.map((_, i) => parts.slice(0, parts.length - i).join("/"));
}

/** A document a link may open: live, still this connection's, and one the caller can read now. */
async function opens(ctx: ManagementContext, snap: DocumentSnapshot, conn: string, nowMs: number): Promise<boolean> {
  const data = snap.data();
  if (!snap.exists || !data) return false;
  if (isPurged(data) || isUnpublished(data) || isFrozen(data as DocAclData, nowMs)) return false;
  if (markerOf(data)?.conn !== conn) return false;
  return canRead(data as DocAclData, ctx.caller, await linkProofFor(snap.ref, data as DocAclData, ctx.caller, null));
}

/**
 * `links`: for the page `entry` of a synced document the caller can read,
 * where each of `hrefs` goes, holding only those it resolved. A target the
 * caller can open is `/d/<address>` and the link's fragment; any other path
 * inside the repository is GitHub's blob link on the branch, for a caller who
 * can read the mapped folder. 404 for a document the caller can't read or one
 * with no marker, the same either way; 400 for hrefs or an entry out of
 * bounds. Reads only. `bucket` lists a version stored before its files were
 * stored once per document; a listing that fails leaves out that version's
 * files, as a version with none would, rather than the whole answer.
 */
export async function linkTargets(ctx: ManagementContext, docId: unknown, entry: unknown, hrefs: unknown, bucket: () => ListingBucket): Promise<Record<string, string>> {
  const asked = askedHrefs(hrefs);
  const page = typeof entry === "string" ? safeBundleRelPath(entry) : null;
  if (page === null) throw new ManagementError(400, "entry must be a page's path inside its version");
  const notFound = () => new ManagementError(404, "not found");
  let loaded: Awaited<ReturnType<typeof load<"document">>>;
  try {
    loaded = await load(ctx, "document", typeof docId === "string" ? docId : "", false);
  } catch (error) {
    if (error instanceof ManagementError) throw notFound();
    throw error;
  }
  if (frozenForReader(loaded.data as DocAclData, ctx.caller)) throw notFound();
  const marker = markerOf(loaded.data);
  if (!marker) throw notFound();

  const connRef = connectionRef(ctx.db, marker.conn);
  const items = connRef.collection("items");
  // Its current version's record comes in the same read: its files are what the page's own links may name (`ownFiles`).
  const current = typeof loaded.data.currentVersion === "string" && safeSegment(loaded.data.currentVersion) ? loaded.data.currentVersion : null;
  const [own, connSnap, rootSnap, versionSnap] = await ctx.db.getAll(
    items.doc(loaded.id),
    connRef,
    ctx.db.collection("folders").doc(marker.root),
    ...(current !== null ? [docRef(ctx.db, loaded.id).collection("versions").doc(current)] : []),
  );
  const record = recordOf(own.data());
  const shape = recordShape(record ?? undefined);
  if (!record || !shape) return {};
  const at = record.path ?? mainPath(Object.keys(record.paths));
  // What its own version holds beside its page: what its record agreed, a loose page's pictures, those it writes and the copies it
  // keeps of others' (lib/github/shown.ts), and every other file of its current version, one not sent yet, too large for GitHub or
  // left alone by .bikeshedignore included. A link to one opens Bikeshed's copy, as before links were resolved, never GitHub's, which
  // may not have it yet, or ever, and which a reader of a private repository's folder may not be able to open. The page itself, and
  // its rendering, are its own path, which a link still resolves to.
  const version = current !== null && versionSnap?.exists ? versionSnap.data() : undefined;
  let files: VersionFile[] = [];
  if (version) {
    try {
      files = await versionFiles(loaded.id, current!, version, { getFiles: (q) => bucket().getFiles(q) });
    } catch {
      // Storage couldn't list them: its record's files still count, and a link to one only the version holds goes to GitHub.
      console.warn(`[github] links: the current version's files can't be listed, ${loaded.id}`);
    }
  }
  const beside = files.map((f) => f.rel).filter((rel) => rel !== version?.entry && rel !== version?.sourceEntry);
  const held = [...Object.keys(record.paths), ...Object.keys(record.shown?.copies ?? {}), ...ownFiles({ at, directory: shape === "directory", base: record.shown?.base, entry: page }, beside)];
  const resolved = resolveHrefs({ path: at, directory: shape === "directory", entry: page, own: held }, asked);
  if (resolved.size === 0) return {};

  // Every path looked up, within the budget; a link whose paths don't all fit is not looked up, and goes to GitHub. A path longer
  // than Firestore indexes is looked up nowhere, so it reads as one with nothing there, and can't fail the query for the rest.
  const lookups = new Set<string>();
  const searched = new Map<string, string[]>();
  for (const [href, target] of resolved) {
    const candidates = candidatesOf(target.repoPath).filter((c) => Buffer.byteLength(c, "utf8") <= INDEXED_MAX_BYTES);
    const fresh = candidates.filter((c) => !lookups.has(c));
    if (lookups.size + fresh.length > CANDIDATES_MAX) continue;
    for (const c of fresh) lookups.add(c);
    searched.set(href, candidates);
  }
  const chunks: string[][] = [];
  const all = [...lookups];
  for (let i = 0; i < all.length; i += IN_MAX) chunks.push(all.slice(i, i + IN_MAX));
  const atPath = new Map<string, { id: string; directory: boolean }[]>();
  for (let i = 0; i < chunks.length; i += 10) {
    const got = await Promise.all(chunks.slice(i, i + 10).map((chunk) => items.where("path", "in", chunk).get()));
    for (const snap of got) {
      for (const d of snap.docs) {
        const rec = recordOf(d.data());
        const recShape = recordShape(rec ?? undefined);
        if (!rec || !recShape || typeof rec.path !== "string") continue;
        atPath.set(rec.path, [...(atPath.get(rec.path) ?? []), { id: d.id, directory: recShape === "directory" }]);
      }
    }
  }

  // Each path's records, deepest first: the file itself, then each directory document it is inside. The link goes to the deepest
  // one the caller can open (below), so a record they can't is passed over as though it weren't there.
  const levels = new Map<string, string[][]>();
  for (const [href, candidates] of searched) {
    levels.set(href, candidates.map((c) => {
      const exact = c === resolved.get(href)!.repoPath;
      return (atPath.get(c) ?? []).filter((h) => exact || h.directory).map((h) => h.id).sort();
    }));
  }
  const ids = [...new Set([...levels.values()].flat(2))];
  const readable = new Map<string, DocumentData>();
  const nowMs = Date.now();
  for (let i = 0; i < ids.length; i += READ_MAX) {
    const snaps = await ctx.db.getAll(...ids.slice(i, i + READ_MAX).map((id) => docRef(ctx.db, asDocId(id))));
    for (const snap of snaps) {
      if (await opens(ctx, snap, marker.conn, nowMs)) readable.set(snap.id, snap.data()!);
    }
  }

  const conn = connSnap.data();
  const root = rootSnap.data();
  const web = httpWeb();
  const repo = conn?.repoFullName;
  const branch = conn?.branch;
  const github =
    web !== null && typeof repo === "string" && repo !== "" && typeof branch === "string" && branch !== "" && root !== undefined &&
    canReadFolder(root as FolderAclData, ctx.caller.uid, ctx.caller.emailLower)
      ? { web, repo, branch }
      : null;

  const out = new Map<string, string>();
  for (const [href, target] of resolved) {
    let id: string | undefined;
    for (const level of levels.get(href) ?? []) {
      id = level.find((c) => readable.has(c));
      if (id !== undefined) break;
    }
    if (id !== undefined) out.set(href, `/d/${encodeURIComponent(addressOf(asDocId(id), readable.get(id)))}${target.fragment}`);
    else if (github) out.set(href, `${blobUrl(github.web, github.repo, github.branch, target.repoPath)}${target.fragment}`);
  }
  // Own properties whatever an href is called, `__proto__` included.
  return Object.fromEntries(out);
}
