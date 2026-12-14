// SPDX-License-Identifier: Apache-2.0
// What every MCP tool shares: limits, the tool types, and the reads several tools make alike (SPEC §19).

import {
  freshReceiptId,
  readReceipt,
  recordReceipt,
  clearReceipt,
} from "../../lib/transaction-receipts";
import { versionObjectKey } from "../../lib/storage";
import * as admin from "firebase-admin";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { mutationVersion } from "../../lib/versions";
import { bucketName, publicOrigin } from "../../config";
import { actedThrough, type Actor } from "../../lib/actor";
import type { Principal } from "../../lib/auth";
import { isUnpublished,
  canManageSharing,
  canRead,
  canSuggest,
  frozenWrite,
  isFrozen,
  isFolderBasis,
  type DocAclData,
} from "../../lib/acl";
import { loadReadAccess } from "../../lib/reach";
import { documentAudience, filedIn } from "../../lib/audience";
import { accessGithub } from "../../lib/github/agents";
import { encodeCursor, headCursor, saveCursor, type EventActor } from "../../lib/events";
import { linkProofFor } from "../../lib/linkgrant";
import { type Lineage } from "../../lib/fork";
import { locateQuote } from "../../lib/quote";
import { setThreadResolved } from "../../lib/threads";
import { changeSuggestion, type DecisionOp } from "../../lib/suggestions";
import { safeSegment } from "../../lib/http";
import { asDocId, docRef as docRefOf, docUrl, recordAddress, resolveDoc, type DocId, type DocRecord } from "../../lib/address";

type Db = admin.firestore.Firestore;

export const LIST_LIMIT = 50;
export const COMMENT_LIMIT = 50;
/** Events per get_changes page. */
export const CHANGE_PAGE = 100;
/** How often get_changes suggests asking, in seconds. */
export const RETRY_AFTER_SECONDS = 60;

/**
 * Folders per `list_folders` page, so a big workspace cannot flood an agent's
 * context.
 *
 * Only what goes back is paged. Every folder the caller is a member of is
 * read, so every path is named from the whole tree: an ancestor on another
 * page still has its name, and `…` keeps its one meaning, a level that is not
 * the caller's. Reading only the newest two hundred once rendered the caller's
 * own oldest folders as `…` and left them out, so an agent looking for one
 * before creating it made a second.
 *
 * Pages run top levels first, so the first page an agent reads holds every
 * root, and `nextCursor` or `parent` reaches the rest.
 */
export const FOLDER_LIMIT = 200;

/** Where a folder sits in `list_folders`' order: its depth, its path, its id. */
export type FolderKey = [depth: number, path: string, id: string];

/** Shallower first, then by path and id, each compared by code unit so every caller gets one order. */
export function compareFolderKeys(a: FolderKey, b: FolderKey): number {
  if (a[0] !== b[0]) return a[0] - b[0];
  if (a[1] !== b[1]) return a[1] < b[1] ? -1 : 1;
  return a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : 0;
}

/**
 * The last row of a page, as `nextCursor`. It carries the row's place, not its
 * id, so a folder made or moved between two calls neither repeats a row nor
 * makes one skip, and the next page needs no read to find where it starts.
 */
export function encodeFolderCursor(key: FolderKey): string {
  return Buffer.from(JSON.stringify(key), "utf8").toString("base64url");
}

/** `cursor` as `encodeFolderCursor` wrote it, nothing for none, or a refusal an agent can act on. */
export function folderCursorOf(raw: unknown): FolderKey | null {
  if (raw === undefined || raw === null || raw === "") return null;
  const refuse = () => new Error("cursor must be the nextCursor a previous list_folders call returned");
  if (typeof raw !== "string" || raw.length > 4096) throw refuse();
  let key: unknown;
  try {
    key = JSON.parse(Buffer.from(raw, "base64url").toString("utf8"));
  } catch {
    throw refuse();
  }
  if (
    !Array.isArray(key) || key.length !== 3 ||
    !Number.isInteger(key[0]) || (key[0] as number) < 0 ||
    typeof key[1] !== "string" || typeof key[2] !== "string"
  ) {
    throw refuse();
  }
  return key as FolderKey;
}
/**
 * One page of a document's content, so one oversized document cannot consume
 * an agent's context. The rest comes by `offset`, page after page from one
 * version, and the CLI walks the pages itself to print the whole.
 */
export const SOURCE_LIMIT = 200_000;

/** Markup an HTML document's content has to contain: a tag or a doctype. A Markdown reading has neither. */
export const LOOKS_LIKE_HTML = /<(?:!doctype|[a-z][a-z0-9-]*)[\s/>]/i;

/** Where one page starting at `offset` ends, never splitting a surrogate pair. */
export function pageEnd(text: string, offset: number, limit = SOURCE_LIMIT): number {
  let end = Math.min(text.length, offset + limit);
  if (end < text.length && end > offset + 1) {
    const last = text.charCodeAt(end - 1);
    if (last >= 0xd800 && last <= 0xdbff) end -= 1;
  }
  return end;
}

/** `offset` as given, or a refusal an agent can act on. */
export function offsetOf(args: Record<string, unknown>): number {
  const raw = args.offset;
  if (raw === undefined || raw === null) return 0;
  const n = typeof raw === "string" && raw.trim() !== "" ? Number(raw) : raw;
  if (typeof n !== "number" || !Number.isInteger(n) || n < 0) {
    throw new Error("offset must be a whole number of characters, 0 or more: the nextOffset a previous call returned");
  }
  return n;
}

/** Feedback, sharing and copies wait for a template's copy to be published: until then it is its owner's draft (§26). */
export function refuseIfUnpublished(data: object): void {
  if (isUnpublished(data)) throw new Error("this copy of a template is not published yet: publish it first");
}

/** A design argument: an id, "none" for no design, or nothing said (the folder's then applies). */
export function designChoice(raw: unknown): string | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === "none" || raw === "") return null;
  return String(raw);
}

export interface ToolContext {
  db: Db;
  caller: Principal;
  actor: Actor;
}

export interface ToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
  run: (ctx: ToolContext, args: Record<string, unknown>) => Promise<unknown>;
}

/** A picture a tool's result carries beside its JSON, as MCP's image content. */
export interface ImageContent {
  type: "image";
  data: string;
  mimeType: string;
}

/**
 * Where a tool's output keeps the content it adds after its JSON. A symbol, so
 * neither the JSON text nor `structuredContent` ever holds the picture's base64.
 */
export const EXTRA_CONTENT: unique symbol = Symbol("extraContent");

/** The output, carrying `blocks` to be answered after its JSON (`tools/call`, server.ts). */
export function withContent<T extends object>(output: T, blocks: ImageContent[]): T {
  Object.defineProperty(output, EXTRA_CONTENT, { value: blocks, enumerable: false });
  return output;
}

/** The content a tool's output added, or none. */
export function extraContent(output: unknown): ImageContent[] {
  const blocks = output && typeof output === "object" ? (output as { [EXTRA_CONTENT]?: unknown })[EXTRA_CONTENT] : undefined;
  return Array.isArray(blocks) ? (blocks as ImageContent[]) : [];
}

export function str(args: Record<string, unknown>, key: string): string {
  const v = args[key];
  return typeof v === "string" ? v.trim() : "";
}

export function asArray(v: unknown): string[] {
  return Array.isArray(v) ? (v as string[]) : [];
}

/** One earlier form of a suggestion, as an agent reads it. */
export function revisionOut(r: { replacement?: unknown; note?: unknown; at?: { toDate?: () => Date }; actor?: Actor }) {
  return {
    replacement: String(r.replacement ?? ""),
    ...(typeof r.note === "string" && r.note ? { note: r.note } : {}),
    at: r.at?.toDate?.().toISOString() ?? null,
    ...actedThrough(r.actor),
  };
}

/**
 * A folder's full path, given the names the caller is allowed to know.
 *
 * An ancestor can be INVISIBLE. Membership cascades downward, so a grant on a
 * folder carries to everything beneath it — but a grant made directly on a
 * child says nothing about its parent, and that parent is then absent from the
 * caller's listing. Rendering its raw id would look like a folder they could
 * navigate to; dropping the level entirely would make a nested folder read as a
 * top-level one, and an agent would file things by a path that does not exist.
 *
 * An ellipsis is the only one of the three that is true: there is a level here,
 * and it is not yours.
 *
 * Pure, and exported, because it is the only part of `list_folders` with a
 * decision in it — the rest is a query.
 */
export function folderPath(
  ancestors: readonly string[],
  name: string,
  nameOf: ReadonlyMap<string, string>,
): string {
  return [...ancestors.map((id) => nameOf.get(id) ?? "…"), name].join("/");
}

/**
 * Where a document is filed and who can read it there, read from the record
 * after a write, so what the agent tells a person is what the server did
 * rather than what the agent read a minute earlier. In a synced tree `access`
 * also says which repository it goes to, as far as the caller may be told.
 */
export async function whereAndWho(ctx: ToolContext, docId: DocId) {
  const snap = await docRefOf(ctx.db, docId).get();
  const data = (snap.data() ?? {}) as DocAclData & Record<string, unknown>;
  const folderId = typeof data.folderId === "string" ? data.folderId : null;
  const [paths, access, github] = await Promise.all([
    filedIn(ctx.db, ctx.caller, [folderId]),
    documentAudience(ctx.db, ctx.caller, data),
    accessGithub(ctx, data),
  ]);
  // A document in a synced tree goes to its repository too, whose readers read it there (SPEC §27); nothing for any other.
  return { filedIn: (folderId && paths.get(folderId)) || null, access: github ? { ...access, github } : access };
}

/**
 * A person, in the app, spoke last in this open thread. Notes the server wrote
 * ("Accepted.", "Resolved.") are not anybody speaking; an agent's comment is
 * never somebody waiting, so two agents watching one document cannot keep
 * answering each other.
 */
export function awaitsReply(
  ann: Record<string, unknown>,
  comments: ReadonlyArray<{ data: () => Record<string, unknown> | undefined }>,
): boolean {
  if (ann.resolved === true) return false;
  const latest = [...comments]
    .map((c) => c.data() ?? {})
    .filter((c) => !(c.opensSuggestion === true && c.generated === true))
    .reverse()
    .find((c) => c.generated !== true);
  return latest !== undefined && ((latest.actor as Actor | undefined)?.channel ?? "web") === "web";
}

/**
 * The cursor a reader starts watching from: the newest event already in the
 * log, so everything recorded after this moment is news to them.
 *
 * Saved as the credential's "last" only by a call that has seen everything
 * before it: a new document (`always`), or one this credential has no cursor
 * for yet (`ifNone`). A write to an existing document never moves a cursor,
 * because the log may hold events after the caller's last poll that it has
 * not seen, and a cursor at the head would skip them (SPEC §19).
 */
export async function startingCursor(
  ctx: ToolContext,
  docRef: admin.firestore.DocumentReference,
  save: "always" | "ifNone",
): Promise<string> {
  const cursor = encodeCursor(await headCursor(docRef));
  if (ctx.caller.tokenId) {
    await saveCursor(ctx.db, ctx.caller.uid, ctx.caller.tokenId, asDocId(docRef.id), cursor, { onlyIfNone: save === "ifNone" });
  }
  return cursor;
}

/** An event this credential caused: an agent channel AND this token, so a browser cannot forge one. */
export function causedBy(actor: EventActor | undefined, caller: Principal): boolean {
  return !!actor && actor.channel !== "web" && !!caller.tokenId && actor.tokenId === caller.tokenId;
}

/** Firestore refusing a query for want of a composite index (FAILED_PRECONDITION). */
export function isMissingIndex(e: unknown): boolean {
  const err = e as { code?: unknown; message?: unknown };
  return err?.code === 9 || /FAILED_PRECONDITION|requires an index/i.test(String(err?.message ?? ""));
}

/** How every tool that reads one document describes the unlisted key. */
export const LINK_KEY_DESCRIPTION =
  "Only for an unlisted document you are not a member of: the key from its link, the value after ?k=. Without it such a document answers exactly as an id that does not exist.";

/**
 * How the tools that only READ describe it: a folder's key opens what is
 * beneath the folder to read, and nothing else (SPEC §17 "A folder's reach").
 */
export const READ_KEY_DESCRIPTION =
  "Only for a document you are not a member of: the key from its link, the value after ?k=, whether the document's own or a shared folder's above it. A folder's key reads and nothing else. Without a key such a document answers exactly as an id that does not exist.";

/**
 * Load a document the caller may read, or fail exactly as for an id that does
 * not exist. `k` is an unlisted document's key; a caller whose account already
 * holds a link grant needs none (SPEC §17).
 *
 * `slug` is what the agent sent, found by `resolveDoc`; a refusal names it as
 * sent, and everything after uses the `id` and `ref` this returns.
 */
export async function loadDoc(ctx: ToolContext, slug: string, k: string | null = null) {
  const found = await resolveDoc(ctx.db, slug);
  if (!found) throw new Error(`no document with id "${slug}"`);
  const { id, ref, snap } = found;
  const data = snap.data() as DocAclData & Record<string, unknown>;
  const proof = await linkProofFor(ref, data, ctx.caller, k);
  if (!canRead(data, ctx.caller, proof)) {
    // A folder's key reads, and this is a tool that does more. Saying so tells
    // nobody anything new: the key already lets them read the document.
    if (k && !isFrozen(data, Date.now()) && (await loadReadAccess(ctx.db, data, ctx.caller, proof)) !== null) {
      throw new Error("this document is shared with you through a folder's link, which lets you read it and nothing else");
    }
    throw new Error(`no document with id "${slug}"`);
  }
  // An expired or trashed document reads as absent to everyone but its owner —
  // the same answer a document they may not read gives, so neither can be used
  // to confirm that a slug exists (SPEC §4, §17).
  if (isFrozen(data, Date.now()) && !canManageSharing(data, ctx.caller.emailLower)) {
    throw new Error(`no document with id "${slug}"`);
  }
  return { id, ref, snap, data, proof };
}

/**
 * `loadDoc` for a tool that only READS: a shared folder's key above the
 * document opens it too (SPEC §17 "A folder's reach"). `viaFolder` says that is
 * how, so the tool can say the reader may do nothing else.
 */
export async function loadDocForRead(ctx: ToolContext, slug: string, k: string | null = null) {
  const found = await resolveDoc(ctx.db, slug);
  if (!found) throw new Error(`no document with id "${slug}"`);
  const { id, ref, snap } = found;
  const data = snap.data() as DocAclData & Record<string, unknown>;
  const proof = await linkProofFor(ref, data, ctx.caller, k);
  const access = await loadReadAccess(ctx.db, data, ctx.caller, proof);
  if (access === null) throw new Error(`no document with id "${slug}"`);
  if (isFrozen(data, Date.now()) && !canManageSharing(data, ctx.caller.emailLower)) {
    throw new Error(`no document with id "${slug}"`);
  }
  return { id, ref, snap, data, proof, viaFolder: isFolderBasis(access.basis), basis: access.basis };
}

/**
 * Find an agent's quoted passage in a document's current version.
 *
 * Looked for in the RENDERED entry, which is what a reader reads and what the
 * browser will look in: for a Markdown document, its HTML, not its source.
 * `crossesBlock` is the one refusal that differs by tool, because what to do
 * about a passage spanning two paragraphs depends on what is being done to it.
 */
export async function locateInCurrentVersion(
  ref: admin.firestore.DocumentReference,
  versionId: string,
  args: Record<string, unknown>,
  crossesBlock: string,
) {
  const vSnap = await ref.collection("versions").doc(versionId).get();
  const entry = String(vSnap.data()?.entry ?? "index.html");
  let html = "";
  try {
    const key = versionObjectKey(asDocId(ref.id), versionId, vSnap.data() ?? {}, entry);
    if (!key) throw new Error("the version lists no entry");
    const [bytes] = await admin.storage().bucket(bucketName()).file(key).download();
    html = bytes.toString("utf8");
  } catch {
    throw new Error("could not read the current version");
  }

  const located = locateQuote(html, {
    exact: String(args.exact ?? ""),
    prefix: typeof args.prefix === "string" ? args.prefix : undefined,
    suffix: typeof args.suffix === "string" ? args.suffix : undefined,
  });
  if ("error" in located) {
    throw new Error(
      located.error === "ambiguous"
        ? `that passage occurs ${located.count} times; add a prefix or suffix of the words around the one you mean`
        : located.error === "crosses-block"
          ? crossesBlock
          : "that passage is not in the current version; quote it as a reader sees it, without Markdown or HTML, within one paragraph",
    );
  }
  return { versionId, anchor: located.anchor };
}

/**
 * Revise or withdraw one of the caller's own pending suggestions on the
 * current version, where every pending one is: it holds back the next version
 * until it is closed. Whose it is, and whether it is still open, is decided
 * by `changeSuggestion`, as for the app (SPEC §22).
 */
export async function changeOwnSuggestion(
  ctx: ToolContext,
  args: Record<string, unknown>,
  op: Extract<DecisionOp, "revise" | "withdraw">,
  change: { replacement?: string; note?: string },
) {
  const { id, ref, data, proof } = await loadDoc(ctx, str(args, "id"), str(args, "k"));
  refuseIfFrozen(data);
  const threadId = str(args, "threadId");
  if (!threadId || !safeSegment(threadId)) throw new Error("threadId is required: the suggestion's thread");
  const versionId = mutationVersion(args.version, data);
  const changed = await changeSuggestion({
    db: ctx.db,
    docRef: ref,
    versionId,
    annId: threadId,
    op,
    caller: { uid: ctx.caller.uid, emailLower: ctx.caller.emailLower },
    actor: ctx.actor,
    maySuggest: canSuggest(data, ctx.caller, proof),
    ...change,
  });
  if ("status" in changed) throw new Error(changed.error);
  return withReaderAddress({ threadId, version: versionId, state: changed.state }, { id, data });
}

/**
 * Resolve or reopen a thread on the current version, as any reader may in the
 * app. Threads on an earlier version are left as they were: what stands there
 * is the record of that version's review (SPEC §6, §19).
 */
export async function changeThread(ctx: ToolContext, args: Record<string, unknown>, resolved: boolean) {
  const { id, ref, data } = await loadDoc(ctx, str(args, "id"), str(args, "k"));
  refuseIfFrozen(data);
  const threadId = str(args, "threadId");
  if (!threadId || !safeSegment(threadId)) throw new Error("threadId is required: the thread, from get_comments");
  const versionId = mutationVersion(args.version, data);
  const changed = await setThreadResolved({
    db: ctx.db,
    docRef: ref,
    versionId,
    annId: threadId,
    resolved,
    caller: { uid: ctx.caller.uid, emailLower: ctx.caller.emailLower },
    actor: ctx.actor,
  });
  if ("status" in changed) throw new Error(changed.error);
  return withReaderAddress({ threadId, version: versionId, resolved: changed.resolved }, { id, data });
}

/** Writes are refused on an expired or trashed document, the owner's included. */
export function refuseIfFrozen(data: DocAclData): void {
  const frozen = frozenWrite(data, Date.now());
  if (frozen) throw new Error(frozen.error);
}

/**
 * Record the fetch as an automated read.
 *
 * `ms: 0` into `stats.apiReads`, never into `stats.views` or `stats.totalMs`.
 * An agent calling this forty times would otherwise turn a document's reading
 * statistics into noise, and reading TIME is not a concept that applies to a
 * machine fetch at all (SPEC §17).
 */
export async function recordApiRead(
  ctx: ToolContext,
  docRef: admin.firestore.DocumentReference,
  versionId: string,
): Promise<void> {
  const sessionId = `api-${ctx.actor.tokenId ?? ctx.caller.uid}-${versionId}`;
  const viewRef = docRef.collection("views").doc(sessionId);
  const receipt = freshReceiptId();
  try {
    await ctx.db.runTransaction(async (tx) => {
      const before = await tx.get(viewRef);
      if (readReceipt(before, receipt).found) return;
      recordReceipt(tx, viewRef, before, receipt, true);
      const startedAt = before.data()?.startedAt;
      tx.set(viewRef, {
        sessionId, uid: ctx.caller.uid, email: ctx.caller.emailLower, versionId,
        ms: 0, via: "app", automated: true, actor: ctx.actor,
        reads: FieldValue.increment(1),
        startedAt: startedAt instanceof Timestamp ? startedAt : FieldValue.serverTimestamp(),
        lastBeatAt: FieldValue.serverTimestamp(),
      }, { merge: true });
      tx.update(docRef, {
        "stats.apiReads": FieldValue.increment(1),
        "stats.lastViewedByEmail": FieldValue.delete(),
      });
    });
    await clearReceipt(viewRef, receipt);
  } catch {
    /* statistics are best-effort and never fail the read */
  }
}

/**
 * A result, plus where a reader opens the document: its `url`, and its
 * `address`, the part after `/d/` (SPEC §4, §19).
 *
 * An agent over MCP cannot work this out. The origin lives in its client's
 * configuration, not in anything the protocol hands it, so the one thing it has
 * to give a person back — the address — is the one thing only the server knows.
 * Both name the address the record says is current; `id` stays the document's
 * id, which never changes, for an agent to keep.
 *
 * `url` is omitted rather than guessed when the deployment has no configured
 * origin: a bare `/d/<id>` path looks like an address and is not one, and an
 * agent that pastes it has handed over something broken (SPEC §17).
 */
export function withReaderAddress<T extends object>(result: T, record: DocRecord, version?: string, k?: string): T & { address: string; url?: string } {
  const origin = publicOrigin();
  const address = recordAddress(record);
  return origin ? { ...result, address, url: docUrl(origin, record, { version, k }) } : { ...result, address };
}

/**
 * Where a person opens one comment thread: the document on the version the
 * thread belongs to, at the thread (SPEC §6e). The version is always named,
 * because a thread stays on the version it was opened on, so the link keeps
 * working after the next one is published. The key is added only when the
 * caller reached the document by it. Undefined, like `withReaderAddress`'s
 * `url`, when the deployment has no configured origin.
 */
export function threadAddress(record: DocRecord, version: string, threadId: string, k?: string): string | undefined {
  const origin = publicOrigin();
  if (!origin || !version || !threadId) return undefined;
  return docUrl(origin, record, { version, k, threadId });
}

/** A result, plus `threadUrl` when the thread's address can be given. */
export function withThreadAddress<T extends object>(result: T, record: DocRecord, version: string, threadId: string, k?: string): T & { threadUrl?: string } {
  const threadUrl = threadAddress(record, version, threadId, k);
  return threadUrl ? { ...result, threadUrl } : result;
}

/**
 * The lineage answer, in the vocabulary the other tools use: `id` and
 * `version`, an ISO date, and the address a person opens for every document an
 * agent might hand back. Nothing is added that the endpoint did not decide the
 * caller may see; this only renames and dates it. Pure, so the shape is pinned.
 */
export function lineageForAgent(docId: string, lineage: Lineage) {
  return {
    id: docId,
    forked: lineage.forked,
    // Nearest first. Stops at the first document the caller cannot open.
    // Every ancestor listed is one the caller may open, so each is named at
    // the address it has now; the walk stops before one they may not.
    forkedFrom: lineage.ancestors.map((a) =>
      withReaderAddress(
        {
          id: a.docId,
          title: a.title,
          version: a.versionId,
          ...(a.ownerEmail ? { owner: a.ownerEmail } : {}),
          ...(a.changed !== undefined ? { changedSince: a.changed } : {}),
        },
        { id: a.docId, address: a.address },
      ),
    ),
    moreYouCannotOpen: lineage.hiddenAncestor,
    moreWasDeleted: lineage.deletedAncestor,
    ...(lineage.forks
      ? {
          forks: {
            total: lineage.forks.total,
            youCannotOpen: lineage.forks.hidden,
            listed: lineage.forks.visible.map((f) =>
              withReaderAddress(
                {
                  id: f.docId,
                  title: f.title,
                  visibility: f.visibility,
                  forkedAt: f.forkedAt === null ? null : new Date(f.forkedAt).toISOString(),
                  ...(f.ownerEmail ? { owner: f.ownerEmail } : {}),
                },
                { id: f.docId, address: f.address },
              ),
            ),
          },
        }
      : {}),
  };
}
