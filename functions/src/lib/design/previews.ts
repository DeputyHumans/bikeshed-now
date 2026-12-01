// SPDX-License-Identifier: Apache-2.0
// Previews never stored: a document in a design it does not wear yet, and a design with an unsaved edit (SPEC §25).

import * as admin from "firebase-admin";
import { baseFilesOf, inHand, type NextFile } from "../blobs";
import { safeBundleRelPath } from "../bundle";
import { kindOf } from "../folders";
import type { ListedFile } from "../hash";
import type { CompiledBundle } from "../publish";
import { blobKey, type VersionFile } from "../storage";
import { contentBucket, dressBundle, readDesign, wearRefusal, type DesignRefusal } from "./apply";
import { compileDesignBundle, designResult, type ReadBlob } from "./bundle";
import { htmlToSource } from "./sourcefile";
import { asDocId, type DocId } from "../address";

type Db = admin.firestore.Firestore;
type Caller = { uid: string; emailLower: string };
type Refused = DesignRefusal | { status: 409; error: string } | { error: string };

const DESIGN_LINK = /(<link\b[^>]*\bhref\s*=\s*["']?)(?:\.\/|(?:\.\.\/)+)?_design\/design\.css(["'\s>])/i;
const listed = (files: readonly VersionFile[]): ListedFile[] => files.map((f) => ({ rel: f.rel, size: f.size ?? 0, sha256: f.sha256 ?? "" }));

/** `/content/[~k/]docId/version/`, and the page's own folder under it, which its relative addresses start from. */
export function contentBase(docId: DocId, version: string, entry: string, k?: string | null): string {
  const folder = entry.includes("/") ? entry.slice(0, entry.lastIndexOf("/") + 1) : "";
  return `/content/${k ? `~${encodeURIComponent(k)}/` : ""}${encodeURIComponent(docId)}/${encodeURIComponent(version)}/${folder.split("/").map(encodeURIComponent).join("/")}`;
}

/** A page given a `<base>`, so it renders from a `srcdoc` exactly as it would from its own address. */
function based(html: string, base: string): string {
  const tag = `<base href="${base.replace(/"/g, "%22")}">`;
  return /<head\b[^>]*>/i.test(html) ? html.replace(/<head\b[^>]*>/i, (m) => `${m}${tag}`) : `${tag}${html}`;
}

async function pageText(docId: DocId, files: readonly NextFile[], rel: string, bucket: ReadBlob): Promise<string | null> {
  const f = files.find((x) => x.rel === rel);
  if (!f) return null;
  if (inHand(f)) return f.data.toString("utf8");
  const [data] = await bucket.file(blobKey(docId, f.sha256)).download();
  return data.toString("utf8");
}

/**
 * This document's current version as it would look wearing `design` (null for
 * none, a Markdown document's choice), for the Design… dialog and the Use
 * panel: rendered as a restyle would render it, and stored nowhere. Its
 * relative files resolve from the document's own address and the design's
 * stylesheet from the design's, so a caller who can read both sees exactly
 * what Apply would make; one who cannot read the design is refused as if it
 * did not exist.
 */
export async function previewInDesign(args: {
  db: Db;
  docRef: admin.firestore.DocumentReference;
  caller: Caller;
  design: string | null;
  k?: string | null;
  bucket?: ReadBlob;
}): Promise<{ html: string; design: { id: string; version: string; title: string } | null } | Refused> {
  const { db, docRef } = args;
  const docId = asDocId(docRef.id);
  const bucket = (args.bucket ?? contentBucket()) as unknown as ReadBlob;
  const data = (await docRef.get()).data() ?? {};
  if (kindOf(data) === "design") return { status: 409, error: "a design system is always shown in itself, so it wears no other design" };
  const current = String(data.currentVersion ?? "");
  const v = (await docRef.collection("versions").doc(current).get()).data();
  const entry = typeof v?.entry === "string" ? safeBundleRelPath(v.entry) : null;
  if (!v || !entry) return { error: "this document has no current version to preview" };
  const files = await baseFilesOf(docId, current, v);
  const format = v.format === "markdown" ? "markdown" : "html";
  const sourceEntry = typeof v.sourceEntry === "string" ? v.sourceEntry : undefined;
  const pageRel = format === "markdown" ? sourceEntry ?? "index.md" : entry;
  const text = await pageText(docId, files, pageRel, bucket);
  if (text === null) return { error: "this document's page could not be read" };
  const base: CompiledBundle = {
    files: [...files.filter((f) => f.rel !== pageRel), { rel: pageRel, data: Buffer.from(text, "utf8") }],
    entry,
    format,
    ...(sourceEntry ? { sourceEntry } : {}),
    title: String(data.title ?? docRef.id),
  };

  let design: { id: DocId; version: string; title: string; files: VersionFile[] } | null = null;
  if (args.design !== null) {
    const d = await readDesign(db, args.caller, args.design, args.k ?? null);
    if ("status" in d) return d;
    const refusal = wearRefusal(kindOf(data), base);
    if (refusal) return { status: 409, error: refusal };
    design = d;
  } else if (format !== "markdown") {
    return { status: 409, error: "an HTML page's design can be changed but not taken off: its page links the design's stylesheet" };
  }

  const dressed = dressBundle(base, design ? listed(design.files) : null, { markdown: format === "markdown" ? text : undefined, title: base.title });
  const page = dressed.files.find((f) => f.rel === entry);
  let html = page && inHand(page) ? page.data.toString("utf8") : text;
  if (design) {
    const href = `${contentBase(design.id, design.version, "")}_design/design.css`;
    html = html.replace(DESIGN_LINK, (_m, open: string, close: string) => `${open}${href}${close}`);
  }
  return {
    html: based(html, contentBase(docId, current, entry, args.k)),
    design: design ? { id: design.id, version: design.version, title: design.title } : null,
  };
}

/**
 * A design system's page as it would be with one source file edited and not
 * saved, and its checks, for the source editor's Preview: compiled whole, as
 * a save would compile it, and stored nowhere. Its new stylesheet is put in
 * the page, its fonts read from where the current version stores them.
 */
export async function previewDesignEdit(args: {
  docRef: admin.firestore.DocumentReference;
  path: "DESIGN.md" | "VOICE.md";
  html: string;
  bucket?: ReadBlob;
}): Promise<{ html: string; checks: ReturnType<typeof designResult>["checks"] } | { error: string; findings?: unknown }> {
  const { docRef } = args;
  const docId = asDocId(docRef.id);
  const bucket = (args.bucket ?? contentBucket()) as unknown as ReadBlob;
  const data = (await docRef.get()).data() ?? {};
  if (kindOf(data) !== "design") return { error: `${args.path} is a design system's file` };
  const current = String(data.currentVersion ?? "");
  const v = (await docRef.collection("versions").doc(current).get()).data();
  if (!v) return { error: "this design has no current version" };
  const files = await baseFilesOf(docId, current, v);
  const stored = (await pageText(docId, files, args.path, bucket)) ?? "";
  const text = htmlToSource(args.html, stored);
  const made = await compileDesignBundle({
    files: [...files.filter((f) => f.rel !== args.path), { rel: args.path, data: Buffer.from(text, "utf8") }],
    fallbackTitle: String(data.title ?? docId),
    docId,
    bucket,
  });
  if ("error" in made) return made;
  const page = made.files.find((f) => f.rel === "index.html");
  const css = made.files.find((f) => f.rel === "_design/design.css");
  if (!page || !inHand(page) || !css || !inHand(css)) return { error: "the design's page could not be made" };
  // In the page, the stylesheet's fonts and graphics are addressed from the page, not from _design/;
  // and nothing in it may close the element it now sits in.
  const sheet = css.data.toString("utf8").replace(/url\("(fonts|graphics)\//g, 'url("_design/$1/').replace(/<\//g, "<\\/");
  const html = page.data.toString("utf8").replace(/<link\b[^>]*\bhref\s*=\s*["']?_design\/design\.css["']?[^>]*>/i, () => `<style>${sheet}</style>`);
  return { html: based(html, contentBase(docId, current, "index.html")), checks: designResult(made).checks };
}
