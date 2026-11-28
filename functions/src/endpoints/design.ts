// SPDX-License-Identifier: Apache-2.0
// POST /design: restyle a document, set a folder's design, and say which design a document wears (SPEC §2, §25).

import type { Request } from "firebase-functions/v2/https";
import type { Response } from "express";
import { actorFrom } from "../lib/actor";
import { canEdit, canManageSharing, frozenWrite, isDocEditor, type DocAclData } from "../lib/acl";
import type { Principal } from "../lib/auth";
import { readBinding, readDesign, setFolderDesign } from "../lib/design/apply";
import { restyleDocument } from "../lib/design/restyle";
import { linkProofFor } from "../lib/linkgrant";
import { versionNote } from "../lib/publish";
import { badRequest, jsonBody, safeSegment } from "../lib/http";
import { db, refusal } from "./runtime";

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

  const docId = typeof body?.docId === "string" ? body.docId : "";
  if (!safeSegment(docId)) {
    badRequest(res, "docId is required");
    return;
  }
  const ref = db().collection("docs").doc(docId);
  const snap = await ref.get();
  if (!snap.exists) {
    res.status(404).end();
    return;
  }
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
        : { ...binding.design, available: true, current: now.version, outOfDate: now.version !== binding.design.version, ...(await latestNote(binding.design.id, now.version)) };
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

  badRequest(res, 'op must be "restyle", "folder" or "binding"');
}

/** The note on a design's current version, for the out-of-date chip: "Acme design updated: <note>". */
async function latestNote(designId: string, version: string): Promise<{ note?: string }> {
  const v = (await db().collection("docs").doc(designId).collection("versions").doc(version).get()).data();
  return typeof v?.note === "string" && v.note ? { note: v.note } : {};
}
