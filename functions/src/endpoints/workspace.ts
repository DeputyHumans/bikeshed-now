// SPDX-License-Identifier: Apache-2.0
// The workspace: suggestions, upload, folders, organizing and forking (SPEC §2, §13, §21, §22).

import { onRequest, type Request } from "firebase-functions/v2/https";
import { MAX_BUNDLE_BYTES, MAX_BUNDLE_FILES, MAX_MEDIA_FILE_BYTES, UPLOAD_CHUNK_BYTES, isEmulated } from "../config";
import { resourceOrigin } from "../oauth/metadata";
import { checkSessionRequest, openSession, readPublishLists, readStaged, stagingRefusal, type StagedFile, type StagingBucket } from "../lib/staging";
import { blobKey } from "../lib/storage";
import { PublishRefusal } from "../lib/publish";
import type { ListedFile } from "../lib/hash";
import { getAccess, setAccess as changeAccess, organizeFolder, refuseSyncedName, renameFile } from "../lib/management";
import { listTrash, restoreDocument, restoreFolder, trashDocument, trashFolder } from "../lib/trash";
import {
  canEdit,
  canRead,
  canSuggest,
  frozenWrite,
  isDocApprover,
  isDocEditor,
  isUnpublished,
  UNPUBLISHED_WRITE,
  type DocAclData,
} from "../lib/acl";
import { actorFrom, resolveCaller } from "../lib/actor";
import { publishNewDocument, reviseDocument, versionNote } from "../lib/publish";
import { compileUpload, designResult } from "../lib/design/bundle";
import { handleDesign } from "./design";
import { handleTemplate } from "./template";
import { designForNew } from "../lib/design/restyle";
import { templateRefusal, useTemplate } from "../lib/templates";
import { templateAgentsWarnings } from "../lib/instructions";
import { externalFetches } from "../lib/design/fetches";
import {
  SUGGESTION_COLOR,
  changeSuggestion,
  createSuggestion,
  isDecisionOp,
  parseAnchor,
  parseNote,
} from "../lib/suggestions";
import { extractBundle, extractLoose, safeBundleRelPath, type BundleEntry, type ExtractedBundle } from "../lib/bundle";
import type { Principal } from "../lib/auth";
import {
  createFolderRecord,
  BAD_DOC_ID,
  isValidDocId,
  resolveFolderTarget,
  kindOfSpace,
} from "../lib/folders";
import { forkDocument, lineageFor } from "../lib/fork";
import { linkProofFor } from "../lib/linkgrant";
import { renameDocument } from "../lib/rename";
import { documentAudience, filedIn } from "../lib/audience";
import { encodeCursor, headCursor, saveCursor } from "../lib/events";
import {
  badRequest,
  jsonBody,
  noStore,
  rawBuffer,
  rejectMethod,
  safeSegment,
  strParam,
} from "../lib/http";
import { db, bucket, refusal, MAILING, MINTING, PLAIN, ROOM_TO_WORK } from "./runtime";
import { reportError } from "../lib/report";
import { managementFailure } from "./sharing";
import { fileDocument } from "../lib/placements";
import { markerOf } from "../lib/github/marker";
import { FILE_NAME_EDITORS, NO_FILE_NAME } from "../lib/github/names";
import { changeAddress, docRef as docRefOf, isAddressRefusal, refusalResponse, resolveDoc, retireAddress, type ClaimBucket, type DocId, type ResolvedDoc } from "../lib/address";

// ---------------------------------------------------------------------------
// Workspace: upload, folders, organize, fork
// ---------------------------------------------------------------------------


/**
 * POST /suggestion — every change to a suggested edit (SPEC §22).
 *
 * `{ op, docId, versionId, k?, … }`, where `op` is
 *
 *   create    `anchor, replacement, note?`  anyone who may suggest, any channel
 *   revise    `annId, replacement, note?`   its author, any channel
 *   withdraw  `annId`                       its author, any channel
 *   claim     `annId, replacement?`         an approver, in the app
 *   release   `annId`                       an approver, their own claim, in the app
 *   accept    `annId, replacement?`         an approver, in the app, after applying it
 *   reject    `annId, reason?`              an approver, in the app
 *
 * A claim or an accept that names the replacement being applied is refused
 * when its author has changed it since: what goes into the draft and what is
 * recorded as accepted are then the same text.
 *
 * The only path that writes the `suggestion` field; the rules refuse every
 * client write that names it. Here, claim, release, accept and reject come
 * from the app alone: an accept on this endpoint records what the approver's
 * browser has already applied, which a token cannot have done. An agent
 * decides through its own tools, which check the same role (ADR 0015).
 * Revise and withdraw change only the caller's own pending proposal and
 * destroy nothing (the earlier text is kept, and a withdrawn thread stays), so
 * a token may do either.
 *
 * `accept` does not apply anything. The approver's browser has already made
 * the change in their editing session and saved the draft; this records the
 * decision, and refuses when there is no draft of this version for the change
 * to be in (ADR 0013).
 */
export const manageSuggestion = onRequest(PLAIN, async (req, res) => {
  noStore(res); // before any branch can return — see noStore()
  if (rejectMethod(req, res, ["POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }

  const body = (jsonBody(req) ?? {}) as Record<string, unknown>;
  const op = body.op;
  if (op !== "create" && !isDecisionOp(op)) {
    badRequest(res, "op must be create, revise, withdraw, claim, release, accept or reject");
    return;
  }
  const asked = typeof body.docId === "string" ? body.docId : "";
  const versionId = typeof body.versionId === "string" ? body.versionId : "";
  if (!asked || !safeSegment(asked) || !versionId || !safeSegment(versionId)) {
    badRequest(res, "invalid or missing docId or versionId");
    return;
  }

  const found = await resolveDoc(db(), asked);
  if (!found) {
    res.status(404).end();
    return;
  }
  const { ref, snap } = found;
  const data = snap.data() as DocAclData & {
    currentVersion?: string;
    draft?: { baseVersion?: unknown } | null;
  };
  const proof = await linkProofFor(ref, data, caller, typeof body.k === "string" ? body.k : null);
  if (!canRead(data, caller, proof)) {
    res.status(refusal(data, caller, proof)).end();
    return;
  }
  // Frozen for everyone, the owner included, as every other write is.
  const frozen = frozenWrite(data, Date.now());
  if (frozen) {
    res.status(409).json(frozen);
    return;
  }
  const actor = actorFrom(caller, req);
  const author = { uid: caller.uid, emailLower: caller.emailLower };

  if (op === "create") {
    if (!canSuggest(data, caller, proof)) {
      res.status(403).json({ error: "You can read this document, but not suggest edits to it." });
      return;
    }
    if (data.currentVersion !== versionId) {
      res.status(409).json({
        error: "This document has a newer version. Reload, then suggest the edit on it.",
        currentVersion: data.currentVersion,
      });
      return;
    }
    const anchor = parseAnchor(body.anchor);
    if ("error" in anchor) {
      badRequest(res, anchor.error);
      return;
    }
    if (typeof body.replacement !== "string") {
      badRequest(res, "replacement must be a string; send an empty one to suggest a deletion");
      return;
    }
    const note = parseNote(body.note);
    if (typeof note !== "string") {
      badRequest(res, note.error);
      return;
    }
    const created = await createSuggestion({
      db: db(),
      docRef: ref,
      versionId,
      anchor,
      replacement: body.replacement,
      note,
      author,
      actor,
      color: SUGGESTION_COLOR,
    });
    if ("status" in created) {
      const { status, ...rest } = created;
      res.status(status).json(rest);
      return;
    }
    res.status(200).json({ annId: created.annId, versionId });
    return;
  }

  // Everything else changes a suggestion that exists.
  const annId = typeof body.annId === "string" ? body.annId : "";
  if (!annId || !safeSegment(annId)) {
    badRequest(res, "invalid or missing annId");
    return;
  }
  const deciding = op === "claim" || op === "release" || op === "accept" || op === "reject";
  if (deciding && actor.channel !== "web") {
    res.status(403).json({
      error:
        "Through this endpoint a suggestion is decided in the app. An agent decides one with accept_suggestion or reject_suggestion.",
    });
    return;
  }
  if (deciding && !isDocApprover(data, caller.uid, caller.emailLower)) {
    res.status(403).json({ error: "Only the owner or an approver can accept or reject a suggestion." });
    return;
  }
  if (data.currentVersion !== versionId) {
    res.status(409).json({
      error: "This document has a newer version, so this suggestion can no longer be applied.",
      currentVersion: data.currentVersion,
    });
    return;
  }
  if (op === "accept" && data.draft?.baseVersion !== versionId) {
    res.status(409).json({
      error: "Apply the suggestion in the editor first: there is no draft of this version for it to be in.",
    });
    return;
  }
  const note = parseNote(body.note);
  if (typeof note !== "string") {
    badRequest(res, note.error);
    return;
  }
  if ((op === "revise" || op === "claim" || op === "accept") && body.replacement !== undefined && typeof body.replacement !== "string") {
    badRequest(res, "replacement must be a string");
    return;
  }
  if (op === "revise" && typeof body.replacement !== "string") {
    badRequest(res, "replacement must be a string; send an empty one to suggest a deletion");
    return;
  }

  const changed = await changeSuggestion({
    db: db(),
    docRef: ref,
    versionId,
    annId,
    op,
    caller: author,
    actor,
    maySuggest: canSuggest(data, caller, proof),
    replacement: typeof body.replacement === "string" ? body.replacement : undefined,
    note,
    reason: typeof body.reason === "string" ? body.reason : undefined,
  });
  if ("status" in changed) {
    const { status, ...rest } = changed;
    res.status(status).json(rest);
    return;
  }
  res.status(200).json(changed);
});

/**
 * POST /publish (createDoc) — a NEW document from a browser upload.
 *
 * The raw request body is the file; metadata rides in the query string. Created
 * `trusted: false`: the uploader is not necessarily the author, so the viewer
 * sandboxes its scripts until somebody with standing says otherwise (SPEC §6c).
 *
 * With `?update=<docId>` it publishes a new version of that document instead.
 * See `updateFromUpload`.
 */
export const createDoc = onRequest({ ...MINTING, ...ROOM_TO_WORK }, async (req, res) => {
  // The catalogue answers signed-out readers and GETs, so it is asked before either check (SPEC §26).
  if (req.path === "/template" || req.path === "/templates.md") {
    await handleTemplate(req, res);
    return;
  }
  if (rejectMethod(req, res, ["POST"])) return;
  // Every answer here is the caller's own, and a session URL is a secret.
  noStore(res);
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }
  if (req.path === "/media") {
    await openMediaSession(req, res, caller);
    return;
  }
  if (req.path === "/design") {
    await handleDesign(req, res, caller);
    return;
  }

  const updating = strParam(req, "update");
  // The document an update names, found once: its staged uploads, the files it
  // already stores and the update itself are all its own id's from here on.
  const updated = updating && safeSegment(updating) ? await resolveDoc(db(), updating) : null;
  const merging = strParam(req, "merge") === "1";
  // Large media sent through sessions, and files the document already stores
  // that the client chose not to send again (SPEC §2, §24), named in the
  // address or, when there are too many for it, on the body's first line.
  const lists = readPublishLists(req.query as Record<string, unknown>, rawBuffer(req));
  if ("error" in lists) {
    badRequest(res, lists.error);
    return;
  }
  const { media: stagingIds, have: haves } = lists;
  if (stagingIds.length > MAX_STAGED) {
    badRequest(res, `a publish names at most ${MAX_STAGED} staged uploads, as many as a version holds files`);
    return;
  }
  if (haves.length > MAX_BUNDLE_FILES) {
    badRequest(res, `a publish names at most ${MAX_BUNDLE_FILES} files the document already stores`);
    return;
  }
  if (haves.length > 0 && !updating) {
    badRequest(res, "have names files a document already stores, so it needs update=<id>");
    return;
  }
  // An update of nothing has no uploads or stored files to check: it is refused below, as the update.
  const staged = stagingIds.length === 0 || (updating && !updated) ? { files: [] as StagedFile[] } : await readStaged({
    bucket: bucket() as unknown as StagingBucket,
    uid: caller.uid,
    docId: updated ? updated.id : null,
    stagingIds,
  });
  if ("tooLarge" in staged) {
    badRequest(res, staged.error);
    return;
  }
  if ("error" in staged) {
    res.status(409).json(staged);
    return;
  }
  const kept = updated ? await readHaves(updated.id, haves) : { files: [] as ListedFile[] };
  if ("error" in kept) {
    badRequest(res, kept.error);
    return;
  }
  const extra: ListedFile[] = [...staged.files.map((f) => ({ rel: f.rel, size: f.size, sha256: f.sha256 })), ...kept.files];
  const stagedInput = staged.files.length > 0 ? { staged: { bucket: bucket() as unknown as StagingBucket, files: staged.files } } : {};

  const buffer = lists.body;
  const empty = !buffer || buffer.length === 0;
  // Laying staged media over a version needs no body; anything else does.
  if (empty && !(merging && updating && extra.length > 0)) {
    badRequest(res, "no file uploaded");
    return;
  }
  const wantedId = strParam(req, "id");
  if (wantedId && !isValidDocId(wantedId)) {
    badRequest(res, BAD_DOC_ID);
    return;
  }
  const filename = strParam(req, "filename");

  // Loose files laid over the current version, each replacing the file of the
  // same name or added, everything else kept (SPEC §2): what dropping a new
  // screenshot on a document means. The body is a .zip of them.
  if (merging) {
    if (!updating) {
      badRequest(res, "merge lays files over a document's current version, so it needs update=<id>");
      return;
    }
    const loose = empty ? { files: [] as BundleEntry[] } : extractLoose(buffer as Buffer, MAX_BUNDLE_BYTES);
    if ("error" in loose) {
      badRequest(res, loose.error);
      return;
    }
    await updateFromUpload(req, res, caller, updating, updated, { overlay: { files: [...loose.files, ...extra], byName: true }, ...stagedInput });
    return;
  }

  const extracted = extractBundle(buffer as Buffer, filename, MAX_BUNDLE_BYTES);
  if ("error" in extracted) {
    badRequest(res, extracted.error);
    return;
  }

  if (updating) {
    await updateFromUpload(req, res, caller, updating, updated, { extracted, extra, ...stagedInput });
    return;
  }

  const note = versionNote(strParam(req, "note") || undefined);
  if (typeof note === "object") {
    badRequest(res, note.error);
    return;
  }
  const fileBase = filename.replace(/\.[^./\\]+$/, "");
  const designParam = strParam(req, "design");
  const designChoice = designParam === "" ? undefined : designParam === "none" ? null : designParam;

  // A document made from a template, its page uploaded (§26): the template's files with this page.
  const templateId = strParam(req, "template");
  if (templateId) {
    if (extracted.archive) {
      badRequest(res, "a document made from a template sends its page alone; the template brings the rest");
      return;
    }
    const sent = extracted.files.find((f) => f.rel === extracted.entry);
    const made = await useTemplate({
      db: db(),
      caller,
      actor: actorFrom(caller, req),
      template: templateId,
      content: sent?.data.toString("utf8") ?? "",
      title: strParam(req, "title") || fileBase,
      folderId: strParam(req, "folderId"),
      design: designChoice,
      ...(note ? { note } : {}),
      ...(wantedId ? { docId: wantedId } : {}),
    });
    if ("status" in made) {
      res.status(made.status).json({ error: made.error });
      return;
    }
    // Where it is filed and who can read it there, as any publish says (§2): without
    // the first, the CLI told an agent a document filed in a folder was at the root.
    const data = ((await docRefOf(db(), made.docId).get()).data() ?? {}) as DocAclData & Record<string, unknown>;
    const folderId = typeof data.folderId === "string" ? data.folderId : null;
    const [paths, access] = await Promise.all([
      folderId ? filedIn(db(), caller, [folderId]).catch(() => new Map()) : Promise.resolve(new Map()),
      documentAudience(db(), caller, data).catch(() => null),
    ]);
    res.status(200).json({ ...made, filedIn: (folderId && paths.get(folderId)) || null, ...(access ? { access } : {}) });
    return;
  }

  // The space it is uploaded into says what it is: a template, or a design system that must be one (§26).
  const space = kindOfSpace(strParam(req, "space") || undefined);
  if (space && typeof space === "object") {
    badRequest(res, space.error);
    return;
  }
  // A root DESIGN.md with front matter makes a design system, whose page Bikeshed writes (§25).
  const compiled = await compileUpload(extracted, strParam(req, "title") || fileBase || "Untitled document", { asDesign: space === "design" });
  if ("error" in compiled) {
    badRequest(res, compiled.error);
    return;
  }
  const asTemplate = space === "template";
  if (asTemplate && compiled.design) {
    badRequest(res, "a design system is not a template: upload it into Design systems");
    return;
  }
  if (asTemplate) {
    const loads = templateRefusal(compiled.files, externalFetches);
    if (loads) {
      badRequest(res, loads);
      return;
    }
  }
  // A template whose AGENTS.md lacks its tagged parts is made, and told (§26).
  const warnings = asTemplate ? templateAgentsWarnings(compiled.files, { kind: "template", agentsTagged: true }) : [];
  // Compiled first, because what it turned out to be decides which space's folders may hold it (§26).
  const target = await resolveFolderTarget(db(), strParam(req, "folderId"), caller, compiled.design ? "design" : asTemplate ? "template" : "document");
  if (!target.ok) {
    res.status(target.status).json({ error: target.error });
    return;
  }

  // Which design it wears: the one asked for (`design=<id>`, or `none`), else its folder's (§25).
  const dressed = await designForNew(db(), caller, compiled, {
    chosen: designChoice,
    folderId: target.id,
    title: strParam(req, "title") || compiled.title,
  });
  if ("status" in dressed) {
    res.status(dressed.status).json({ error: dressed.error });
    return;
  }
  const result = await publishNewDocument({
    db: db(),
    actor: actorFrom(caller, req),
    ownerEmail: caller.emailLower,
    ownerUid: caller.uid,
    compiled: dressed.compiled,
    copies: dressed.copies,
    binding: dressed.binding,
    ...(asTemplate ? { kind: "template" as const } : {}),
    ...stagedInput,
    title: strParam(req, "title") || compiled.title,
    folderId: target.id,
    parentMembership: target.membership,
    parentMarker: target.marker,
    marking: strParam(req, "marking") ? jsonParam(req, "marking") : undefined,
    ...(wantedId ? { docId: wantedId } : {}),
    ...(note ? { note } : {}),
  }).catch((e: Error) => e);

  if (result instanceof PublishRefusal) {
    badRequest(res, result.message);
    return;
  }
  if (result instanceof Error) {
    await reportError(result, "create");
    res.status(500).json({ error: "could not create the document" });
    return;
  }
  // Where it landed and who can read it there, as publish_document says it, so
  // `bikeshed publish --json` can tell a person the same thing. The document
  // exists by now: a failed read here costs the description, never the publish.
  const told = await (async () => {
    try {
      const docRef = docRefOf(db(), result.docId);
      const data = (await docRef.get()).data() ?? {};
      const [paths, access, head] = await Promise.all([
        filedIn(db(), caller, [target.id]),
        documentAudience(db(), caller, data),
        headCursor(docRef),
      ]);
      // Where `bikeshed changes` starts watching: nothing after this is missed.
      const cursor = encodeCursor(head);
      if (caller.tokenId) await saveCursor(db(), caller.uid, caller.tokenId, result.docId, cursor);
      return { filedIn: (target.id && paths.get(target.id)) || null, access, cursor };
    } catch {
      return {};
    }
  })();
  res.status(200).json({
    ...result,
    ...told,
    ...(dressed.binding ? { design: dressed.binding } : {}),
    ...(dressed.passedOver ? { designPassedOver: dressed.passedOver } : {}),
    // A design system says how its checks came out, as an update and publish_document do (§25).
    ...designResult(compiled),
    ...(dressed.missing ? { designMissing: dressed.missing } : {}),
    ...(warnings.length ? { warnings } : {}),
  });
});

/**
 * POST /publish?update=<docId> — a new version of an existing document, from
 * raw bytes.
 *
 * It rides this endpoint because this is the only one that takes bytes, and a
 * `.zip` cannot reach the tools: they take text, and an archive read as text is
 * corrupted. What the version holds is decided by `reviseDocument`, the same
 * rule `update_document` follows: an archive replaces the bundle, one file
 * replaces the entry and keeps the rest (SPEC §19).
 *
 * It takes the real editor set, not open editing. Uploading a bundle into
 * somebody's document is a re-upload in all but name, and open editing exists
 * for correcting text in place, not for replacing what a document is made of.
 */
async function updateFromUpload(
  req: Request,
  res: import("express").Response,
  caller: Principal,
  asked: string,
  found: ResolvedDoc | null,
  input: ({ extracted: ExtractedBundle; extra?: ListedFile[] } | { overlay: { files: Array<BundleEntry | ListedFile>; byName: boolean } }) & {
    staged?: { bucket: StagingBucket; files: StagedFile[] };
  },
): Promise<void> {
  if (strParam(req, "id") || strParam(req, "folderId") || strParam(req, "title")) {
    badRequest(res, "an update keeps the document's address, folder and title");
    return;
  }
  if (!safeSegment(asked)) {
    badRequest(res, "invalid update");
    return;
  }
  if (!found) {
    res.status(404).end();
    return;
  }
  // Read again rather than reuse what found it: the staged uploads were read
  // and hashed since, and the update is judged against the document as it is.
  const { id: docId, ref: docRef } = found;
  const snap = await docRef.get();
  if (!snap.exists) {
    res.status(404).end();
    return;
  }
  const data = snap.data() as DocAclData & { currentVersion?: string; title?: string };
  if (!isDocEditor(data, caller.uid, caller.emailLower)) {
    const proof = await linkProofFor(docRef, data, caller, strParam(req, "k"));
    res.status(refusal(data, caller, proof)).end();
    return;
  }
  const frozen = frozenWrite(data, Date.now());
  if (frozen) {
    res.status(409).json(frozen);
    return;
  }
  if (isUnpublished(data)) {
    res.status(409).json({ error: UNPUBLISHED_WRITE });
    return;
  }
  // The version the caller revised from, when it says, as update_document
  // takes it: refused if another is current, rather than replacing that one.
  const revisedFrom = strParam(req, "baseVersion");
  const current = String(data.currentVersion ?? "");
  if (revisedFrom && revisedFrom !== current) {
    res.status(409).json({
      error: `the document is at ${current} now, not ${revisedFrom}: somebody published since you read it. Read it again, then update that`,
      currentVersion: current,
    });
    return;
  }

  const note = versionNote(strParam(req, "note") || undefined);
  if (typeof note === "object") {
    badRequest(res, note.error);
    return;
  }
  const actor = actorFrom(caller, req);
  const result = await reviseDocument({
    db: db(),
    docRef,
    baseVersion: String(data.currentVersion ?? ""),
    title: String(data.title ?? docId),
    ...input,
    actor,
    authorEmail: caller.emailLower,
    editorsOnly: true,
    ...(note ? { note } : {}),
  }).catch((e: Error) => e);

  if (result instanceof Error) {
    await reportError(result, "update");
    res.status(500).json({ error: "could not publish the new version" });
    return;
  }
  if ("status" in result) {
    // Pending suggestions, or another version made current during the upload.
    const { status, ...refusal } = result;
    res.status(status).json(refusal);
    return;
  }
  if ("error" in result) {
    badRequest(res, result.error);
    return;
  }
  res.status(200).json({ docId, ...result });
}

/**
 * The most staged uploads one publish may name: as many as a version holds
 * files, so no version is refused for how its films went up. What they come
 * to is held to a version's bytes before any is read (lib/staging.ts).
 */
const MAX_STAGED = MAX_BUNDLE_FILES;

/**
 * Files the document already stores, which the client did not send again:
 * `have=<path>:<sha256>`, each checked against the document's own stored
 * files (SPEC §24). Naming one is safe: whoever may update a document may
 * read every version of it, and the update is checked for that below.
 */
async function readHaves(docId: DocId, haves: readonly string[]): Promise<{ files: ListedFile[] } | { error: string }> {
  const files: ListedFile[] = [];
  for (const h of haves) {
    const at = h.lastIndexOf(":");
    const rel = at > 0 ? safeBundleRelPath(h.slice(0, at)) : null;
    const sha256 = h.slice(at + 1);
    if (!rel || !/^[0-9a-f]{64}$/.test(sha256) || !safeSegment(docId)) return { error: `not a file this document stores: ${h}` };
    try {
      const [meta] = await bucket().file(blobKey(docId, sha256)).getMetadata();
      files.push({ rel, size: Number(meta.size), sha256 });
    } catch {
      return { error: `this document does not store ${rel} as sent; send the file itself` };
    }
  }
  return { files };
}

/**
 * POST /media — a session to send one large picture, film or recording
 * straight to Storage (SPEC §2, §24, ADR 0038). `{docId?, k?, path, size,
 * sha256?}`. With `docId`, only an editor of that document may open one, and
 * a `sha256` the document already stores answers `{have: true}`: nothing
 * needs sending. Without it, the session is for a document not made yet.
 */
async function openMediaSession(req: Request, res: import("express").Response, caller: Principal): Promise<void> {
  const body = (jsonBody(req) ?? {}) as Record<string, unknown>;
  const checked = checkSessionRequest(body);
  if ("error" in checked) {
    badRequest(res, checked.error);
    return;
  }
  const asked = typeof body.docId === "string" && body.docId ? body.docId : null;
  // The document the session is for, by its own id: the publish that names
  // the upload checks it against that.
  let docId: DocId | null = null;
  if (asked) {
    const found = safeSegment(asked) ? await resolveDoc(db(), asked) : null;
    const data = found?.snap.data() as DocAclData | undefined;
    if (!found || !data) {
      res.status(404).end();
      return;
    }
    docId = found.id;
    const docRef = found.ref;
    const refused = stagingRefusal(data, caller, Date.now());
    if (refused === "not-editor") {
      const proof = await linkProofFor(docRef, data, caller, typeof body.k === "string" ? body.k : null);
      res.status(refusal(data, caller, proof)).end();
      return;
    }
    if (refused) {
      res.status(409).json(refused);
      return;
    }
    if (checked.sha256) {
      const [stored] = await bucket().file(blobKey(docId, checked.sha256)).exists();
      if (stored) {
        res.status(200).json({ have: true });
        return;
      }
    }
  }
  const session = await openSession({
    bucket: bucket() as unknown as StagingBucket,
    uid: caller.uid,
    docId,
    path: checked.path,
    size: checked.size,
    // A browser's session answers Storage's CORS check for the address this
    // person is using, which may be any of the deployment's own hosts; a
    // forwarded host that is not one of them gets the configured origin. A
    // token's session needs no CORS at all.
    origin: caller.tokenId ? null : resourceOrigin(req),
  });
  // The Storage emulator finishes a resumable upload at its first PUT, so
  // there the file goes in one; chunks and resuming are proven only on a
  // real bucket (ADR 0038).
  res.status(200).json({ ...session, chunkBytes: isEmulated() ? MAX_MEDIA_FILE_BYTES : UPLOAD_CHUNK_BYTES });
}

/** A JSON-encoded query parameter, for structured metadata on a binary upload. */
function jsonParam(req: Request, key: string): unknown {
  const raw = strParam(req, key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/** POST /folder — create a folder. `{ name, parentId? }`. */
export const createFolder = onRequest(PLAIN, async (req, res) => {
  if (rejectMethod(req, res, ["POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }

  const body = jsonBody(req) as { name?: unknown; parentId?: unknown; space?: unknown } | null;
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  if (!name || name.length > 120) {
    badRequest(res, "folder name is required (up to 120 characters)");
    return;
  }
  const space = kindOfSpace(body?.space);
  if (space && typeof space === "object") {
    badRequest(res, space.error);
    return;
  }
  const parent = await resolveFolderTarget(db(), body?.parentId, caller, space ?? undefined);
  if (!parent.ok) {
    res.status(parent.status).json({ error: parent.error });
    return;
  }
  // Only inside a synced tree, whose marker the parent read already carries (SPEC §27).
  if (parent.marker && parent.id) {
    try {
      await refuseSyncedName({ db: db(), caller }, name, parent.id);
    } catch (error) {
      managementFailure(error, res);
      return;
    }
  }

  res.status(200).json(await createFolderRecord(db(), caller, name, parent, space ?? "document"));
});

/** GET inherited grants; POST owner-only folder sharing and subtree recomputation. */
export const setFolderAccess = onRequest(MAILING, async (req, res) => {
  noStore(res);
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) { res.status(401).end(); return; }
  const body = jsonBody(req) as Record<string, unknown> | null;
  const id = req.method === "GET" ? strParam(req, "folderId") : typeof body?.folderId === "string" ? body.folderId : "";
  const ctx = { db: db(), caller, actor: actorFrom(caller, req) };
  try {
    const result = req.method === "GET" ? await getAccess(ctx, "folder", id) : await changeAccess(ctx, "folder", id, body);
    res.status(200).json(req.method === "GET" ? { inherited: result.inherited, inheritedReach: result.inheritedReach } : result.direct);
  } catch (error) { managementFailure(error, res); }
});

/**
 * POST /organize — move, rename, trash or restore a document or folder, or
 * change a document's address.
 *
 * `address` is a document's owner's alone (SPEC §4, ADR 0048): `{ op:
 * "address", id, address }` moves it to an address no other document holds,
 * or back to its own id; `{ op: "address", id, retire }` stops an old address
 * reaching it. Each answers `{ address, aliases }`; a taken name is `409 {
 * error: "taken" }` with nothing changed.
 *
 * `fileName` renames a synced document's file, its name in its folder here and
 * on GitHub (SPEC §27, ADR 0053), for whoever may edit it: `{ kind: "doc",
 * op: "fileName", id, name }` answers `{ fileName }`. Outside every connected
 * tree it is refused (409), and a name that won't work on every computer, that
 * doesn't end in its format's extension or that something beside it has is
 * refused in words, with nothing changed.
 *
 * `trash` and `restore` are the owner's alone (SPEC §4), and for a built-in a
 * superadmin's too (§26): a folder goes with everything in it, other people's
 * documents too, and each owner restores their own. Nothing here deletes
 * anything forever: that is POST /purge, from the browser only, and the daily
 * job. `delete` on a folder is `trash`, the word the CLI before 0.20 sends; on
 * a document it is refused and says to trash it.
 *
 * GET /organize is the caller's Trash, as `list_trash` answers it: the Trash
 * page reads its own items live from Firestore, and from here which of them
 * are built in and, for a superadmin, the built-ins no rule lets it read.
 */
export const organize = onRequest(PLAIN, async (req, res) => {
  noStore(res);
  if (rejectMethod(req, res, ["GET", "POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }
  if (req.method === "GET") {
    try {
      res.status(200).json(await listTrash({ db: db(), caller, actor: actorFrom(caller, req) }));
    } catch (error) { managementFailure(error, res); }
    return;
  }

  const body = jsonBody(req) as {
    kind?: unknown;
    id?: unknown;
    op?: unknown;
    targetFolderId?: unknown;
    role?: unknown;
    removeFrom?: unknown;
    dryRun?: unknown;
    name?: unknown;
    address?: unknown;
    retire?: unknown;
  } | null;
  // An address is a document's alone, so `kind` may be left out for it.
  const kind = body?.kind === "doc" || body?.kind === "folder" ? body.kind : body?.op === "address" && body?.kind === undefined ? "doc" : "";
  const id = typeof body?.id === "string" ? body.id : "";
  const op =
    body?.op === "move" || body?.op === "rename" || body?.op === "fileName" || body?.op === "delete" || body?.op === "trash" || body?.op === "restore" || body?.op === "address" ? body.op : "";
  if (!kind || !id || !safeSegment(id) || !op) {
    badRequest(res, "invalid kind/id/op");
    return;
  }

  if (op === "address") {
    if (kind !== "doc") {
      badRequest(res, "only a document has an address");
      return;
    }
    if ((body?.address === undefined) === (body?.retire === undefined)) {
      badRequest(res, "send address or retire, one of the two");
      return;
    }
    const found = await resolveDoc(db(), id);
    if (!found) {
      res.status(404).end();
      return;
    }
    const outcome = body?.retire !== undefined
      ? await retireAddress({ db: db(), caller, found, retire: body.retire })
      : await changeAddress({ db: db(), bucket: bucket() as unknown as ClaimBucket, caller, actor: actorFrom(caller, req), found, address: body?.address });
    const answer = isAddressRefusal(outcome) ? refusalResponse(outcome) : { status: 200, body: outcome };
    if (answer.body === undefined) res.status(answer.status).end();
    else res.status(answer.status).json(answer.body);
    return;
  }

  // Before the edit checks below: a trashed document is frozen, and the
  // owner restoring it is the one write that thaws it.
  if (op === "trash" || op === "restore" || (op === "delete" && kind === "folder")) {
    const ctx = { db: db(), caller, actor: actorFrom(caller, req) };
    try {
      const result = kind === "doc"
        ? op === "restore" ? await restoreDocument(ctx, id) : await trashDocument(ctx, id)
        : op === "restore" ? await restoreFolder(ctx, id) : await trashFolder(ctx, id);
      res.status(200).json({ ok: true, ...result });
    } catch (error) { managementFailure(error, res); }
    return;
  }

  // Filing comes before the edit checks below: a reader files a document
  // shared with them in a folder of their own, and its owner's move is its
  // owner's whatever else they may do (SPEC §13, ADR 0055).
  if (kind === "doc" && op === "move") {
    const found = await resolveDoc(db(), id);
    if (!found) {
      res.status(404).end();
      return;
    }
    try {
      const outcome = await fileDocument(
        { db: db(), caller, actor: actorFrom(caller, req) },
        { id: found.id, ref: found.ref, data: found.snap.data() ?? {} },
        { folder: body?.targetFolderId, role: body?.role, removeFrom: body?.removeFrom, dryRun: body?.dryRun === true },
      );
      res.status(200).json({ ok: true, ...outcome });
    } catch (error) { managementFailure(error, res); }
    return;
  }

  if (kind === "doc") {
    const found = await resolveDoc(db(), id);
    if (!found) {
      res.status(404).end();
      return;
    }
    const { ref, snap } = found;
    const data = snap.data() as DocAclData & {
      viewers?: unknown;
      editors?: unknown;
      ownerEmail?: string;
    };
    const proof = await linkProofFor(ref, data, caller, null);
    // A file's name is its editors' alone, by renameFile's own test, asked before the marker below: somebody open editing lets
    // in is refused in the same words whether or not the document is synced.
    if (op === "fileName" ? !isDocEditor(data, caller.uid, caller.emailLower) : !canEdit(data, caller, proof)) {
      const status = refusal(data, caller, proof);
      // Whoever reads it and renames its file is told whose it is, in renameFile's words; every other refusal here says nothing.
      if (op === "fileName" && status === 403) res.status(403).json({ error: FILE_NAME_EDITORS });
      else res.status(status).end();
      return;
    }

    const frozen = frozenWrite(data, Date.now());
    if (frozen) {
      res.status(409).json(frozen);
      return;
    }

    if (op === "delete") {
      badRequest(res, "a document is not deleted: move it to the Trash with op \"trash\"");
      return;
    }
    if (op === "rename") {
      const renamed = await renameDocument(db(), ref, body?.name, actorFrom(caller, req));
      if ("error" in renamed) {
        badRequest(res, renamed.error);
        return;
      }
      res.status(200).json({ ok: true });
      return;
    }
    if (op === "fileName") {
      // A file name is a document's name in its folder on GitHub (SPEC §27,
      // ADR 0053), so only one inside a connected tree has one to change; one
      // that left keeps its old name stored, unused. The marker is on the
      // record just read, so this asks nothing more of anything outside a tree.
      if (!markerOf(data)) {
        res.status(409).json({ error: NO_FILE_NAME });
        return;
      }
      try {
        const fileName = await renameFile({ db: db(), caller, actor: actorFrom(caller, req) }, found.id, typeof body?.name === "string" ? body.name : "", { typed: true });
        res.status(200).json({ fileName });
      } catch (error) { managementFailure(error, res); }
      return;
    }
    badRequest(res, "invalid kind/id/op");
    return;
  }

  // A folder's delete went to the Trash above.
  if (op !== "rename" && op !== "move") {
    badRequest(res, "invalid kind/id/op");
    return;
  }
  try {
    await organizeFolder({ db: db(), caller, actor: actorFrom(caller, req) }, id, op, {
      name: body?.name, parent: body?.targetFolderId,
    });
    res.status(200).json({ ok: true });
  } catch (error) { managementFailure(error, res); }
});

/**
 * POST /fork — `{ op: "create" | "lineage", docId, k?, ... }` (SPEC §21).
 *
 * `create` copies a version the caller can READ into a new private document
 * they own: `{ versionId?, folderId?, title?, address? }`, answering
 * `{ docId, versionId, title }`. With `address`, the fork is born at that id,
 * or not at all: a taken one is `409 { error: "taken" }` (SPEC §21).
 * `lineage` answers where a document came from, as far as the caller may
 * see, and its forks for its owner.
 *
 * Both answer per caller, so neither may be cached: `noStore` comes first.
 */
export const forkDoc = onRequest(PLAIN, async (req, res) => {
  noStore(res);
  if (rejectMethod(req, res, ["POST"])) return;
  const caller = await resolveCaller(req);
  if (!caller) {
    res.status(401).end();
    return;
  }

  const body = jsonBody(req) as {
    op?: unknown;
    docId?: unknown;
    k?: unknown;
    versionId?: unknown;
    folderId?: unknown;
    title?: unknown;
    asTemplate?: unknown;
    address?: unknown;
  } | null;
  const op = body?.op === "create" || body?.op === "lineage" ? body.op : "";
  const docId = typeof body?.docId === "string" ? body.docId : "";
  if (!op || !docId || !safeSegment(docId)) {
    badRequest(res, "invalid op or docId");
    return;
  }
  const k = typeof body?.k === "string" ? body.k : null;

  if (op === "lineage") {
    const out = await lineageFor({ db: db(), caller, docId, k });
    if (!out.ok) {
      res.status(out.status).end();
      return;
    }
    res.status(200).json(out.lineage);
    return;
  }

  let out: Awaited<ReturnType<typeof forkDocument>>;
  try {
    out = await forkDocument({
      db: db(),
      bucket: bucket(),
      caller,
      actor: actorFrom(caller, req),
      sourceId: docId,
      k,
      versionId: typeof body?.versionId === "string" ? body.versionId : null,
      folderId: body?.folderId,
      title: body?.title,
      asTemplate: body?.asTemplate === true,
      ...(body?.address !== undefined ? { address: body.address } : {}),
    });
  } catch (err) {
    await reportError(err, "fork");
    res.status(500).json({ error: "could not create the fork" });
    return;
  }
  if (!out.ok) {
    // A refused read is the bare 404 an absent id gets (SPEC §1.4b). A folder
    // that is not there is a 404 too, but about the request, so it says so.
    if (out.unreadable) res.status(404).end();
    else res.status(out.status).json({ error: out.error });
    return;
  }
  res.status(200).json({ docId: out.docId, versionId: out.versionId, title: out.title });
});
