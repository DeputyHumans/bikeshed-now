// SPDX-License-Identifier: Apache-2.0
// A design put on a new document, and a restyle: a new version with only its design changed, held by the review (SPEC §25).

import { rememberDesign } from "../recent-designs";
import * as admin from "firebase-admin";
import type { Actor } from "../actor";
import { baseFilesOf, inHand, type NextFile } from "../blobs";
import { openThreadsRefusal } from "../draft";
import { kindOf } from "../folders";
import type { ListedFile } from "../hash";
import { commitNewVersion, type CompiledBundle, type UpdateResult } from "../publish";
import { blobKey, type VersionFile } from "../storage";
import { safeBundleRelPath } from "../bundle";
import { linksDesign } from "../markdown/theme";
import {
  contentBucket,
  dressBundle,
  readBinding,
  readDesign,
  resolveDesign,
  wearRefusal,
  type WearRefusal,
  writeBinding,
  type DesignBinding,
  type DesignReason,
  type DesignRefusal,
  type DesignSource,
} from "./apply";
import { copyFilesInto, type ForkBucket } from "../fork";
import { isUnpublished, UNPUBLISHED_WRITE } from "../acl";
import { asDocId } from "../address";

type Db = admin.firestore.Firestore;
type Caller = { uid: string; emailLower: string };

const listed = (files: readonly VersionFile[]): ListedFile[] => files.map((f) => ({ rel: f.rel, size: f.size ?? 0, sha256: f.sha256 ?? "" }));

/** The page's own source text, from what is in hand. */
function sourceText(compiled: CompiledBundle): string | undefined {
  const rel = compiled.sourceEntry ?? compiled.entry;
  const f = compiled.files.find((x) => x.rel === rel);
  return f && inHand(f) ? f.data.toString("utf8") : undefined;
}

export interface DressedNew {
  compiled: CompiledBundle;
  /** Design files to copy into the new document's store before it is minted. */
  copies: VersionFile[];
  binding: DesignBinding | null;
  /** Why a design that would have applied did not: a page that sets its own styles. */
  passedOver?: string;
  /** A page that links the design's stylesheet with no design behind it, so it shows unstyled. */
  missing?: string;
}

/** Said when a page links `_design/design.css` and nothing puts one there (§25). */
export const DESIGN_MISSING =
  "this page links _design/design.css, but no design is behind it, so it shows unstyled: publish it with design, file it in a folder that has one, or restyle it with update_document design";

/** Whether a new page links the design's stylesheet and the bundle brings none. */
function linksMissing(compiled: CompiledBundle): boolean {
  if (compiled.format !== "html" || compiled.files.some((f) => f.rel.startsWith("_design/"))) return false;
  const page = compiled.files.find((f) => f.rel === compiled.entry);
  return !!page && inHand(page) && linksDesign(page.data.toString("utf8"));
}

/**
 * The design a new document gets (§25 "Which design a new document gets"),
 * laid into its compiled bundle. A design system wears none. A folder's or a
 * template's design that cannot apply to a self-styled HTML page is passed
 * over and said so; one asked for by name is refused instead.
 */
export async function designForNew(
  db: Db,
  caller: Caller,
  compiled: CompiledBundle,
  input: { chosen?: string | null; folderId: string | null; template?: string | null; title: string },
): Promise<DressedNew | DesignRefusal> {
  if (compiled.design) return { compiled, copies: [], binding: null };
  const pick = await resolveDesign(db, caller, { chosen: input.chosen, folderId: input.folderId, template: input.template });
  if ("status" in pick) return pick;
  if (!pick.design) return { compiled, copies: [], binding: null, ...(linksMissing(compiled) ? { missing: DESIGN_MISSING } : {}) };
  const refusal = wearRefusal("document", compiled);
  if (refusal) {
    if (pick.reason === "chosen") return { status: 409, ...refusal };
    return { compiled, copies: [], binding: null, passedOver: refusal.error };
  }
  return {
    compiled: dressBundle(compiled, listed(pick.design.files), { markdown: sourceText(compiled), title: input.title }),
    copies: pick.design.files,
    binding: bindingOf(pick.design, pick.reason),
  };
}

export function bindingOf(design: DesignSource, reason: DesignReason): DesignBinding {
  return { id: design.id, version: design.version, title: design.title, reason };
}

export type RestyleResult =
  | (UpdateResult & { design: DesignBinding | null })
  | { status: 409; error: string; reason?: WearRefusal["reason"]; unresolvedCount?: number; pendingSuggestions?: number }
  | DesignRefusal
  | { error: string };

/**
 * A new version of a document with only its design changed: every `_design/`
 * file swapped for the design's, a Markdown page rendered again, nothing else
 * touched. It waits for the review as an in-app commit does, because it
 * changes what every open thread is about to be read against. Only the new
 * stylesheet, and a font that changed, is stored; everything else is named.
 */
export async function restyleDocument(args: {
  db: Db;
  docRef: admin.firestore.DocumentReference;
  caller: Caller;
  actor: Actor;
  authorEmail: string;
  baseVersion: string;
  /** A design's id, or null to take the design off a Markdown document. */
  design: string | null;
  note?: string;
  k?: string | null;
  bucket?: ForkBucket & { file(name: string): { download(): Promise<[Buffer, ...unknown[]]> } };
}): Promise<RestyleResult> {
  const { db, docRef, baseVersion } = args;
  const docId = asDocId(docRef.id);
  const bucket = (args.bucket ?? contentBucket()) as unknown as ForkBucket & { file(name: string): { download(): Promise<[Buffer, ...unknown[]]> } };
  const data = (await docRef.get()).data() ?? {};
  if (kindOf(data) === "design") return { status: 409, error: "a design system is always shown in itself, so it wears no other design" };
  if (isUnpublished(data)) return { status: 409, error: UNPUBLISHED_WRITE };
  const vSnap = await docRef.collection("versions").doc(baseVersion).get();
  const v = vSnap.data();
  const entry = typeof v?.entry === "string" ? safeBundleRelPath(v.entry) : null;
  if (!v || !entry) return { error: "this document has no current version to restyle" };

  const held = await openThreadsRefusal(docRef, baseVersion);
  if (held) return { status: 409, ...held, error: `restyling waits for the review: ${held.error}` };

  const files: NextFile[] = await baseFilesOf(docId, baseVersion, v);
  const format = v.format === "markdown" ? "markdown" : "html";
  const sourceEntry = typeof v.sourceEntry === "string" ? v.sourceEntry : undefined;
  // The page's text, the one file a restyle reads: to check an HTML page links the
  // design, or to render a Markdown page again.
  const pageRel = format === "markdown" ? sourceEntry ?? "index.md" : entry;
  const withPage = await Promise.all(
    files.map(async (f) => {
      if (f.rel !== pageRel || inHand(f)) return f;
      const [data] = await bucket.file(blobKey(docId, f.sha256)).download();
      return { rel: f.rel, data };
    }),
  );
  const base: CompiledBundle = {
    files: withPage,
    entry,
    format,
    ...(sourceEntry ? { sourceEntry } : {}),
    title: String(data.title ?? docRef.id),
  };

  let design: DesignSource | null = null;
  if (args.design !== null) {
    const d = await readDesign(db, args.caller, args.design, args.k ?? null);
    if ("status" in d) return d;
    design = d;
    const refusal = wearRefusal(kindOf(data), base);
    if (refusal) return { status: 409, ...refusal };
  } else if (format !== "markdown") {
    return { status: 409, error: "an HTML page's design can be changed but not taken off: its page links the design's stylesheet" };
  }

  const heldShas = new Set(files.map((f) => (inHand(f) ? "" : f.sha256)).filter(Boolean));
  const copies = design ? await copyFilesInto(docId, design.files, bucket, heldShas) : null;
  const markdown = format === "markdown" ? withPage.find((f) => f.rel === pageRel && inHand(f)) : undefined;
  const dressed = dressBundle(base, copies, { markdown: markdown && inHand(markdown) ? markdown.data.toString("utf8") : undefined, title: base.title });
  // Carried files stay carried: only what changed is in hand when the version is minted.
  const compiled: CompiledBundle = { ...dressed, files: dressed.files.map((f) => (f.rel === pageRel && inHand(f) ? listedOf(files, f.rel) ?? f : f)) };

  const before = (await readBinding(db, docId))?.design;
  const note =
    args.note ??
    (design ? (before?.id === design.id ? `Restyled with ${design.title} ${design.version}` : `Design: ${design.title} ${design.version}`) : "Design removed");
  const committed = await commitNewVersion({
    db,
    docRef,
    compiled,
    actor: args.actor,
    authorEmail: args.authorEmail,
    k: args.k,
    editorsOnly: true,
    baseVersion,
    note,
  });
  if (!("versionId" in committed)) return committed;
  const binding = design ? bindingOf(design, "chosen") : null;
  // A design's new version may change nothing a page wears (only its own page or prose):
  // the restyle then makes no version, and the page still wears that version now (§25).
  if (!committed.deduped || !sameBinding(before, binding)) await writeBinding(db, docId, binding);
  // Applied, even when it was worn already: the person chose it (§25).
  if (binding) await rememberDesign(db, args.caller.uid, binding.id);
  return { ...committed, design: binding };
}

function sameBinding(a: DesignBinding | null | undefined, b: DesignBinding | null): boolean {
  if (!a || !b) return !a && !b;
  return a.id === b.id && a.version === b.version && a.reason === b.reason;
}

function listedOf(files: readonly NextFile[], rel: string): NextFile | undefined {
  return files.find((f) => f.rel === rel && !inHand(f));
}
