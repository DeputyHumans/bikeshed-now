// SPDX-License-Identifier: Apache-2.0
// Templates and design systems from the browser: the catalogue, using a template, copying as one, and the words for which design applies (SPEC §25, §26).

import { get, post } from "./api";
import { breadcrumbFor } from "./workspace/tree";
import { liveReach } from "./visibility";
import { audienceSentence, disconnecting, gitHubAudience } from "./workspace/sync";
import type { DocThumb, FolderMeta } from "./types";

/**
 * Everything here asks the server or is a pure function of what it answered:
 * which templates a person can start from is decided by `GET /template`
 * (`lib/catalogue.ts`), and which design a new document wears by
 * `resolveDesign`. The words for the second are here, so the Use panel and
 * Details say the same thing.
 */

export interface CatalogueItem {
  id: string;
  title: string;
  kind: "template" | "design";
  description: string | null;
  /** The caller's path to it: "Built in ▸ Career" for what a platform folder holds. */
  folder: string | null;
  /** The platform folder it is filed in, on what is listed under Built in. */
  folderId?: string;
  /** The caller owns it. */
  mine: boolean;
  /** A template's own design. */
  design?: { id: string; title: string } | null;
  /** How a template is written: an HTML page or Markdown. */
  format?: "html" | "markdown";
  updatedAt: string | null;
  /** Its stored cover, when the answer carries one. */
  thumb?: DocThumb;
  /**
   * A design's colours, primary, secondary, tertiary, surface and on-surface,
   * as `#rrggbb`, and its heading family: kept on its record at publish, so a
   * picker draws it without loading anything (SPEC §25).
   */
  swatch?: { colors: string[]; font: string | null };
  /** A design's ground, hue, type and energy, derived from its tokens when it was published (SPEC §25). */
  facets?: DesignFacets;
  /** What a design's Purpose block says it is for. */
  purpose?: string;
  /** The version a reader is shown: a design's stylesheet is at /content/{id}/{version}/_design/design.css. */
  version?: string | null;
}

/** What a picker narrows designs by; the server derives them, nobody types them in. */
export interface DesignFacets {
  ground: "light" | "dark";
  hue: "red" | "orange" | "yellow" | "green" | "teal" | "blue" | "violet" | "pink" | "neutral";
  type: "serif" | "sans" | "mono" | "display";
  energy: "calm" | "lively" | "loud";
}

/**
 * A platform folder as the catalogue lists it to anybody it opens to: never
 * its grants, members or key, which stay on the server (SPEC §26).
 */
export interface PlatformFolder {
  folderId: string;
  name: string;
  parentId: string | null;
  kind: "template" | "design";
  /** Root first, as stored. */
  ancestors: string[];
  /** On a platform root alone. */
  platform?: true;
}

export interface Catalogue {
  yours: CatalogueItem[];
  shared: CatalogueItem[];
  usedBefore: CatalogueItem[];
  /** The designs the caller applied last, newest first. */
  recent: CatalogueItem[];
  /** What the platform folders the caller may see hold. */
  builtIn: CatalogueItem[];
  /** Those folders, root first. */
  folders: PlatformFolder[];
  /** The caller is a superadmin, who keeps them as their owners keep any folder. */
  maintains: boolean;
  /**
   * How many each list holds in all, signed in. A list is cut at 50 (Built
   * in at 500), so a list shorter here than its count was cut, and the rest
   * of it is a page away (`fetchDesignPage`).
   */
  sources?: SourceCounts;
}

/** How many designs each list holds under a search and facets: Recent, Your team, Yours, Built in and each of its folders. */
export interface SourceCounts {
  recent: number;
  team: number;
  yours: number;
  builtIn: number;
  /** Each platform folder's, those under it included. */
  folders: Record<string, number>;
}

/** One page of one list, as `GET /template?source=` answers it (SPEC §25 "Choosing one among hundreds"). */
export interface CataloguePage {
  items: CatalogueItem[];
  /** The cursor of the next page, or null at the end of the list. */
  next: string | null;
  /** How many the list holds under the search and facets. */
  total: number;
  sources: SourceCounts;
}

export const NO_CATALOGUE: Catalogue = { yours: [], shared: [], usedBefore: [], recent: [], builtIn: [], folders: [], maintains: false };

/**
 * One space's catalogue, or both spaces' when given none. Signed out the
 * server answers the platform folders and what they hold alone, and the rest
 * are empty here.
 */
export async function fetchCatalogue(space: "templates" | "designs" | null, q = ""): Promise<Catalogue> {
  const query: Record<string, string> = {};
  if (space) query.space = space;
  if (q) query.q = q;
  const got = await get<Partial<Catalogue>>("/template", query);
  return {
    yours: got.yours ?? [],
    shared: got.shared ?? [],
    usedBefore: got.usedBefore ?? [],
    recent: got.recent ?? [],
    builtIn: got.builtIn ?? [],
    folders: got.folders ?? [],
    maintains: got.maintains === true,
    ...(got.sources && typeof got.sources === "object" ? { sources: got.sources } : {}),
  };
}

/**
 * One page of one list of designs: `source` is `recent`, `team`, `yours`,
 * `builtin`, `builtin:<folderId>` or `all`; `q` the words a design must hold,
 * `facets` as the server reads them ("ground:dark,type:serif"), and `cursor`
 * where to start. The server counts and pages the whole list, past what a
 * catalogue carries of it.
 */
export function fetchDesignPage(args: { source: string; q: string; facets: string; cursor: string }): Promise<CataloguePage> {
  return fetchCataloguePage("designs", args);
}

/** The same, for either space: templates are paged and searched as designs are, and have no facets. */
export function fetchCataloguePage(space: "templates" | "designs", args: { source: string; q: string; facets: string; cursor: string }): Promise<CataloguePage> {
  return get<CataloguePage>("/template", {
    space,
    source: args.source,
    ...(args.q ? { q: args.q } : {}),
    ...(args.facets ? { facets: args.facets } : {}),
    cursor: args.cursor,
  });
}

/** Every item the catalogue lists, once each, for finding one by id. */
export function catalogueItems(c: Catalogue): CatalogueItem[] {
  return [...c.yours, ...c.shared, ...c.usedBefore, ...(c.recent ?? []), ...c.builtIn];
}

/**
 * The four the landing offers, in this order: billing a client, winning one,
 * raising money, and an agent's work reviewed by people. By id, the slug each
 * has in `content/templates/`, so a superadmin renaming one in its folder
 * does not take it off the landing.
 */
export const LANDING_TEMPLATES = [
  "template-invoice",
  "template-client-proposal",
  "template-pitch-deck",
  "template-agent-work-report",
] as const;

export function landingPicks(builtIn: readonly CatalogueItem[]): CatalogueItem[] {
  return LANDING_TEMPLATES.flatMap((id) => {
    const found = builtIn.find((i) => i.kind === "template" && i.id === id);
    return found ? [found] : [];
  });
}

// --- Which design, and why ----------------------------------------------------

export type DesignReason = "chosen" | "folder" | "template";
export interface DesignRef {
  id: string;
  title: string;
}

/**
 * The rule a new document's design follows, as the Use panel can know it
 * (SPEC §25 "Applying a design"): the one chosen here (null chooses none),
 * else the nearest Documents folder's that sets one, else the template's own,
 * else none. The server applies the same rule and has the last word; it may
 * pass a folder's design over, and says so in its answer.
 */
export function resolveUseDesign(args: {
  chosen: DesignRef | null | undefined;
  folder: DesignRef | null;
  template: DesignRef | null | undefined;
}): { design: DesignRef | null; reason: DesignReason | null } {
  if (args.chosen !== undefined) return { design: args.chosen, reason: args.chosen ? "chosen" : null };
  if (args.folder) return { design: args.folder, reason: "folder" };
  if (args.template) return { design: args.template, reason: "template" };
  return { design: null, reason: null };
}

const USE_REASON: Record<DesignReason, string> = {
  chosen: "chosen here",
  folder: "this folder's design",
  template: "its own design",
};

/** The Use panel's design line: which design, and why it is that one. */
export function useDesignLine(design: DesignRef | null, reason: DesignReason | null): string {
  return design && reason ? `${design.title} · ${USE_REASON[reason]}` : "No design";
}

const DETAILS_REASON: Record<DesignReason, string> = {
  // Chosen when it was made, or since, by a restyle: both are a choice made for it.
  chosen: "chosen for it",
  folder: "its folder's design when it was made",
  template: "its template's design",
};

/** Details' design line, for a document that already wears one. */
export function detailsDesignLine(design: { title: string; reason?: string; available?: boolean }): string {
  const why = DETAILS_REASON[design.reason as DesignReason];
  return `${design.title}${why ? ` · ${why}` : ""}${design.available === false ? " · no longer available" : ""}`;
}

/** The design a Documents folder passes down: its own, else the nearest ancestor's that sets one. */
export function folderDesign(folderId: string | null, folders: readonly FolderMeta[]): DesignRef | null {
  if (!folderId) return null;
  const trail = breadcrumbFor(folderId, folders);
  for (let i = trail.length - 1; i >= 0; i -= 1) {
    const design = trail[i].design;
    if (design?.id) return { id: design.id, title: design.title };
  }
  return null;
}

// --- Who will read it ---------------------------------------------------------

/** How far a document reaches through where it is filed, from only its owner to anyone. */
export type ReadershipLevel = "private" | "shared" | "unlisted" | "public";

export interface Readership {
  /** Who can read it, in the words before "can read it" and after "will be able to read it". */
  words: string;
  level: ReadershipLevel;
  /** The status in a few words, as a button or a heading names it. */
  label: string;
  /** Share's mark for the level (VisibilitySection), and the people mark for a folder's members. */
  icon: "lock" | "team" | "eye" | "globe";
  /** The folder that widens it, when one does. */
  through?: string;
  /** Who reads it on GitHub too, when the folder is in a synced tree: the line, who, and the sentence that follows the first-publish words. */
  github?: { line: string; who: string; sentence: string };
}

const PRIVATE: Readership = { words: "only you", level: "private", label: "Private", icon: "lock" };

/**
 * Who reads a document filed in `folder` once it is published, and the status
 * that says so: its folder's reach and members, as filing anything there
 * shares it (SPEC §13, §17). One function, so the notice after a first publish
 * and the Share dialog it opens say the same thing.
 */
export function readership(folder: FolderMeta | null | undefined, me: string, root: FolderMeta | null = null): Readership {
  const base = readershipOf(folder, me);
  // A mapping being disconnected sends nothing more, so it promises nothing.
  if (!folder?.sync?.conn || disconnecting(root)) return base;
  // A marker whose root the caller cannot see still says GitHub, without the repository.
  const audience = gitHubAudience(root) ?? gitHubAudience(null);
  return audience ? { ...base, github: { ...audience, sentence: audienceSentence(root) } } : base;
}

function readershipOf(folder: FolderMeta | null | undefined, me: string): Readership {
  if (!folder) return PRIVATE;
  const through = folder.name;
  const reach = liveReach(folder);
  if (reach === "public") return { words: "anyone", level: "public", label: `Public through ${through}`, icon: "globe", through };
  if (reach === "unlisted") {
    return { words: `anyone with ${through}'s link`, level: "unlisted", label: `Anyone with the link, through ${through}`, icon: "eye", through };
  }
  if (folder.members.some((m) => m !== me)) {
    return { words: `the members of ${through}`, level: "shared", label: `Shared through ${through}`, icon: "team", through };
  }
  return PRIVATE;
}

/** Who reads a document filed in `folder` once it is published, in the words that follow "will be able to read it". */
export function audienceOf(folder: FolderMeta | null | undefined, me: string): string {
  return readershipOf(folder, me).words;
}

/** The notice after a copy's first publish: who can read it, and its status as the way to Share. */
export function firstPublishNotice(
  folder: FolderMeta | null | undefined,
  me: string,
  root: FolderMeta | null = null,
): { message: string; label: string; icon: Readership["icon"] } {
  const r = readership(folder, me, root);
  const also = r.github ? ` ${r.github.sentence}` : "";
  return { message: `Published. ${r.words.charAt(0).toUpperCase()}${r.words.slice(1)} can read it.${also}`, label: r.label, icon: r.icon };
}

/** What the first publish button says it will do. */
export function firstPublishWords(folder: FolderMeta | null | undefined, me: string, root: FolderMeta | null = null): string {
  const also = readership(folder, me, root).github?.sentence;
  return `Publish: ${audienceOf(folder, me)} will be able to read it${also ? `. ${also.replace(/\.$/, "")}` : ""}`;
}

/** The Use panel's line under "Put in". */
export function putInWords(folder: FolderMeta | null | undefined, me: string, root: FolderMeta | null = null): string {
  const who = audienceOf(folder, me);
  const also = readership(folder, me, root).github?.sentence;
  const base =
    who === "only you"
      ? "Only you can read it until you publish it, and only you after."
      : `Only you can read it until you publish it. Then ${who} will be able to.`;
  return also ? `${base} ${also}` : base;
}

// --- The requests ---------------------------------------------------------------

export interface UseResult {
  docId: string;
  versionId: string;
  title: string;
  unpublished: boolean;
  design?: { id: string; version: string; title: string; reason: DesignReason };
  designPassedOver?: unknown;
}

/**
 * `POST /template` `op: "use"`: a copy only its owner can open, at version 0,
 * filed in Documents. `design` is left out to let the rule decide; null
 * chooses none.
 */
export function makeFromTemplate(args: {
  templateId: string;
  title?: string;
  folderId?: string | null;
  design?: string | null;
  k?: string;
}): Promise<UseResult> {
  return post<UseResult>(
    "/template",
    {
      op: "use",
      templateId: args.templateId,
      ...(args.title ? { title: args.title } : {}),
      folderId: args.folderId ?? null,
      ...(args.design !== undefined ? { design: args.design } : {}),
      ...(args.k ? { k: args.k } : {}),
    },
    { forbidden: "You can't make a document from that template here." },
  );
}

/** "Copy it as a template": an as-is copy, filed in Templates (SPEC §26). */
export function copyAsTemplate(docId: string, folderId: string | null, k?: string): Promise<{ docId: string; versionId: string; title: string }> {
  return post(
    "/fork",
    { op: "create", docId, asTemplate: true, ...(folderId ? { folderId } : {}), ...(k ? { k } : {}) },
    { forbidden: "You can't add templates to that folder." },
  );
}

export interface Binding {
  docId: string;
  design?: { id: string; version: string; title: string; reason?: DesignReason; available: boolean; current?: string; outOfDate?: boolean; note?: string };
  /** For the document's owner alone. */
  template?: { id: string; version: string; title: string };
}

/** `POST /design` `op: "binding"`: what a document wears and, for its owner, what it was made from. Editors only. */
export function designBinding(docId: string): Promise<Binding> {
  return post<Binding>("/design", { op: "binding", docId });
}

/** The query parameter that carries "use this template" across a sign-in, as FORK_INTENT carries a fork. */
export const USE_INTENT = "use";

/** And the one that carries "use this design system", back to choosing a template for it (SPEC §25). */
export const USE_DESIGN_INTENT = "use-design";
