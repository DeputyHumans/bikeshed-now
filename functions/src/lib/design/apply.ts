// SPDX-License-Identifier: Apache-2.0
// How a design reaches a document: which one, its compiled files copied in, and a restyle through the review's gates (SPEC §25).

import { rememberDesign } from "../recent-designs";
import * as admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { bucketName, publicOrigin } from "../../config";
import { canEditFolder, type DocAclData, type FolderAclData } from "../acl";
import { inHand, type NextFile } from "../blobs";
import { kindOf } from "../folders";
import type { ListedFile } from "../hash";
import { linkProofFor } from "../linkgrant";
import { renderMarkdown, titleFromMarkdown } from "../markdown/render";
import { DESIGN_STYLESHEET, designHref } from "../markdown/theme";
import { loadReadAccess } from "../reach";
import { storedFiles, type VersionFile } from "../storage";
import { isDesignVersion } from "./bundle";
import { DESIGN_DIR } from "./compile";
import type { CompiledBundle } from "../publish";
import { resolveDoc, type DocId } from "../address";

type Db = admin.firestore.Firestore;
type Caller = { uid: string; emailLower: string };

/** Why a design was the one a document got, said wherever the design is shown (§25 "Which design"). */
export type DesignReason = "chosen" | "folder" | "template";

export interface DesignSource {
  id: DocId;
  version: string;
  title: string;
  /** The design version's compiled files, `_design/…`, where they are stored in the design's document. */
  files: VersionFile[];
}

export interface DesignBinding {
  id: string;
  version: string;
  title: string;
  reason: DesignReason;
}

export type DesignRefusal = { status: 400 | 403 | 404 | 409; error: string; reason?: WearRefusal["reason"] };

/**
 * A design the caller may apply: one they can read, that is a design system,
 * whose current version has no error. A design is read like any document, so
 * one the caller cannot read is refused exactly as an id that does not exist.
 */
export async function readDesign(db: Db, caller: Caller, id: unknown, k: string | null = null): Promise<DesignSource | DesignRefusal> {
  const asked = typeof id === "string" ? id.trim() : "";
  if (!asked || asked.includes("/")) return { status: 400, error: "design must be a design system's id" };
  const found = await resolveDoc(db, asked);
  const missing = { status: 404 as const, error: `no design system with id "${asked}"` };
  if (!found) return missing;
  const { id: designId, ref, snap } = found;
  const data = snap.data() as DocAclData & Record<string, unknown>;
  const proof = await linkProofFor(ref, data, caller, k);
  if (!(await loadReadAccess(db, data, caller, proof))) return missing;
  if (kindOf(data) !== "design") return { status: 409, error: `"${String(data.title ?? designId)}" is not a design system` };
  const versionId = String(data.currentVersion ?? "");
  const v = versionId ? (await ref.collection("versions").doc(versionId).get()).data() : undefined;
  if (!v || !isDesignVersion(v)) return { status: 409, error: `"${String(data.title ?? designId)}" has no compiled version` };
  const made = v.design as { errors?: unknown; name?: unknown };
  if (typeof made.errors === "number" && made.errors > 0) {
    return { status: 409, error: `${String(data.title ?? designId)} has ${made.errors} check${made.errors === 1 ? "" : "s"} that must be fixed before it can be applied. Its page, /d/${designId}, lists them under Checks, and get_document with path "index.html" reads that page; its editor fixes them and publishes again, and that result's checks say what is left` };
  }
  const files = storedFiles(designId, v).filter((f) => f.rel.startsWith(`${DESIGN_DIR}/`));
  if (!files.some((f) => f.rel === DESIGN_STYLESHEET)) return { status: 409, error: `"${String(data.title ?? designId)}" has no compiled stylesheet` };
  return { id: designId, version: versionId, title: String(made.name || data.title || designId), files };
}

/**
 * A folder's design: its own, or its nearest ancestor's, the way sharing is
 * inherited (§25). Only a folder in the Documents space carries one.
 */
export async function folderDesign(db: Db, folderId: string | null): Promise<{ id: string; from: string } | null> {
  if (!folderId) return null;
  const snap = await db.collection("folders").doc(folderId).get();
  const data = snap.data();
  if (!data) return null;
  const own = data.design as { id?: unknown } | undefined;
  if (typeof own?.id === "string") return { id: own.id, from: folderId };
  const ancestors = Array.isArray(data.ancestors) ? (data.ancestors as unknown[]).filter((a): a is string => typeof a === "string") : [];
  // All at once, and only what is asked of them: a folder can be hundreds deep, and each document a sync brings into it asks.
  const above = ancestors.length > 0 ? await db.getAll(...ancestors.map((id) => db.collection("folders").doc(id)), { fieldMask: ["design"] }) : [];
  for (const a of above.reverse()) {
    const d = a.data()?.design as { id?: unknown } | undefined;
    if (typeof d?.id === "string") return { id: d.id, from: a.id };
  }
  return null;
}

/**
 * Which design a new document gets: the one chosen, else its folder's, else
 * its template's, else none (§25). `chosen: null` is a choice of no design.
 */
export async function resolveDesign(
  db: Db,
  caller: Caller,
  input: { chosen?: string | null; folderId: string | null; template?: string | null },
): Promise<{ design: DesignSource; reason: DesignReason } | { design: null } | DesignRefusal> {
  if (input.chosen === null) return { design: null };
  if (input.chosen) {
    const d = await readDesign(db, caller, input.chosen);
    return "status" in d ? d : { design: d, reason: "chosen" };
  }
  const fromFolder = await folderDesign(db, input.folderId);
  if (fromFolder) {
    const d = await readDesign(db, caller, fromFolder.id);
    // A folder's design the caller cannot read, or one with errors, is passed over rather than refused:
    // the folder's owner chose it, and the person filing here did nothing wrong.
    if (!("status" in d)) return { design: d, reason: "folder" };
  }
  if (input.template) {
    const d = await readDesign(db, caller, input.template);
    if (!("status" in d)) return { design: d, reason: "template" };
  }
  return { design: null };
}

/** True when an HTML page links the design stylesheet, so a design can be applied to it. */
export function linksDesign(html: string): boolean {
  return /<link\b[^>]*\bhref\s*=\s*["']?(?:\.\/|(?:\.\.\/)+)?_design\/design\.css["'\s>]/i.test(html);
}

/**
 * A bundle wearing a design, or none: every `_design/` file it had is dropped
 * and the design's are laid in, and a Markdown page is rendered again from its
 * source, with the design or without. The files carried are listed, not read.
 */
export function dressBundle(
  compiled: CompiledBundle,
  design: ListedFile[] | null,
  page: { markdown?: string; title: string },
): CompiledBundle {
  const kept = compiled.files.filter((f) => !f.rel.startsWith(`${DESIGN_DIR}/`));
  const files: NextFile[] = [...kept, ...(design ?? [])];
  if (compiled.format !== "markdown" || page.markdown === undefined) return { ...compiled, files };
  // Titled from its first heading, as publishing titles it (compileBundle), so a design changes nothing else.
  const html = renderMarkdown(page.markdown, { title: titleFromMarkdown(page.markdown, page.title), ...(design ? { designHref: designHref(compiled.entry) } : {}) }).html;
  return { ...compiled, files: [...files.filter((f) => f.rel !== compiled.entry), { rel: compiled.entry, data: Buffer.from(html, "utf8") }] };
}

/** Where a page that sets its own styles is sent: the procedure every deployment serves beside the bs-design skill (ADR 0056). */
export const DESIGN_AWARE_PATH = "/skills/bs-design/references/design-aware.md";

/** Why a page cannot wear a design: words for whoever asked, an agent or a person, and a reason a client can act on. */
export interface WearRefusal {
  error: string;
  reason: "design-system" | "self-styled";
}

/** Whether a document's page can wear a design, and why not when it cannot (§25 "What can wear a design"). */
export function wearRefusal(kind: string, compiled: CompiledBundle): WearRefusal | null {
  if (kind === "design") return { reason: "design-system", error: "a design system is always shown in itself, so it wears no other design" };
  if (compiled.format === "markdown") return null;
  const entry = compiled.files.find((f) => f.rel === compiled.entry);
  const html = entry && inHand(entry) ? entry.data.toString("utf8") : null;
  if (html === null || !linksDesign(html)) {
    return {
      reason: "self-styled",
      error: `this page sets its own styles, so no design can dress it until it is design-aware: it links _design/design.css and styles itself only through the design's custom properties, as ${publicOrigin()}${DESIGN_AWARE_PATH} says`,
    };
  }
  return null;
}

/** The record of which design a document wears and why: server-only, never on the document a reader can read (§26). */
export async function writeBinding(db: Db, docId: DocId, binding: DesignBinding | null): Promise<void> {
  await db.collection("bindings").doc(docId).set(
    { design: binding ?? FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() },
    { merge: true },
  );
}

export async function readBinding(db: Db, docId: DocId): Promise<{ design?: DesignBinding; template?: { id: string; version: string; title: string } } | null> {
  const snap = await db.collection("bindings").doc(docId).get();
  return snap.exists ? (snap.data() as { design?: DesignBinding; template?: { id: string; version: string; title: string } }) : null;
}

/** Only an owner or editor of a Documents folder may set its design, and only to a design they can apply. */
export async function setFolderDesign(
  db: Db,
  caller: Caller,
  folderId: unknown,
  designId: unknown,
): Promise<{ folderId: string; design: { id: string; title: string } | null } | DesignRefusal> {
  const id = typeof folderId === "string" ? folderId.trim() : "";
  if (!id || id.includes("/")) return { status: 400, error: "folder is required" };
  const ref = db.collection("folders").doc(id);
  const snap = await ref.get();
  const data = snap.data() as (FolderAclData & Record<string, unknown>) | undefined;
  if (!data) return { status: 404, error: "no such folder" };
  if (!canEditFolder(data, caller.uid, caller.emailLower)) return { status: 403, error: "only an owner or editor of the folder can set its design" };
  if (kindOf(data) !== "document") return { status: 409, error: "only a folder of documents carries a design; templates and design systems carry their own" };
  if (designId === null || designId === "" || designId === "none") {
    await ref.set({ design: FieldValue.delete(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
    return { folderId: id, design: null };
  }
  const design = await readDesign(db, caller, designId);
  if ("status" in design) return design;
  const value = { id: design.id, title: design.title };
  await ref.set({ design: value, updatedAt: FieldValue.serverTimestamp() }, { merge: true });
  await rememberDesign(db, caller.uid, design.id);
  return { folderId: id, design: value };
}

export function contentBucket() {
  return admin.storage().bucket(bucketName());
}
