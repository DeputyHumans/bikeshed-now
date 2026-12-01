// SPDX-License-Identifier: Apache-2.0
// Using a template: a document with content in one call, or a copy its owner fills before its first publish (SPEC §26).

import * as admin from "firebase-admin";
import { FieldValue } from "firebase-admin/firestore";
import { canManageSharing, type DocAclData } from "./acl";
import type { Actor } from "./actor";
import { inHand, type NextFile } from "./blobs";
import type { BundleEntry } from "./bundle";
import { contentBucket, readBinding, type DesignRefusal } from "./design/apply";
import { DESIGN_DIR } from "./design/compile";
import { designForNew } from "./design/restyle";
import { commitDraft, type CommitOutcome } from "./draft";
import { kindOf, persistDocMembership, resolveFolderTarget } from "./folders";
import { escapeText } from "./html";
import { AGENTS_FILE, METHOD_FILE } from "./instructions";
import { linkProofFor } from "./linkgrant";
import { compileOverlay, pagePath, publishNewDocument, type BaseBundle, type PublishResult } from "./publish";
import { loadReadAccess } from "./reach";
import { blobKey, storedFiles, type VersionFile } from "./storage";
import { MAX_VERSION_BYTES } from "../config";
import type { DesignBinding } from "./design/apply";
import { docRef, resolveDoc, type DocId } from "./address";

type Db = admin.firestore.Firestore;
type Caller = { uid: string; emailLower: string };

/** The part of a template's AGENTS.md that every document made from it starts with (§26). */
const WORKING = /^##[ \t]+Working on a document made from it[ \t]*$/im;

/**
 * "Working on a document made from it", out of a template's AGENTS.md, as the
 * new document's own: its subheadings raised a level under a title of its own.
 * Null when the template's file has no such part.
 */
export function workingPart(agents: string): string | null {
  const m = WORKING.exec(agents);
  if (!m) return null;
  const rest = agents.slice(m.index + m[0].length);
  const next = /^##[ \t]+\S/m.exec(rest);
  const body = (next ? rest.slice(0, next.index) : rest).trim();
  if (!body) return null;
  return `# Instructions for agents\n\n${body.replace(/^###([ \t])/gm, "##$1")}\n`;
}

/**
 * A template's page as a new document's: its title the one chosen, and no
 * description or link-preview tags, so a link to a CV never names the example
 * person (§26). A Markdown page's first heading is its title.
 */
export function retitlePage(format: "html" | "markdown", text: string, title: string): string {
  if (format === "markdown") {
    return /^#[ \t]+.*$/m.test(text) ? text.replace(/^#[ \t]+.*$/m, `# ${title}`) : `# ${title}\n\n${text}`;
  }
  let html = text.replace(/<meta\b[^>]*\b(?:name|property)\s*=\s*["']?(?:description|og:[^"'\s>]*|twitter:[^"'\s>]*)["']?[^>]*>\s*/gi, "");
  const titled = `<title>${escapeText(title)}</title>`;
  if (/<title\b[^>]*>[\s\S]*?<\/title>/i.test(html)) html = html.replace(/<title\b[^>]*>[\s\S]*?<\/title>/i, titled);
  else if (/<head\b[^>]*>/i.test(html)) html = html.replace(/<head\b[^>]*>/i, (h) => `${h}\n${titled}`);
  return html;
}

export interface TemplateSource {
  id: DocId;
  version: string;
  title: string;
  format: "html" | "markdown";
  entry: string;
  sourceEntry?: string;
  files: VersionFile[];
  /** The design the template is dressed in: a new document's, unless one is chosen or its folder has one. */
  design: string | null;
}

/** A template the caller may use: one they can read, that is a template, as it is now. */
export async function readTemplate(db: Db, caller: Caller, id: unknown, k: string | null = null): Promise<TemplateSource | DesignRefusal> {
  const asked = typeof id === "string" ? id.trim() : "";
  if (!asked || asked.includes("/")) return { status: 400, error: "template must be a template's id" };
  const found = await resolveDoc(db, asked);
  const missing = { status: 404 as const, error: `no template with id "${asked}"` };
  if (!found) return missing;
  const { id: templateId, ref, snap } = found;
  const data = snap.data() as DocAclData & Record<string, unknown>;
  const proof = await linkProofFor(ref, data, caller, k);
  if (!(await loadReadAccess(db, data, caller, proof))) return missing;
  if (kindOf(data) !== "template") return { status: 409, error: `"${String(data.title ?? templateId)}" is not a template` };
  const version = String(data.currentVersion ?? "");
  const v = version ? (await ref.collection("versions").doc(version).get()).data() : undefined;
  if (!v || typeof v.entry !== "string") return { status: 409, error: `"${String(data.title ?? templateId)}" has no published version` };
  const design = (await readBinding(db, templateId))?.design?.id ?? null;
  return {
    id: templateId,
    version,
    title: String(data.title ?? templateId),
    format: v.format === "markdown" ? "markdown" : "html",
    entry: v.entry,
    ...(typeof v.sourceEntry === "string" ? { sourceEntry: v.sourceEntry } : {}),
    files: storedFiles(templateId, v),
    design,
  };
}

interface Download {
  file(name: string): { download(): Promise<[Buffer, ...unknown[]]> };
}

async function readText(bucket: Download, templateId: DocId, files: readonly VersionFile[], rel: string): Promise<string | null> {
  const f = files.find((x) => x.rel === rel);
  if (!f?.sha256) return null;
  const [data] = await bucket.file(blobKey(templateId, f.sha256)).download();
  return data.toString("utf8");
}

export type UseResult = PublishResult & {
  template: { id: string; version: string; title: string };
  design?: DesignBinding;
  designPassedOver?: string;
  unpublished: boolean;
};

/**
 * A new document from a template (§26). With `content`, a document whose
 * first version is the template's files with that page in place of its own;
 * without, a copy only its owner can open, at version 0, to fill in and
 * publish, whose first publish is its version 1. Either way it starts with
 * the "Working on a document made from it" part of the template's AGENTS.md,
 * unless the agent sends its own, and wears the design the rules choose.
 */
export async function useTemplate(args: {
  db: Db;
  caller: Caller;
  actor: Actor;
  template: unknown;
  k?: string | null;
  content?: string;
  files?: BundleEntry[];
  title?: string;
  folderId?: unknown;
  design?: string | null;
  note?: string;
  docId?: string;
  bucket?: Download;
}): Promise<UseResult | DesignRefusal | { status: 400; error: string }> {
  const { db, caller } = args;
  const tpl = await readTemplate(db, caller, args.template, args.k ?? null);
  if ("status" in tpl) return tpl;
  const target = await resolveFolderTarget(db, args.folderId, caller, "document");
  if (!target.ok) return { status: target.status === 404 ? 404 : target.status === 403 ? 403 : target.status === 409 ? 409 : 400, error: target.error };

  const bucket = args.bucket ?? (contentBucket() as unknown as Download);
  const at = pagePath({ entry: tpl.entry, format: tpl.format, ...(tpl.sourceEntry ? { sourceEntry: tpl.sourceEntry } : {}) });
  const title = (args.title ?? "").trim().slice(0, 200) || tpl.title;
  const page = args.content ?? retitlePage(tpl.format, (await readText(bucket, tpl.id, tpl.files, at)) ?? "", title);
  const sentAgents = args.files?.find((f) => f.rel === AGENTS_FILE);
  const templateAgents = await readText(bucket, tpl.id, tpl.files, AGENTS_FILE);
  const agents = sentAgents ? null : templateAgents ? workingPart(templateAgents) : null;

  // The template's files are carried, by name; its page, its instructions and its
  // design are what the new document gets its own of, and its method is the
  // template's: how a document is made from it, not part of one.
  const carried = tpl.files.filter((f) => f.rel !== at && f.rel !== AGENTS_FILE && f.rel !== METHOD_FILE && !f.rel.startsWith(`${DESIGN_DIR}/`) && !(tpl.format === "markdown" && f.rel === tpl.entry));
  const base: BaseBundle = {
    entry: tpl.entry,
    format: tpl.format,
    ...(tpl.sourceEntry ? { sourceEntry: tpl.sourceEntry } : {}),
    files: carried.map((f) => ({ rel: f.rel, size: f.size ?? 0, sha256: f.sha256 ?? "" })),
  };
  const overlay: NextFile[] = [
    { rel: at, data: Buffer.from(page, "utf8") },
    ...(agents ? [{ rel: AGENTS_FILE, data: Buffer.from(agents, "utf8") }] : []),
    ...(args.files ?? []).filter((f) => f.rel !== at),
  ];
  const compiled = compileOverlay(base, overlay, title, MAX_VERSION_BYTES);
  if ("error" in compiled) return { status: 400, error: compiled.error };

  const dressed = await designForNew(db, caller, compiled, {
    chosen: args.design,
    folderId: target.id,
    template: tpl.design,
    title,
  });
  if ("status" in dressed) return dressed;
  const unpublished = args.content === undefined;
  const used = { id: tpl.id, version: tpl.version, title: tpl.title };
  const published = await publishNewDocument({
    db,
    actor: args.actor,
    ownerEmail: caller.emailLower,
    ownerUid: caller.uid,
    compiled: dressed.compiled,
    copies: [...carried, ...dressed.copies],
    binding: dressed.binding,
    template: used,
    ...(unpublished ? { unpublished: { template: tpl.id } } : {}),
    title,
    folderId: target.id,
    parentMembership: target.membership,
    ...(args.docId ? { docId: args.docId } : {}),
    ...(args.note && !unpublished ? { note: args.note } : {}),
  });
  // Uses are counted for the template's owner, as forks are, and never named (§21).
  await docRef(db, tpl.id).set({ stats: { uses: FieldValue.increment(1) } }, { merge: true });
  await db.collection("users").doc(caller.uid).set({ templatesUsed: FieldValue.arrayUnion(tpl.id) }, { merge: true });
  return {
    ...published,
    template: used,
    unpublished,
    ...(dressed.binding ? { design: dressed.binding } : {}),
    ...(dressed.passedOver ? { designPassedOver: dressed.passedOver } : {}),
  };
}

/**
 * A copy's first publish (§26): its version 1 from what its owner made of it,
 * the draft, or from the copy as it is when they changed nothing. Then it is
 * no longer its owner's alone: its folder's members read it as they read
 * anything filed there. Version 0, the template's copy, is taken away, so no
 * version of the document is ever the template.
 */
export async function publishFirst(args: {
  db: Db;
  docRef: admin.firestore.DocumentReference;
  caller: Caller;
  actor: Actor;
  note?: string;
}): Promise<CommitOutcome> {
  const { db, docRef, actor } = args;
  const data = (await docRef.get()).data();
  if (!data?.unpublished) return { status: 409, body: { error: "this document is already published" } };
  if (!canManageSharing(data as DocAclData, args.caller.emailLower)) return { status: 403, body: { error: "only its owner can publish it the first time" } };
  let outcome: CommitOutcome | null = null;
  if (data.draft) {
    outcome = await commitDraft({ db, docRef, baseVersion: "v0", draft: data.draft, emailLower: args.caller.emailLower, actor, ...(args.note ? { note: args.note } : {}) });
    if (outcome.status !== 200) return outcome;
    if (outcome.body.deduped === true) outcome = null;
  }
  if (!outcome) {
    // Nothing changed: version 1 names version 0's files, which are stored already.
    const v0 = (await docRef.collection("versions").doc("v0").get()).data();
    if (!v0) return { status: 409, body: { error: "this copy has nothing to publish" } };
    await db.runTransaction(async (tx) => {
      const now = (await tx.get(docRef)).data();
      if (now?.currentVersion !== "v0") throw new Error("CONFLICT");
      const { publishedAt: _at, publishedBy: _by, publishedByEmail: _email, versionId: _id, label: _label, note: _note, unpublished: _copy, ...rest } = v0;
      tx.set(docRef.collection("versions").doc("v1"), {
        ...rest,
        versionId: "v1",
        label: "v1",
        parentVersion: null,
        origin: "edit",
        publishedBy: actor,
        publishedByEmail: args.caller.emailLower,
        publishedAt: FieldValue.serverTimestamp(),
        ...(args.note ? { note: args.note } : {}),
      });
      tx.set(docRef, { currentVersion: "v1", updatedAt: FieldValue.serverTimestamp(), stats: { commits: FieldValue.increment(1) } }, { merge: true });
    });
    outcome = { status: 200, body: { versionId: "v1" } };
  }
  await persistDocMembership(db, docRef, () => ({ unpublished: null }));
  await docRef.collection("versions").doc("v0").delete();
  return outcome;
}

/** True for a page that loads anything from another site, which a template may not (§26). */
export function templateRefusal(files: readonly NextFile[], externalFetches: (text: string) => string[]): string | null {
  for (const f of files) {
    if (!inHand(f) || !/\.(html?|md|markdown|css|svg)$/i.test(f.rel)) continue;
    const found = externalFetches(f.data.toString("utf8"));
    if (found.length) return `${f.rel} has ${found[0]} that loads from another site. A template spreads into other people's documents, so it carries everything it shows`;
  }
  return null;
}

