// SPDX-License-Identifier: Apache-2.0
// Designs from the browser: restyling, a folder's design, previews, the source files the editor opens, and the words for what holds them back (SPEC §2, §25, §26).

import { ApiError, ConflictError, post } from "./api";
import type { DesignRef } from "./templates";
import type { Kind } from "./workspace/spaces";

/**
 * Every call here is `POST /design` with an `op`, answered `private,
 * no-store`, and every decision is the server's: which design a document may
 * wear, what holds a restyle back, what a saved file becomes. What is here is
 * the request and the words a person reads about its answer.
 */

/** What a restyle or a source file's save answers: the version it made, or the one already there. */
export interface VersionResult {
  docId: string;
  versionId: string;
  deduped: boolean;
  design?: { id: string; version: string; title: string } | null;
}

/** `op: "restyle"`: a new version with only the design changed, from the version on screen. Null takes a Markdown page's design off. */
export function restyle(args: { docId: string; baseVersion: string; design: string | null; note?: string; k?: string }): Promise<VersionResult> {
  return post<VersionResult>(
    "/design",
    {
      op: "restyle",
      docId: args.docId,
      baseVersion: args.baseVersion,
      design: args.design,
      ...(args.note ? { note: args.note } : {}),
      ...(args.k ? { k: args.k } : {}),
    },
    { forbidden: "You can't change this document's design." },
  );
}

/** `op: "folder"`: set a Documents folder's design, or clear it with null. */
export function setFolderDesign(folderId: string, design: string | null): Promise<{ folderId: string; design: DesignRef | null }> {
  return post("/design", { op: "folder", folderId, design }, { forbidden: "Only the folder's owner and editors can choose its design." });
}

/** `op: "preview"`: the current version wearing `design` exactly as a restyle would make it, stored nowhere, for a script-free frame. */
/** Where a design's stylesheet is served, in a preview the server wrote: one design's version for another's. */
const DESIGN_STYLESHEET = /\/content\/[^/"'\s?#]+\/[^/"'\s?#]+\/_design\/design\.css/g;

/**
 * A preview in one design, worn in another without asking the server again:
 * a document in any design differs only in the stylesheet it links, so the
 * Design dialog swaps that and draws the candidate at once. Null when the
 * page links no design's stylesheet, which only the server can dress.
 */
export function swapDesignStylesheet(html: string, designId: string, version: string): string | null {
  if (!html.match(DESIGN_STYLESHEET)) return null;
  return html.replace(DESIGN_STYLESHEET, `/content/${encodeURIComponent(designId)}/${encodeURIComponent(version)}/_design/design.css`);
}

export function previewDesign(docId: string, design: string | null, k?: string): Promise<{ html: string; design: { id: string; version: string; title: string } | null }> {
  return post("/design", { op: "preview", docId, design, ...(k ? { k } : {}) });
}

// --- Source files ---------------------------------------------------------------

export type SourcePath = "DESIGN.md" | "VOICE.md" | "AGENTS.md";

/** What the editor labels a file's settings block with, by decoration that never reaches the bytes. */
export const SOURCE_LABEL: Partial<Record<SourcePath, string>> = { "DESIGN.md": "Tokens", "VOICE.md": "Voice settings" };

export interface SourceFile {
  path: SourcePath;
  /** The version it is the file of, which a save is made against. */
  version: string;
  exists: boolean;
  markdown: string;
  /** The page the editor works on: the file rendered, its front matter as a fenced YAML block. */
  html: string;
}

/** `op: "file"`: one file of the current version, and the page the editor opens it as. Read-gated. */
export function readSourceFile(docId: string, path: SourcePath, k?: string): Promise<SourceFile> {
  return post("/design", { op: "file", docId, path, ...(k ? { k } : {}) });
}

export interface Finding {
  severity?: string;
  message: string;
  path?: string;
  rule?: string;
}

export interface SourcePreview {
  html?: string;
  checks?: { errors: number; warnings: number; findings: Finding[] };
  error?: string;
  findings?: Finding[];
}

/** `op: "file-preview"`: a design's page with an unsaved edit to DESIGN.md or VOICE.md, and its checks. */
export function previewSourceEdit(docId: string, path: "DESIGN.md" | "VOICE.md", html: string): Promise<SourcePreview> {
  return post("/design", { op: "file-preview", docId, path, html });
}

/** `op: "file-save"`: the edited page as that file, a new version against the one it opened. */
export function saveSourceFile(args: { docId: string; path: SourcePath; baseVersion: string; html: string; note?: string }): Promise<VersionResult> {
  return post<VersionResult>(
    "/design",
    {
      op: "file-save",
      docId: args.docId,
      path: args.path,
      baseVersion: args.baseVersion,
      html: args.html,
      ...(args.note ? { note: args.note } : {}),
    },
    { forbidden: "You can't change this document." },
  );
}

/** Whether a version holds a file, when its record lists them; undefined when it does not say. */
export function holdsFile(version: { files?: string[] } | null | undefined, path: string): boolean | undefined {
  return version?.files ? version.files.includes(path) : undefined;
}

/**
 * The files a source editor opens, in tab order. A design system's: its
 * DESIGN.md, then its VOICE.md and AGENTS.md where the version holds them,
 * and whichever was asked for. Anything else's: its AGENTS.md alone.
 */
export function sourceTabs(kind: Kind, version: { files?: string[] } | null | undefined, start: SourcePath): SourcePath[] {
  if (kind !== "design") return ["AGENTS.md"];
  return (["DESIGN.md", "VOICE.md", "AGENTS.md"] as const).filter((p) => p === "DESIGN.md" || p === start || holdsFile(version, p) === true);
}

// --- Who is offered what ---------------------------------------------------------------

/**
 * Design… is its owner's and editors', on a document or a template, on the
 * version a restyle is made from, while it can take a new one: `writable` is
 * the current version, not frozen. A design system has none: it is always
 * shown in itself (SPEC §25).
 */
export function offersDesign(r: { signedIn: boolean; editor: boolean; kind: Kind; writable: boolean }): boolean {
  return r.signedIn && r.editor && r.kind !== "design" && r.writable;
}

/**
 * Use this design system is offered to every reader of a design system's
 * page, signed in or not: signed in it opens the choice of a template to
 * wear it, signed out it signs up first and comes back to that (SPEC §25).
 */
export function offersUseDesign(r: { kind: Kind; signedIn: boolean }): boolean {
  return r.kind === "design";
}

/**
 * Instructions for agents… is offered to its editors always, to add them,
 * and to anyone else signed in when the version holds an AGENTS.md or does
 * not say whether it does (SPEC §26). Signed out there is nobody to ask as.
 */
export function offersInstructions(r: { signedIn: boolean; editor: boolean; version: { files?: string[] } | null | undefined }): boolean {
  return r.signedIn && (r.editor || holdsFile(r.version, "AGENTS.md") !== false);
}

/**
 * The out-of-date chip: to an owner or editor, reading the version a restyle
 * would be made from, whose document wears an older version of a design they
 * can still read (SPEC §25).
 */
export function offersRestyle(r: {
  design: { outOfDate?: boolean; available?: boolean } | null | undefined;
  editor: boolean;
  canWrite: boolean;
  unpublished: boolean;
  reading: boolean;
}): boolean {
  return Boolean(r.design?.outOfDate && r.design.available && r.editor && r.canWrite && !r.unpublished && r.reading);
}

// --- What wears one -----------------------------------------------------------------

const DESIGN_HREF = /^(?:\.\/|(?:\.\.\/)+)?_design\/design\.css(?:[?#].*)?$/i;

/**
 * Whether a page links the design's stylesheet, as the server's `linksDesign`
 * reads it (`lib/design/apply.ts`): what lets an HTML page wear a design, and
 * what every page wearing one has, a Markdown page's included.
 */
export function wearsDesign(doc: Document | null | undefined): boolean {
  if (!doc) return false;
  return Array.from(doc.querySelectorAll("link[href]")).some((link) => DESIGN_HREF.test(link.getAttribute("href") ?? ""));
}

// --- What holds it back ---------------------------------------------------------------

/**
 * What a review holds back, in the words that follow "after the review:":
 * `unresolved` threads on the version, `pending` of them suggested edits
 * still to decide. Null when nothing does.
 */
export function reviewHeld(unresolved: number, pending = 0): string | null {
  const open = Math.max(unresolved, pending);
  if (open <= 0) return null;
  if (pending >= open) return `after the review: ${open === 1 ? "1 suggested edit" : `${open} suggested edits`} waiting`;
  const threads = open === 1 ? "1 open thread" : `${open} open threads`;
  const of = pending <= 0 ? "" : pending === 1 ? ", 1 of them a suggested edit" : `, ${pending} of them suggested edits`;
  return `after the review: ${threads}${of}`;
}

const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);

/** A server's sentence, as a person reads one: a capital first, a full stop last. */
export function sentence(text: string): string {
  const trimmed = text.trim();
  if (!trimmed) return trimmed;
  const capital = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return /[.!?]$/.test(capital) ? capital : `${capital}.`;
}

/**
 * A refused restyle or save, in words: a review says which, by its counts
 * ("You can restyle it after the review: 3 open threads."); anything else is
 * the server's own reason, which already says what to do.
 */
export function refusalWords(error: unknown, verb: "restyle" | "save"): string {
  if (selfStyled(error)) return "This page sets its own styles, so no design can dress it until it is design-aware.";
  if (error instanceof ConflictError) {
    const held = reviewHeld(count(error.detail.unresolvedCount), count(error.detail.pendingSuggestions));
    if (held) return `You can ${verb} it ${held}.`;
  }
  return sentence(error instanceof Error ? error.message : String(error));
}

/** A refusal because the page sets its own styles: its agent can make it design-aware (SPEC §25). */
export function selfStyled(error: unknown): boolean {
  return error instanceof ConflictError && error.detail.reason === "self-styled";
}

/** A 404 from a restyle: the design is not one the caller can read. */
export function designUnreadable(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

/** The out-of-date chip's words: which design changed, and its note, or when. */
export function designUpdatedWords(design: { title: string; note?: string }, day: string | null): string {
  if (design.note) return `${design.title} design updated: ${sentence(design.note)}`;
  return day ? `${design.title} design updated on ${day}.` : `${design.title} design updated.`;
}
