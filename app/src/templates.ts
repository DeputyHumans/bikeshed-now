// SPDX-License-Identifier: Apache-2.0
// Templates and design systems from the browser: the catalogue, using a template, copying as one, and the words for which design applies (SPEC §25, §26).

import { get, post } from "./api";
import { breadcrumbFor } from "./workspace/tree";
import { liveReach } from "./visibility";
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
  /** The caller's path to it, or a built-in's category. */
  folder: string | null;
  owner: string;
  /** A template's own design. */
  design?: { id: string; title: string } | null;
  updatedAt: string | null;
  /** Its stored cover, when the answer carries one. */
  thumb?: DocThumb;
}

export interface Catalogue {
  yours: CatalogueItem[];
  shared: CatalogueItem[];
  usedBefore: CatalogueItem[];
  builtIn: CatalogueItem[];
}

export const NO_CATALOGUE: Catalogue = { yours: [], shared: [], usedBefore: [], builtIn: [] };

/** One space's catalogue. Signed out the server answers the built-ins alone, and the rest are empty here. */
export async function fetchCatalogue(space: "templates" | "designs", q = ""): Promise<Catalogue> {
  const got = await get<Partial<Catalogue>>("/template", q ? { space, q } : { space });
  return {
    yours: got.yours ?? [],
    shared: got.shared ?? [],
    usedBefore: got.usedBefore ?? [],
    builtIn: got.builtIn ?? [],
  };
}

/**
 * The built-ins alone, asked for without the session: the answer every
 * visitor gets, so a cache may keep it. For a page that needs to know whether
 * a public document it is not a member of is a built-in template.
 */
export async function fetchBuiltIn(space: "templates" | "designs"): Promise<CatalogueItem[]> {
  const res = await fetch(`/template?${new URLSearchParams({ space })}`, { credentials: "omit" });
  if (!res.ok) return [];
  const got = (await res.json()) as Partial<Catalogue>;
  return got.builtIn ?? [];
}

/** Every item the catalogue lists, once each, for finding one by id. */
export function catalogueItems(c: Catalogue): CatalogueItem[] {
  return [...c.yours, ...c.shared, ...c.usedBefore, ...c.builtIn];
}

/** Built in, by category, in the order the server sorted them (category, then title). */
export function byCategory(items: readonly CatalogueItem[]): Array<{ category: string; items: CatalogueItem[] }> {
  const groups: Array<{ category: string; items: CatalogueItem[] }> = [];
  for (const item of items) {
    const category = item.folder ?? "More";
    const group = groups.find((g) => g.category === category);
    if (group) group.items.push(item);
    else groups.push({ category, items: [item] });
  }
  return groups;
}

/** The four the landing offers, in this order: billing a client, winning one, raising money, and an agent's work reviewed by people. */
export const LANDING_TEMPLATES = ["Invoice", "Client proposal", "Pitch deck", "Agent work report"] as const;

export function landingPicks(builtIn: readonly CatalogueItem[]): CatalogueItem[] {
  return LANDING_TEMPLATES.flatMap((title) => {
    const found = builtIn.find((i) => i.kind === "template" && i.title.toLowerCase() === title.toLowerCase());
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
  chosen: "chosen when it was made",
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

/**
 * Who reads a document filed in `folder` once it is published: its folder's
 * reach and members, as filing anything there shares it (SPEC §13). Said in
 * the words that follow "will be able to read it".
 */
export function audienceOf(folder: FolderMeta | null | undefined, me: string): string {
  if (!folder) return "only you";
  const reach = liveReach(folder);
  if (reach === "public") return "anyone";
  if (reach === "unlisted") return `anyone with ${folder.name}'s link`;
  return folder.members.some((m) => m !== me) ? `the members of ${folder.name}` : "only you";
}

/** What the first publish button says it will do. */
export function firstPublishWords(folder: FolderMeta | null | undefined, me: string): string {
  return `Publish: ${audienceOf(folder, me)} will be able to read it`;
}

/** The Use panel's line under "Put in". */
export function putInWords(folder: FolderMeta | null | undefined, me: string): string {
  const who = audienceOf(folder, me);
  return who === "only you"
    ? "Only you can read it until you publish it, and only you after."
    : `Only you can read it until you publish it. Then ${who} will be able to.`;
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

// --- The Use panel's preview and instructions -------------------------------------

const DESIGN_CSS = /(^|\/)_design\/design\.css(?:[?#].*)?$/;

/**
 * The template's page as a separate, inert document (viewer/preview.ts's
 * approach): its scripts removed, its relative addresses resolved against its
 * own files, and its design's stylesheet swapped for the one chosen. A
 * `designCss` of undefined keeps the template's own; null takes it off.
 */
export function composePreview(html: string, baseHref: string, designCss: string | null | undefined): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  for (const script of Array.from(doc.querySelectorAll("script"))) script.remove();
  for (const old of Array.from(doc.querySelectorAll("base"))) old.remove();
  const base = doc.createElement("base");
  base.setAttribute("href", baseHref);
  doc.head.prepend(base);
  if (designCss !== undefined) {
    for (const link of Array.from(doc.querySelectorAll('link[rel~="stylesheet"]'))) {
      if (!DESIGN_CSS.test(link.getAttribute("href") ?? "")) continue;
      if (designCss === null) link.remove();
      else link.setAttribute("href", designCss);
    }
  }
  return `<!doctype html>${doc.documentElement.outerHTML}`;
}

/** A template's AGENTS.md, its "Making a document from this template" part alone; null when it has none. */
export function makingPart(agents: string): string | null {
  const head = /^##[ \t]+Making a document\b.*$/im.exec(agents);
  if (!head) return null;
  const rest = agents.slice(head.index + head[0].length);
  const next = /^##[ \t]+\S/m.exec(rest);
  const body = (next ? rest.slice(0, next.index) : rest).trim();
  return body || null;
}

/** The query parameter that carries "use this template" across a sign-in, as FORK_INTENT carries a fork. */
export const USE_INTENT = "use";
