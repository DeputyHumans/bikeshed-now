// SPDX-License-Identifier: Apache-2.0
// What templates and design systems a person can start from: theirs, shared with them, used before, and the platform folders' (SPEC §26).

import * as admin from "firebase-admin";
import { isTrashed, isUnpublished, type DocAclData } from "./acl";
import type { Principal } from "./auth";
import { filedIn } from "./audience";
import { kindOf } from "./folders";
import { loadReadAccess } from "./reach";
import { isSuperadmin, listPlatform, type PlatformFolder } from "./platform";
import { readThumb, type DocThumb } from "./thumbs";
import { readSwatch, type DesignSwatch } from "./design/vocabulary";
import { NO_PROOF } from "./acl";

type Db = admin.firestore.Firestore;
type Kind = "template" | "design";

export interface CatalogueItem {
  id: string;
  title: string;
  kind: Kind;
  description: string | null;
  /** Its folder's path, as the caller may name it: "Built in ▸ Career" for a platform folder's. */
  folder: string | null;
  /** The platform folder it is filed in, for what is listed under Built in. */
  folderId?: string;
  /** The caller owns it. A catalogue names nobody: an owner's address is not the reader's to learn. */
  mine: boolean;
  /** A template's own design, the one a document made from it wears unless one is chosen or its folder has one. */
  design?: { id: string; title: string } | null;
  format?: "html" | "markdown";
  /** The version a reader is shown, so whether its cover is current is read off this listing alone (scripts/capture-covers.mjs). */
  version: string | null;
  /** Its stored cover, when it has one, as `docs/{docId}.thumb` holds it. */
  thumb?: DocThumb;
  /** A design's five colours and heading family, from its summary, so a picker draws it loading nothing (§25). */
  swatch?: DesignSwatch;
  updatedAt: string | null;
}

export interface Catalogue {
  yours: CatalogueItem[];
  shared: CatalogueItem[];
  usedBefore: CatalogueItem[];
  /** What the platform folders hold that the caller may read (§26). */
  builtIn: CatalogueItem[];
  /** The platform folders the caller may see, root first, of the kinds asked for. */
  folders: PlatformFolder[];
  /** The caller is a superadmin, who keeps the platform folders. */
  maintains: boolean;
}

/** At most this many in each list; a person with more narrows them with `query`. */
export const CATALOGUE_LIMIT = 50;

/**
 * What the platform folders hold is listed whole, up to this: the app draws
 * the Built in folders from it, so a cut would hide a built-in from everyone
 * but the superadmins, silently. `query` still narrows it.
 */
export const PLATFORM_LIMIT = 500;

const iso = (t: unknown) => (t && typeof (t as admin.firestore.Timestamp).toDate === "function" ? (t as admin.firestore.Timestamp).toDate().toISOString() : null);

/** Every word of the query appears in the title, the description or the folder, in any case. */
export function matches(item: Pick<CatalogueItem, "title" | "description" | "folder">, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${item.title} ${item.description ?? ""} ${item.folder ?? ""}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

/**
 * The lists an agent picks from and the gallery shows (§26). Signed out, or
 * for the landing, only what is built in. A stranger's public template is
 * never listed: it is found by its link, and then kept under Used before.
 */
export async function listCatalogue(
  db: Db,
  caller: Principal | null,
  opts: { kinds?: Kind[]; query?: string } = {},
): Promise<Catalogue> {
  const kinds = opts.kinds ?? ["template", "design"];
  const query = (opts.query ?? "").trim().slice(0, 200);
  const keep = (snap: admin.firestore.DocumentSnapshot) => {
    const d = snap.data();
    return !!d && (kinds as string[]).includes(kindOf(d)) && !isTrashed(d) && !isUnpublished(d);
  };

  // Signed out, only what anyone may read: the answer is cached for everybody.
  const platform = await listPlatform(db, caller, async (d) => (await loadReadAccess(db, d, caller, NO_PROOF)) !== null);
  const builtIn = platform.items.filter(keep);

  let own: admin.firestore.DocumentSnapshot[] = [];
  let used: admin.firestore.DocumentSnapshot[] = [];
  if (caller) {
    const mine = await Promise.all(
      kinds.map((k) => db.collection("docs").where("members", "array-contains", caller.emailLower).where("kind", "==", k).get()),
    );
    // A built-in is listed once, under Built in, even to the keeper who owns it (§26).
    const builtInIds = new Set(builtIn.map((s) => s.id));
    own = mine.flatMap((q) => q.docs).filter((s) => keep(s) && !builtInIds.has(s.id));
    const account = (await db.collection("users").doc(caller.uid).get()).data();
    const ids = Array.isArray(account?.templatesUsed) ? (account.templatesUsed as unknown[]).filter((x): x is string => typeof x === "string").slice(-CATALOGUE_LIMIT) : [];
    const seen = new Set([...own, ...builtIn].map((s) => s.id));
    const fresh = ids.filter((id) => !seen.has(id));
    const got = fresh.length ? await db.getAll(...fresh.map((id) => db.collection("docs").doc(id))) : [];
    // Kept only while the caller can still read it, as Used before promises.
    for (const s of got) {
      if (!keep(s)) continue;
      if (await loadReadAccess(db, s.data() as DocAclData, caller, NO_PROOF)) used.push(s);
    }
  }

  const paths = caller ? await filedIn(db, caller, own.map((s) => s.data()?.folderId)) : new Map<string, { path: string }>();
  const designs = await bindingDesigns(db, [...own, ...used, ...builtIn].filter((s) => kindOf(s.data()) === "template").map((s) => s.id));
  const me = caller?.emailLower;
  const item = (s: admin.firestore.DocumentSnapshot, folder: string | null): CatalogueItem => {
    const d = s.data() ?? {};
    const kind = kindOf(d) as Kind;
    const cover = readThumb(d.thumb);
    const swatch = kind === "design" ? readSwatch(d.latest?.swatch) : null;
    return {
      id: s.id,
      title: String(d.title ?? s.id),
      kind,
      description: typeof d.latest?.description === "string" ? d.latest.description : null,
      folder,
      mine: me !== undefined && d.ownerEmail === me,
      ...(kind === "template" ? { design: designs.get(s.id) ?? null } : {}),
      version: typeof d.currentVersion === "string" ? d.currentVersion : null,
      // Its stored cover, which /thumb serves to whoever may read the item.
      ...(cover ? { thumb: cover } : {}),
      ...(swatch ? { swatch } : {}),
      updatedAt: iso(d.updatedAt),
    };
  };
  const section = (snaps: admin.firestore.DocumentSnapshot[], folderOf: (s: admin.firestore.DocumentSnapshot) => string | null, limit = CATALOGUE_LIMIT) =>
    snaps
      .map((s) => item(s, folderOf(s)))
      .filter((i) => matches(i, query))
      .sort((a, b) => (a.folder ?? "").localeCompare(b.folder ?? "") || a.title.localeCompare(b.title))
      .slice(0, limit);
  const folderPath = (s: admin.firestore.DocumentSnapshot) => {
    const id = s.data()?.folderId;
    return typeof id === "string" && id ? paths.get(id)?.path ?? "…" : null;
  };
  return {
    yours: section(own.filter((s) => s.data()?.ownerEmail === me), folderPath),
    shared: section(own.filter((s) => s.data()?.ownerEmail !== me), folderPath),
    usedBefore: section(used, () => null),
    builtIn: section(builtIn, (s) => platform.paths.get(String(s.data()?.folderId)) ?? null, PLATFORM_LIMIT).map((i) => {
      const folderId = builtIn.find((s) => s.id === i.id)?.data()?.folderId;
      return typeof folderId === "string" ? { ...i, folderId } : i;
    }),
    folders: platform.folders.filter((f) => (kinds as string[]).includes(f.kind)),
    maintains: isSuperadmin(caller?.emailLower),
  };
}

/** Each template's own design, as its binding names it. */
async function bindingDesigns(db: Db, ids: string[]): Promise<Map<string, { id: string; title: string }>> {
  const out = new Map<string, { id: string; title: string }>();
  if (!ids.length) return out;
  const snaps = await db.getAll(...ids.map((id) => db.collection("bindings").doc(id)));
  for (const s of snaps) {
    const d = s.data()?.design as { id?: unknown; title?: unknown } | undefined;
    if (typeof d?.id === "string") out.set(s.id, { id: d.id, title: String(d.title ?? d.id) });
  }
  return out;
}

/** What the public platform folders hold, as Markdown, for an agent with no connection yet (`/templates.md`). */
export function catalogueMarkdown(origin: string, builtIn: readonly CatalogueItem[]): string {
  const lines = [
    "# Templates and design systems",
    "",
    `The built-in catalogue at ${origin}. Read a template's brief at its address with .md on the end; use one with publish_document's \`template\`, or \`bikeshed publish --template <id>\`. Your person's own and shared templates come from list_templates once you are connected (${origin}/llms.txt says how).`,
    "",
  ];
  for (const kind of ["template", "design"] as const) {
    const list = builtIn.filter((i) => i.kind === kind);
    if (!list.length) continue;
    lines.push(`## ${kind === "template" ? "Templates" : "Design systems"}`, "");
    let folder: string | null | undefined;
    for (const i of list) {
      if (i.folder !== folder) {
        folder = i.folder;
        if (folder) lines.push(`### ${folder}`, "");
      }
      lines.push(`- [${i.title}](${origin}/d/${i.id}.md) \`${i.id}\`${i.description ? `: ${i.description}` : ""}`);
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
