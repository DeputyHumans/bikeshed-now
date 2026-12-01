// SPDX-License-Identifier: Apache-2.0
// What templates and design systems a person can start from: theirs, shared with them, used before, and the platform folders' (SPEC §26).

import { recentDesignIds } from "./recent-designs";
import * as admin from "firebase-admin";
import { isTrashed, isUnpublished, type DocAclData } from "./acl";
import type { Principal } from "./auth";
import { filedIn } from "./audience";
import { kindOf } from "./folders";
import { loadReadAccess } from "./reach";
import { isSuperadmin, listPlatform, type PlatformFolder } from "./platform";
import { readThumb, type DocThumb } from "./thumbs";
import { readSwatch, type DesignSwatch } from "./design/vocabulary";
import { meetsFacets, readFacets, type DesignFacets } from "./design/facets";
import { NO_PROOF } from "./acl";
import { addressOf, asDocId, docRef, docUrl } from "./address";

type Db = admin.firestore.Firestore;
type Kind = "template" | "design";

export interface CatalogueItem {
  id: string;
  /** Where it is reached now, its id unless its owner gave it another (SPEC §4); a built-in keeps its id. */
  address: string;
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
  /** A design's ground, hue, type and energy, as its version derived them (§25). */
  facets?: DesignFacets;
  /** What a design's Purpose block says it is for. */
  purpose?: string;
  updatedAt: string | null;
}

export interface Catalogue {
  yours: CatalogueItem[];
  shared: CatalogueItem[];
  usedBefore: CatalogueItem[];
  /** The designs the caller applied last, newest first, at most RECENT_DESIGNS, while they may still read them (§25). */
  recent: CatalogueItem[];
  /** What the platform folders hold that the caller may read (§26). */
  builtIn: CatalogueItem[];
  /** The platform folders the caller may see, root first, of the kinds asked for. */
  folders: PlatformFolder[];
  /** The caller is a superadmin, who keeps the platform folders. */
  maintains: boolean;
}

/**
 * At most this many in each list of a whole answer; a person with more finds
 * the rest by `query`, or pages one list, whose count and pages cover all of it.
 */
export const CATALOGUE_LIMIT = 50;

/**
 * What the platform folders hold is listed whole, up to this: the app draws
 * the Built in folders from it, so a cut would hide a built-in from everyone
 * but the superadmins, silently. `query` still narrows it.
 */
export const PLATFORM_LIMIT = 500;

/** A page of one source, for a picker that scrolls through hundreds. */
export const PAGE_SIZE = 25;

const iso = (t: unknown) => (t && typeof (t as admin.firestore.Timestamp).toDate === "function" ? (t as admin.firestore.Timestamp).toDate().toISOString() : null);

/** Every word of the query appears in the title, the description, the folder or a design's Purpose, in any case. */
export function matches(item: Pick<CatalogueItem, "title" | "description" | "folder"> & { purpose?: string }, query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const hay = `${item.title} ${item.description ?? ""} ${item.folder ?? ""} ${item.purpose ?? ""}`.toLowerCase();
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
  opts: { kinds?: Kind[]; query?: string; facets?: Partial<DesignFacets>; whole?: boolean } = {},
): Promise<Catalogue> {
  const kinds = opts.kinds ?? ["template", "design"];
  const query = (opts.query ?? "").trim().slice(0, 200);
  const facetFilter = opts.facets ?? {};
  const wanted = (i: CatalogueItem) => matches(i, query) && (i.kind !== "design" || meetsFacets(i.facets, facetFilter));
  const keep = (snap: admin.firestore.DocumentSnapshot) => {
    const d = snap.data();
    return !!d && (kinds as string[]).includes(kindOf(d)) && !isTrashed(d) && !isUnpublished(d);
  };

  // Signed out, only what anyone may read: the answer is cached for everybody.
  const platform = await listPlatform(db, caller, async (d) => (await loadReadAccess(db, d, caller, NO_PROOF)) !== null);
  const builtIn = platform.items.filter(keep);

  let own: admin.firestore.DocumentSnapshot[] = [];
  let used: admin.firestore.DocumentSnapshot[] = [];
  let recent: admin.firestore.DocumentSnapshot[] = [];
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
    const got = fresh.length ? await db.getAll(...fresh.map((id) => docRef(db, asDocId(id)))) : [];
    // Kept only while the caller can still read it, as Used before promises.
    for (const s of got) {
      if (!keep(s)) continue;
      if (await loadReadAccess(db, s.data() as DocAclData, caller, NO_PROOF)) used.push(s);
    }
    // Recent keeps its own order, newest first, and only what the caller may still read.
    if ((kinds as string[]).includes("design")) {
      const recentIds = recentDesignIds(account?.recentDesigns);
      const known = new Map([...own, ...builtIn].map((s) => [s.id, s]));
      const missing = recentIds.filter((id) => !known.has(id));
      const loaded = missing.length ? await db.getAll(...missing.map((id) => docRef(db, asDocId(id)))) : [];
      for (const s of loaded) if (keep(s) && kindOf(s.data()) === "design" && (await loadReadAccess(db, s.data() as DocAclData, caller, NO_PROOF))) known.set(s.id, s);
      recent = recentIds.map((id) => known.get(id)).filter((s): s is admin.firestore.DocumentSnapshot => !!s && kindOf(s.data()) === "design");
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
    const facets = kind === "design" ? readFacets(d.latest?.facets) : null;
    const purpose = kind === "design" && typeof d.latest?.purpose === "string" ? d.latest.purpose.slice(0, 300) : null;
    return {
      id: s.id,
      address: addressOf(asDocId(s.id), d),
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
      ...(facets ? { facets } : {}),
      ...(purpose ? { purpose } : {}),
      updatedAt: iso(d.updatedAt),
    };
  };
  const section = (snaps: admin.firestore.DocumentSnapshot[], folderOf: (s: admin.firestore.DocumentSnapshot) => string | null) =>
    snaps
      .map((s) => item(s, folderOf(s)))
      .filter(wanted)
      .sort((a, b) => (a.folder ?? "").localeCompare(b.folder ?? "") || a.title.localeCompare(b.title));
  const folderPath = (s: admin.firestore.DocumentSnapshot) => {
    const id = s.data()?.folderId;
    return typeof id === "string" && id ? paths.get(id)?.path ?? "…" : null;
  };
  const builtInFolder = new Map(builtIn.map((s) => [s.id, s.data()?.folderId]));
  const all: Catalogue = {
    yours: section(own.filter((s) => s.data()?.ownerEmail === me), folderPath),
    shared: section(own.filter((s) => s.data()?.ownerEmail !== me), folderPath),
    usedBefore: section(used, () => null),
    recent: recent.map((s) => item(s, platform.paths.get(String(s.data()?.folderId)) ?? folderPath(s))).filter(wanted),
    builtIn: section(builtIn, (s) => platform.paths.get(String(s.data()?.folderId)) ?? null).map((i) => {
      const folderId = builtInFolder.get(i.id);
      return typeof folderId === "string" ? { ...i, folderId } : i;
    }),
    folders: platform.folders.filter((f) => (kinds as string[]).includes(f.kind)),
    maintains: isSuperadmin(caller?.emailLower),
  };
  return opts.whole ? all : capCatalogue(all);
}

/**
 * A whole answer's lists, cut to CATALOGUE_LIMIT, Built in to PLATFORM_LIMIT.
 * Each list is already in its order, so what is cut is the end of it; what a
 * source counts and pages is the catalogue before the cut (`whole: true`).
 */
export function capCatalogue(c: Catalogue): Catalogue {
  return {
    ...c,
    yours: c.yours.slice(0, CATALOGUE_LIMIT),
    shared: c.shared.slice(0, CATALOGUE_LIMIT),
    usedBefore: c.usedBefore.slice(0, CATALOGUE_LIMIT),
    builtIn: c.builtIn.slice(0, PLATFORM_LIMIT),
  };
}

/** Where a picker reads from: Recent, Your team (shared with the caller), Yours, all of Built in, or one platform folder and those under it. */
export type Source = "recent" | "team" | "yours" | "builtin" | "all" | `builtin:${string}`;

export function readSource(raw: unknown): Source | null {
  const s = typeof raw === "string" ? raw : "";
  if (s === "recent" || s === "team" || s === "yours" || s === "builtin" || s === "all") return s;
  return /^builtin:[A-Za-z0-9_-]{1,128}$/.test(s) ? (s as Source) : null;
}

export interface SourceCounts {
  recent: number;
  team: number;
  yours: number;
  builtIn: number;
  /** Each platform folder's count, those under it included. */
  folders: Record<string, number>;
}

/** The items of one platform folder and every folder under it. */
function inFolder(c: Catalogue, folderId: string): CatalogueItem[] {
  const under = new Set(c.folders.filter((f) => f.folderId === folderId || f.ancestors.includes(folderId)).map((f) => f.folderId));
  return c.builtIn.filter((i) => i.folderId !== undefined && under.has(i.folderId));
}

/** Everything the caller may pick from, each once: theirs, then the team's, then what is built in. */
function everything(c: Catalogue): CatalogueItem[] {
  const seen = new Set<string>();
  return [...c.yours, ...c.shared, ...c.builtIn].filter((i) => !seen.has(i.id) && seen.add(i.id));
}

/** How many each source holds, under the same query and facets as the items: of a whole catalogue, every one. */
export function sourceCounts(c: Catalogue): SourceCounts {
  const folders: Record<string, number> = {};
  for (const f of c.folders) folders[f.folderId] = inFolder(c, f.folderId).length;
  return { recent: c.recent.length, team: c.shared.length, yours: c.yours.length, builtIn: c.builtIn.length, folders };
}

/**
 * One page of one source: PAGE_SIZE items from the cursor, the next cursor
 * while more remain, and the total. The cursor is the offset, as a decimal
 * string, so a stale one simply starts further on. Given a whole catalogue
 * (`whole: true`), the pages reach the end of the source.
 */
export function pageCatalogue(c: Catalogue, source: Source, cursor: unknown): { items: CatalogueItem[]; next: string | null; total: number } {
  const list =
    source === "recent" ? c.recent
    : source === "team" ? c.shared
    : source === "yours" ? c.yours
    : source === "builtin" ? c.builtIn
    : source === "all" ? everything(c)
    : inFolder(c, source.slice("builtin:".length));
  const at = typeof cursor === "string" && /^\d{1,6}$/.test(cursor) ? Number(cursor) : 0;
  const items = list.slice(at, at + PAGE_SIZE);
  return { items, next: at + PAGE_SIZE < list.length ? String(at + PAGE_SIZE) : null, total: list.length };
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
      lines.push(`- [${i.title}](${docUrl(origin, i)}.md) \`${i.id}\`${i.description ? `: ${i.description}` : ""}`);
    }
    lines.push("");
  }
  return `${lines.join("\n").trimEnd()}\n`;
}
