// SPDX-License-Identifier: Apache-2.0
// POST /design: restyle a document, set a folder's design, and say which design a document wears (SPEC §2, §25).

import type { Request } from "firebase-functions/v2/https";
import type { Response } from "express";
import { actorFrom } from "../lib/actor";
import { canEdit, canManageSharing, frozenWrite, isDocEditor, isUnpublished, type DocAclData } from "../lib/acl";
import type { Principal } from "../lib/auth";
import { readBinding, readDesign, setFolderDesign } from "../lib/design/apply";
import { restyleDocument } from "../lib/design/restyle";
import { linkProofFor } from "../lib/linkgrant";
import { reviseDocument, versionNote } from "../lib/publish";
import { AGENTS_STARTER, htmlToSource, isEditableFile, sourceToHtml, TEMPLATE_AGENTS_STARTER } from "../lib/design/sourcefile";
import { previewDesignEdit, previewInDesign } from "../lib/design/previews";
import { AGENTS_FILE } from "../lib/instructions";
import { kindOf } from "../lib/folders";
import { loadReadAccess } from "../lib/reach";
import { openThreadsRefusal } from "../lib/draft";
import { versionObjectKey } from "../lib/storage";
import { badRequest, jsonBody, safeSegment } from "../lib/http";
import { bucket, db, refusal } from "./runtime";
import { docRef, resolveDoc, type DocId } from "../lib/address";

type Body = Record<string, unknown> | null;

/**
 * One function's path, not a function of its own (`createDoc` answers it, as
 * it answers `/media`): restyling mints a version, so it runs where publishing
 * does, with the same time allowed, and needs no grant of its own to deploy.
 */
export async function handleDesign(req: Request, res: Response, caller: Principal): Promise<void> {
  const body = jsonBody(req) as Body;
  const op = body?.op;
  if (op === "folder") {
    const result = await setFolderDesign(db(), caller, body?.folderId, body?.design ?? null);
    if ("status" in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(200).json(result);
    return;
  }

  const asked = typeof body?.docId === "string" ? body.docId : "";
  if (!safeSegment(asked)) {
    badRequest(res, "docId is required");
    return;
  }
  const found = await resolveDoc(db(), asked);
  if (!found) {
    res.status(404).end();
    return;
  }
  const { id: docId, ref, snap } = found;
  const data = snap.data() as DocAclData & Record<string, unknown>;
  const k = typeof body?.k === "string" ? body.k : null;
  const proof = await linkProofFor(ref, data, caller, k);

  if (op === "binding") {
    // The design is its owner's and editors' to see; the template it came from, its owner's alone (§26).
    if (!isDocEditor(data, caller.uid, caller.emailLower)) {
      res.status(refusal(data, caller, proof)).end();
      return;
    }
    const binding = await readBinding(db(), docId);
    const owner = canManageSharing(data, caller.emailLower);
    const out: Record<string, unknown> = { docId };
    if (binding?.design) {
      const now = await readDesign(db(), caller, binding.design.id);
      out.design = "status" in now
        ? { ...binding.design, available: false }
        : { ...binding.design, available: true, current: now.version, outOfDate: now.version !== binding.design.version, ...(await latestNote(now.id, now.version)) };
    }
    if (owner && binding?.template) out.template = binding.template;
    res.status(200).json(out);
    return;
  }

  if (op === "restyle") {
    if (!canEdit(data, caller, proof)) {
      res.status(refusal(data, caller, proof)).end();
      return;
    }
    const frozen = frozenWrite(data, Date.now());
    if (frozen) {
      res.status(409).json(frozen);
      return;
    }
    const baseVersion = typeof body?.baseVersion === "string" ? body.baseVersion : "";
    if (baseVersion !== data.currentVersion) {
      res.status(409).json({ error: `the document is at ${String(data.currentVersion)} now, not ${baseVersion}: reload, then restyle`, currentVersion: data.currentVersion });
      return;
    }
    const note = versionNote(body?.note);
    if (typeof note === "object") {
      badRequest(res, note.error);
      return;
    }
    const design = body?.design === null || body?.design === "none" ? null : body?.design;
    if (design !== null && typeof design !== "string") {
      badRequest(res, "design is a design system's id, or null to take the design off");
      return;
    }
    const result = await restyleDocument({
      db: db(),
      docRef: ref,
      caller,
      actor: actorFrom(caller, req),
      authorEmail: caller.emailLower,
      baseVersion,
      design,
      ...(note ? { note } : {}),
      k,
    });
    if ("status" in result) {
      const { status, ...rest } = result;
      res.status(status).json(rest);
      return;
    }
    if ("error" in result) {
      badRequest(res, result.error);
      return;
    }
    res.status(200).json({ docId, ...result });
    return;
  }

  // A document in a design it does not wear yet, for the Design… dialog and the Use panel (§25). Stored nowhere.
  if (op === "preview") {
    if (!(await loadReadAccess(db(), data, caller, proof))) {
      res.status(404).end();
      return;
    }
    const design = body?.design === null || body?.design === "none" ? null : body?.design;
    if (design !== null && typeof design !== "string") {
      badRequest(res, "design is a design system's id, or null for none");
      return;
    }
    const result = await previewInDesign({ db: db(), docRef: ref, caller, design, k });
    if ("status" in result) {
      const { status, ...rest } = result;
      res.status(status).json(rest);
      return;
    }
    if ("error" in result) {
      badRequest(res, result.error);
      return;
    }
    res.status(200).json({ docId, ...result });
    return;
  }

  // A design's page with one source file edited and not saved, and its checks, for the editor's Preview (§25).
  if (op === "file-preview") {
    if (!isDocEditor(data, caller.uid, caller.emailLower)) {
      res.status(refusal(data, caller, proof)).end();
      return;
    }
    const path = body?.path;
    if (path !== "DESIGN.md" && path !== "VOICE.md") {
      badRequest(res, "path is DESIGN.md or VOICE.md");
      return;
    }
    if (typeof body?.html !== "string") {
      badRequest(res, "html is the edited page");
      return;
    }
    const result = await previewDesignEdit({ docRef: ref, path, html: body.html });
    if ("error" in result) {
      res.status(200).json({ docId, error: result.error, ...("findings" in result && result.findings ? { findings: result.findings } : {}) });
      return;
    }
    res.status(200).json({ docId, ...result });
    return;
  }

  // One source file of the current version, for the instructions panel and the source editor (§25, §26).
  if (op === "file" || op === "file-save") {
    // Who may ask comes first, so a refusal says nothing about the document
    // to someone who cannot read it. Readers see what their agents will be
    // told; changing what a document is made of is its editors' own, as
    // files sent to update_document are.
    if (op === "file" ? !(await loadReadAccess(db(), data, caller, proof)) : !isDocEditor(data, caller.uid, caller.emailLower)) {
      res.status(op === "file" ? 404 : refusal(data, caller, proof)).end();
      return;
    }
    const path = body?.path;
    if (!isEditableFile(path)) {
      badRequest(res, "path is DESIGN.md, VOICE.md or AGENTS.md");
      return;
    }
    if (path !== AGENTS_FILE && kindOf(data) !== "design") {
      badRequest(res, `${path} is a design system's file`);
      return;
    }
    if (op === "file-save" && isUnpublished(data)) {
      res.status(409).json({ error: "this copy of a template is not published yet: publish it first" });
      return;
    }
    const current = String(data.currentVersion ?? "");
    const v = (await ref.collection("versions").doc(current).get()).data();
    if (!v) {
      res.status(409).json({ error: "this document has no current version" });
      return;
    }
    const key = versionObjectKey(docId, current, v, path);
    const stored = key ? await bucket().file(key).download().then(([b]) => b.toString("utf8"), () => null) : null;
    // An AGENTS.md not there yet opens as the lean shape; a template's, in its two tagged parts (§26).
    const starter = path !== AGENTS_FILE ? "" : kindOf(data) === "template" ? TEMPLATE_AGENTS_STARTER : AGENTS_STARTER;

    if (op === "file") {
      res.status(200).json({
        docId,
        path,
        version: current,
        exists: stored !== null,
        markdown: stored ?? starter,
        html: sourceToHtml(stored ?? starter, String(data.title ?? docId)),
      });
      return;
    }

    const frozen = frozenWrite(data, Date.now());
    if (frozen) {
      res.status(409).json(frozen);
      return;
    }
    if (body?.baseVersion !== current) {
      res.status(409).json({ error: `the document is at ${current} now, not ${String(body?.baseVersion)}: your edit is kept; reload to see what changed`, currentVersion: current });
      return;
    }
    const note = versionNote(body?.note);
    if (typeof note === "object") {
      badRequest(res, note.error);
      return;
    }
    if (typeof body?.html !== "string") {
      badRequest(res, "html is the edited page");
      return;
    }
    // A change to how a document is worked on waits for the review, as a restyle does.
    const held = await openThreadsRefusal(ref, current);
    if (held) {
      res.status(409).json({ ...held, error: `saving ${path} waits for the review: ${held.error}` });
      return;
    }
    const text = htmlToSource(body.html, stored ?? starter);
    const result = await reviseDocument({
      db: db(),
      docRef: ref,
      baseVersion: current,
      title: String(data.title ?? docId),
      overlay: { files: [{ rel: path, data: Buffer.from(text, "utf8") }] },
      actor: actorFrom(caller, req),
      authorEmail: caller.emailLower,
      editorsOnly: true,
      ...(note ? { note } : {}),
    });
    if ("status" in result) {
      const { status, ...rest } = result;
      res.status(status).json(rest);
      return;
    }
    if ("error" in result) {
      badRequest(res, result.error);
      return;
    }
    res.status(200).json({ docId, path, ...result });
    return;
  }

  badRequest(res, 'op must be "restyle", "folder", "binding", "preview", "file", "file-preview" or "file-save"');
}

/** The note on a design's current version, for the out-of-date chip: "Acme design updated: <note>". */
async function latestNote(designId: DocId, version: string): Promise<{ note?: string }> {
  const v = (await docRef(db(), designId).collection("versions").doc(version).get()).data();
  return typeof v?.note === "string" && v.note ? { note: v.note } : {};
}
