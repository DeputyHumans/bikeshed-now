// SPDX-License-Identifier: Apache-2.0
// Creating a document and minting a version, shared by every publisher (SPEC §2, §11, §19).

/**
 * Why this module exists
 * ----------------------
 * There are four ways content enters this system — a browser upload, an in-app
 * commit, the publish CLI, and an MCP tool call — and they must agree on every
 * detail: the bundle framing, the hash, the dedup rule, the ordering of Storage
 * before Firestore, and what provenance is recorded.
 *
 * Three of the four run in this runtime, so they share this module rather than
 * reimplementing it. The fourth (`scripts/publish.mjs`) is ESM and cannot import
 * it; it is held in agreement by the golden-vector hash fixture and the
 * membership parity test instead.
 *
 * "The MCP server is a thin shell over the same logic the web app uses" is only
 * true if there is one implementation. This is it.
 */

import { trustedTeamsOf } from "./scriptlock";
import { rememberDesign } from "./recent-designs";
import * as admin from "firebase-admin";
import { syncPublicProjection } from "./publicdoc";
import { randomUUID } from "node:crypto";
import { FieldValue, type WriteBatch } from "firebase-admin/firestore";
import { removeDraftSnapshot, retireLiveSession } from "./draft";
import { addEvent, eventActor } from "./events";
import { assertWriteAuthority, WriteAuthorityError } from "./writeAuthority";
import { MAX_BUNDLE_BYTES, MAX_BUNDLE_FILES, MAX_VERSION_BYTES, bucketName } from "../config";
import { isStageable, storeStaged, type StagedFile, type StagingBucket } from "./staging";
import { emptyGrants } from "./access";
import type { Actor } from "./actor";
import { publishedViaOf, versionFieldsOf, type VersionFields } from "./versions";
import { type BundleFile, type ListedFile } from "./hash";
import {
  assertNotWithdrawing,
  baseFilesOf,
  changesFrom,
  headListing,
  listingOf,
  sameAsHead,
  sizeOf,
  storeFiles,
  storedRecord,
  WITHDRAWING_MESSAGE,
  inHand,
  type FileChanges,
  type NextFile,
  type StoreBucket,
} from "./blobs";
import { resolveNextEntry, safeBundleRelPath, type BundleEntry, type ExtractedBundle } from "./bundle";
import { resolveLoose } from "./files";
import { HEAD_SCAN_BYTES, titleFromHtml } from "./head";
import { renderMarkdown, titleFromMarkdown } from "./markdown/render";
import { DESIGN_DIR, DESIGN_STYLESHEET, designHref } from "./markdown/theme";
import {
  computeDocMembership,
  slugify,
  uniqueDocId,
  type Membership,
} from "./folders";
import { editorsRefusal, syncPresenceAccess, type EditingRefusal } from "./presence";
import {
  anyAcceptedInDraft,
  anyOpenThread,
  refuseIfAcceptedInDraft,
  refuseIfPending,
  type AcceptedRefusal,
  type PendingRefusal,
} from "./review";

/** Access or expiry changed while bytes were uploading. */
export type AuthorityRefusal = { status: 403 | 409; error: string; expired?: boolean };

/**
 * A new document's bundle is not one a version may be; said to the person, as
 * a 400. Its code says which cap or rule refused it, so a caller that is no
 * person, a sync pass, decides by it and never by the words (SPEC §27).
 */
export class PublishRefusal extends Error {
  constructor(message: string, readonly code: "too-large" | "credential" | "other" = "other") {
    super(message);
  }
}

/** What refused a version: over a cap, a credential in its AGENTS.md, or anything else. */
export type RefusalCode = PublishRefusal["code"];

/** A new document's refusal, counted by its code and handed back to be thrown. */
function counted(actor: Actor, refusal: PublishRefusal): PublishRefusal {
  recordPublish("refused", actor.channel, { reason: refusal.code });
  return refusal;
}

/** A version refused for what it holds, said to whoever sent it; a refusal with no code is `other`. */
export type Refused = { error: string; code?: RefusalCode };

/** Loose files whose name two of the document's files share: which one is meant is not guessed. */
export interface SharedNameRefusal {
  status: 409;
  error: string;
  matches: string[];
}

/** Another version became current while this one was uploading. */
export interface StaleRefusal {
  error: string;
  status: 409;
  currentVersion: string;
}
import { resolveMarking, type Marking } from "./marking";
import { compileDesignBundle, designResult, isDesignVersion, type DesignVersion } from "./design/bundle";
import { credentialRefusal } from "./credentials";
import { describePage } from "./describe";
import { copyFilesInto, type ForkBucket } from "./fork";
import type { DesignBinding } from "./design/apply";
import { isStoredLayout, versionObjectKey, type VersionFile } from "./storage";
import { AGENTS_FILE, instructionsOf, templateAgentsWarnings } from "./instructions";
import { addressRef, asDocId, docRef as docRefOf, type DocId } from "./address";
import { inheritedMarker, type SyncMarker } from "./github/marker";
import { recordPublish, type PublishRefusalReason } from "./metrics";

type Db = admin.firestore.Firestore;

const now = () => FieldValue.serverTimestamp();

export interface CompiledBundle {
  /** Bytes in hand for what this version brings; list entries for what it carries over. */
  files: NextFile[];
  entry: string;
  sourceEntry?: string;
  format: "html" | "markdown";
  rendererVersion?: string;
  title: string;
  /** A design system's version: how its page and stylesheet were made (§25). */
  design?: DesignVersion;
  /** What the version says it is, from its page, kept on its record (lib/describe.ts). */
  description?: string;
}

/**
 * Turn an extracted upload into the files that actually get stored.
 *
 * For Markdown that means compiling once, here, and storing BOTH the source and
 * the rendered entry inside the hashed bundle. Keeping both in the bundle is
 * what preserves content-hash idempotency — republishing identical Markdown is
 * still a no-op — while making a renderer upgrade correctly mint a new version,
 * because the artifact genuinely changed (SPEC §11).
 *
 * For HTML the default title is the document's own `<title>`, read from the
 * entry file, else `fallbackTitle`. An explicit title from the caller still
 * wins over either — that happens at the call site, which prefers a supplied
 * title over `compiled.title`.
 */
export function compileBundle(
  extracted: { files: BundleEntry[]; entry: string; format: "html" | "markdown"; designed?: boolean },
  fallbackTitle: string,
): CompiledBundle {
  const files: BundleFile[] = extracted.files.map((f) => ({
    rel: f.rel,
    data: f.data,
  }));
  if (extracted.format !== "markdown") {
    const entryFile = files.find((f) => f.rel === extracted.entry);
    // Only the prefix the scanner reads is decoded — the same bytes the
    // document page streams — rather than the whole entry, up to the upload cap.
    const head = entryFile ? entryFile.data.subarray(0, HEAD_SCAN_BYTES).toString("utf8") : "";
    const title = entryFile ? (titleFromHtml(head) ?? fallbackTitle) : fallbackTitle;
    const description = head ? describePage("html", head) : undefined;
    return { files, entry: extracted.entry, format: "html", title, ...(description ? { description } : {}) };
  }

  const source = files.find((f) => f.rel === extracted.entry);
  const markdown = source ? source.data.toString("utf8") : "";
  const title = titleFromMarkdown(markdown, fallbackTitle);
  const htmlRel = extracted.entry.replace(/\.(md|markdown)$/i, ".html");
  const entry = htmlRel === extracted.entry ? "index.html" : htmlRel;
  // A document that carries a design's stylesheet wears it (§25): one in the
  // upload, or, for a revision, one the version it makes will carry.
  const designed = extracted.designed ?? files.some((f) => f.rel === DESIGN_STYLESHEET);
  const rendered = renderMarkdown(markdown, { title, ...(designed ? { designHref: designHref(entry) } : {}) });

  const withHtml = files.filter((f) => f.rel !== entry);
  withHtml.push({ rel: entry, data: Buffer.from(rendered.html, "utf8") });

  const description = describePage("markdown", markdown);
  return {
    files: withHtml,
    entry,
    sourceEntry: extracted.entry,
    format: "markdown",
    rendererVersion: rendered.rendererVersion,
    title,
    ...(description ? { description } : {}),
  };
}

/** What an update is laid over: the current version's files and where its entry is. */
export interface BaseBundle {
  files: NextFile[];
  entry: string;
  sourceEntry?: string;
  format: "html" | "markdown";
  /** For Markdown, the renderer its page was made with, kept when the page is not what changed. */
  rendererVersion?: string;
  /** What the version says it is, kept when the page is not what changed. */
  description?: string;
}

const FORMAT_NAME = { html: "HTML", markdown: "Markdown", design: "a design system" } as const;

/** A version's note: one line, at most 200 characters, or none (§2). */
export const NOTE_MAX = 200;
export function versionNote(raw: unknown): string | undefined | { error: string } {
  if (raw === undefined || raw === null) return undefined;
  if (typeof raw !== "string") return { error: "note must be a line of text" };
  const note = raw.replace(/\s+/g, " ").trim();
  if (!note) return undefined;
  if (note.length > NOTE_MAX) return { error: `a version's note is at most ${NOTE_MAX} characters` };
  return note;
}

/**
 * The files a new version holds when an update arrives through a token.
 *
 * The in-app commit has always laid the edited entry over the base version's
 * files (SPEC §2, `POST /commit`). Updates through a token built the version
 * from the sent file alone, so the first revision of a bundle dropped every
 * image and stylesheet beside its entry. They follow the commit's rule now:
 *
 *   - A `.zip` is the whole new bundle. A file it leaves out is gone, but
 *     for the design and the AGENTS.md `reviseDocument` keeps (§24).
 *     It opens with the document's own page when it holds it
 *     (`resolveNextEntry`), so a version's download can be sent back.
 *   - One file replaces the ENTRY, at the base version's own path, and every
 *     other file is carried forward. The base's path rather than `index.*`,
 *     so a nested entry's relative references still resolve and the old entry
 *     does not survive beside the new one.
 *
 * The format is the document's. Converting between Markdown and HTML is not
 * something an update should do as a side effect of a file extension.
 */
export function compileRevision(
  base: BaseBundle,
  extracted: ExtractedBundle,
  fallbackTitle: string,
  maxBytes: number,
  /** For an archive: whether the version will carry a design's stylesheet the archive does not bring. */
  designed?: boolean,
): CompiledBundle | Refused {
  if (extracted.archive) extracted = { ...extracted, ...resolveNextEntry(extracted.files, extracted, { entry: pagePath(base), format: base.format }) };
  if (extracted.format !== base.format) {
    return {
      error: `this document is ${FORMAT_NAME[base.format]}, so an update to it cannot be ${FORMAT_NAME[extracted.format]}`,
    };
  }
  if (extracted.archive) return withinCap(compileBundle({ ...extracted, format: extracted.format, ...(designed ? { designed } : {}) }, fallbackTitle), maxBytes);

  const sent = extracted.files.find((f) => f.rel === extracted.entry);
  return compileOverlay(base, [{ rel: pagePath(base), data: sent?.data ?? Buffer.alloc(0) }], fallbackTitle, maxBytes);
}

/** Where a document's page is: its Markdown source, or its HTML entry. */
export function pagePath(base: Pick<BaseBundle, "entry" | "sourceEntry" | "format">): string {
  return base.sourceEntry ?? (base.format === "markdown" ? "index.md" : base.entry);
}

/**
 * Lay files over a version: each replaces the file at its path or is added,
 * and every other file is carried as it is (SPEC §2, §19). The one rule behind
 * a page sent alone, an agent's `files` and loose files dropped on a document.
 *
 * The page, when it is among them, is compiled as a page: a Markdown source
 * is rendered again. A Markdown document's HTML is never laid over, because it
 * is made from the Markdown.
 */
export function compileOverlay(
  base: BaseBundle,
  overlay: readonly NextFile[],
  fallbackTitle: string,
  maxBytes: number,
): CompiledBundle | Refused {
  const at = pagePath(base);
  if (base.format === "markdown" && overlay.some((f) => f.rel === base.entry)) {
    return { error: `${base.entry} is made from the Markdown; send the Markdown instead` };
  }
  const found = overlay.find((f) => f.rel === at);
  if (found && !inHand(found)) return { error: `${at} is the page, and the page goes up with the upload, not on its own` };
  const page = found && inHand(found) ? found : null;
  // A design is changed by a restyle alone (§25): a page laid over a version
  // that carries the design's stylesheet is rendered wearing it.
  const designed = [...base.files, ...overlay].some((f) => f.rel === DESIGN_STYLESHEET);
  const compiled: CompiledBundle = page
    ? compileBundle({ files: [{ rel: at, data: page.data }], entry: at, format: base.format, designed }, fallbackTitle)
    : {
        files: [],
        entry: base.entry,
        format: base.format,
        ...(base.sourceEntry ? { sourceEntry: base.sourceEntry } : {}),
        ...(base.rendererVersion ? { rendererVersion: base.rendererVersion } : {}),
        ...(base.description ? { description: base.description } : {}),
        title: fallbackTitle,
      };
  const byRel = new Map<string, NextFile>();
  for (const f of base.files) byRel.set(f.rel, f);
  for (const f of compiled.files) byRel.set(f.rel, f);
  for (const f of overlay) if (f.rel !== at) byRel.set(f.rel, f);
  return withinCap({ ...compiled, files: [...byRel.values()] }, maxBytes);
}

/**
 * What a whole version may be (SPEC §24): at most 2,000 files and 500 MB, and
 * nothing over 25 MB but a picture, a film or a recording, which only an
 * upload session can have brought. Each refusal carries its code, which a
 * revision's refusal keeps, so a sync pass reads it there too (SPEC §27).
 */
function withinCap(compiled: CompiledBundle, maxBytes: number): CompiledBundle | Required<Refused> {
  const total = compiled.files.reduce((n, f) => n + sizeOf(f), 0);
  if (total > maxBytes) return { error: `a version can be up to ${Math.round(maxBytes / 1024 / 1024)} MB in all, and this one comes to ${Math.ceil(total / 1024 / 1024)} MB`, code: "too-large" };
  if (compiled.files.length > MAX_BUNDLE_FILES) return { error: `a version can hold ${MAX_BUNDLE_FILES} files`, code: "too-large" };
  const big = compiled.files.find((f) => sizeOf(f) > MAX_BUNDLE_BYTES && !isStageable(f.rel));
  if (big) return { error: `${big.rel} is over 25 MB, and only a picture, a film or a recording may be`, code: "too-large" };
  // Every new version passes here, so this is where an AGENTS.md holding a credential stops (§26).
  const secret = credentialRefusal(compiled.files.filter(inHand));
  if (secret) return { error: secret, code: "credential" };
  return compiled;
}

/** Files sent beside a bundle, staged or already stored, laid in with it; a path both hold is refused. */
function withExtra(compiled: CompiledBundle, extra: readonly ListedFile[]): CompiledBundle | { error: string } {
  if (extra.length === 0) return compiled;
  const have = new Set(compiled.files.map((f) => f.rel));
  const clash = extra.find((f) => have.has(f.rel));
  if (clash) return { error: `${clash.rel} is both in the upload and sent on its own` };
  return { ...compiled, files: [...compiled.files, ...extra.map((f) => ({ rel: f.rel, size: f.size, sha256: f.sha256 }))] };
}

/** Every object under a Storage prefix, as in-memory bundle files. */
export async function readPrefix(prefix: string): Promise<BundleFile[]> {
  const [objects] = await admin.storage().bucket(bucketName()).getFiles({ prefix });
  const files: BundleFile[] = [];
  for (const obj of objects) {
    const rel = obj.name.slice(prefix.length);
    if (rel.length === 0 || rel.endsWith("/")) continue;
    const [data] = await obj.download();
    files.push({ rel, data });
  }
  return files;
}

/**
 * Mint a new version of an existing document from an update.
 *
 * The one implementation behind `update_document` and `POST /publish?update=`,
 * so an update means the same thing whichever way it arrives. The caller has
 * already decided the caller may write; this decides what the version holds.
 */
export async function reviseDocument(args: {
  db: Db;
  docRef: admin.firestore.DocumentReference;
  baseVersion: string;
  title: string;
  /** A whole bundle, or the page alone. */
  extracted?: ExtractedBundle;
  /**
   * Files laid over the current version instead (SPEC §2, §19): at exact
   * paths, or, `byName`, matched by name as loose files are (`resolveLoose`).
   */
  overlay?: { files: NextFile[]; byName?: boolean };
  /** Large media sent through sessions, or files the document already stores, beside a bundle (SPEC §24). */
  extra?: ListedFile[];
  /** Staged uploads among `overlay` or `extra`, copied into the document's stored files before minting. */
  staged?: { bucket: StagingBucket; files: StagedFile[] };
  actor: Actor;
  authorEmail: string;
  k?: string | null;
  editorsOnly?: boolean;
  note?: string;
  /**
   * Paths of the base version to leave out, with an overlay only (SPEC §27):
   * what GitHub removed from a document. A path the version does not hold is
   * no matter; the page is refused, since a version is never without it.
   */
  remove?: string[];
  /** Recorded on the version when one is minted, and on nothing when the update is the head again (SPEC §27). */
  versionFields?: VersionFields;
  /** Refused as stale when the document holds a draft as the version is minted, so it never replaces one (SPEC §27). */
  noDraft?: boolean;
  /**
   * A draft's storage prefix this revise lets go of (SPEC §27): that draft goes with the mint, accepted suggestions and all, and with a
   * deduplicated revise too; any other draft refuses as `noDraft` does. Only settling a pull request asks it (lib/github/ingest.ts).
   */
  dropDraft?: string;
  /**
   * What the history says when `dropDraft` lets a draft go (`draft.dropped`, SPEC §27): written in the transaction that deletes it, so
   * the entry is there exactly when the draft went, and a settle that keeps the draft writes none. Only with `dropDraft`.
   */
  dropped?: DroppedDraft;
  /** Read and written in the transaction that makes the version current (SPEC §27); see `commitNewVersion`. */
  alongside?: Alongside;
}): Promise<UpdateResult | PendingRefusal | AcceptedRefusal | StaleRefusal | EditingRefusal | AuthorityRefusal | SharedNameRefusal | Refused> {
  const { docRef, baseVersion, extracted, overlay } = args;
  const docId = asDocId(docRef.id);
  if (!extracted === !overlay) throw new Error("reviseDocument takes a bundle or an overlay");
  if (args.remove?.length && !overlay) throw new Error("reviseDocument removes files from an overlay only");
  const snap = baseVersion ? await docRef.collection("versions").doc(baseVersion).get() : null;
  const v = snap?.exists ? snap.data() ?? {} : null;
  const entry = typeof v?.entry === "string" ? safeBundleRelPath(v.entry) : null;
  if (!v || !entry) return { error: "this document has no current version to update" };

  const sourceEntry = typeof v.sourceEntry === "string" ? safeBundleRelPath(v.sourceEntry) : null;
  const base: BaseBundle = {
    entry,
    format: v.format === "markdown" ? "markdown" : "html",
    ...(sourceEntry ? { sourceEntry } : {}),
    ...(typeof v.rendererVersion === "string" ? { rendererVersion: v.rendererVersion } : {}),
    ...(typeof v.description === "string" ? { description: v.description } : {}),
    // Carried: named, for a stored version, and read once for a version from
    // before files were stored once (SPEC §4). An archive replaces everything
    // but what it keeps (`keptByArchive`), so of the base it needs only that.
    files: extracted?.archive ? await keptByArchive(docId, baseVersion, v) : await baseFilesOf(docId, baseVersion, v),
  };

  // A design is compiled from its stored files, a graphic among them, so what
  // was staged for one is stored before it compiles. Refused, it stays unnamed.
  if (args.staged && isDesignVersion(v)) await storeStaged(args.staged.bucket, docId, args.staged.files);

  let compiled: CompiledBundle | Refused;
  let placed: Array<{ sent: string; at: string; added?: true }> | undefined;
  if (overlay) {
    if (args.remove?.length) {
      // The page, and for Markdown the rendering made from it, go only with the document.
      const page = [pagePath(base), base.entry].find((rel) => args.remove!.includes(rel));
      if (page) return { error: `${page} is the page, and a version can't go without its page` };
      const gone = new Set(args.remove);
      base.files = base.files.filter((f) => !gone.has(f.rel));
    }
    let files = overlay.files;
    if (overlay.byName) {
      const resolved = resolveLoose(base.files.map((f) => f.rel), files, base);
      if ("matches" in resolved) {
        return resolved.matches.length > 0 ? { status: 409, error: resolved.error, matches: resolved.matches } : { error: resolved.error };
      }
      // Where each loose file went, and which were added rather than
      // replacing a file, so whoever sent them can be told.
      const had = new Set(base.files.map((f) => f.rel));
      placed = files.map((f, i) => {
        const at = resolved.files[i].rel;
        return had.has(at) ? { sent: f.rel, at } : { sent: f.rel, at, added: true as const };
      });
      files = resolved.files;
    }
    compiled = isDesignVersion(v)
      ? await reviseDesign(docId, base, files, args.title)
      : compileOverlay(base, files, args.title, MAX_VERSION_BYTES);
  } else if (isDesignVersion(v)) {
    const sent = extracted as ExtractedBundle;
    // A design's page is written from its sources, so any change compiles the
    // whole again: a bundle replaces them, and a page sent alone is its DESIGN.md.
    // Its AGENTS.md is kept as a document's is; its _design/ is compiled.
    compiled = sent.archive
      ? await reviseDesign(docId, { ...base, files: leftOutOf(base.files, sent.files).filter((f) => f.rel === AGENTS_FILE) }, sent.files, args.title)
      : await reviseDesign(docId, base, [{ rel: "DESIGN.md", data: sent.files.find((f) => f.rel === sent.entry)?.data ?? Buffer.alloc(0) }], args.title);
  } else {
    const sent = extracted as ExtractedBundle;
    // The design and the AGENTS.md an archive leaves out are kept; what it brings is its own.
    const kept = sent.archive ? leftOutOf(base.files, sent.files) : [];
    compiled = compileRevision(base, sent, args.title, MAX_VERSION_BYTES, kept.some((f) => f.rel === DESIGN_STYLESHEET));
    if (!("error" in compiled) && kept.length > 0) compiled = { ...compiled, files: [...compiled.files, ...kept] };
    if (!("error" in compiled)) compiled = withExtra(compiled, args.extra ?? []);
    if (!("error" in compiled)) compiled = withinCap(compiled, MAX_VERSION_BYTES);
  }
  if ("error" in compiled) {
    // Counted when a cap or the credential check refused it, not when the request itself was malformed.
    if ("code" in compiled && typeof compiled.code === "string") recordPublish("refused", args.actor.channel, { reason: compiled.code as PublishRefusalReason });
    return compiled;
  }
  if (args.staged && !isDesignVersion(v)) await storeStaged(args.staged.bucket, docId, args.staged.files);
  const committed = await commitNewVersion({
    db: args.db,
    docRef,
    compiled,
    actor: args.actor,
    authorEmail: args.authorEmail,
    k: args.k,
    editorsOnly: args.editorsOnly,
    baseVersion,
    ...(args.note ? { note: args.note } : {}),
    ...(args.versionFields ? { versionFields: args.versionFields } : {}),
    ...(args.noDraft ? { noDraft: true } : {}),
    ...(args.dropDraft !== undefined ? { dropDraft: args.dropDraft } : {}),
    ...(args.dropped ? { dropped: args.dropped } : {}),
    ...(args.alongside ? { alongside: args.alongside } : {}),
  });
  if (!("versionId" in committed)) return committed;
  // Nothing to mint: the draft it was told to let go of goes all the same, as it would have with the version.
  if (committed.deduped && args.dropDraft !== undefined) {
    const kept = await dropDraftAlone(args.db, docRef, baseVersion, args.dropDraft, { actor: args.actor, authorEmail: args.authorEmail, k: args.k, editorsOnly: args.editorsOnly, dropped: args.dropped });
    if (kept) return kept;
  }
  const warnings = await agentsWarnings(docRef, compiled.files);
  return { ...committed, ...(placed ? { placed } : {}), ...designResult(compiled), ...(warnings.length ? { warnings } : {}) };
}

/** What a template's AGENTS.md sent in this update lacks of its tagged parts (§26): its record is read only when one was sent. */
async function agentsWarnings(docRef: admin.firestore.DocumentReference, files: readonly NextFile[]): Promise<string[]> {
  const sent = files.find((f) => f.rel === AGENTS_FILE);
  if (!sent || !inHand(sent)) return [];
  return templateAgentsWarnings(files, (await docRef.get()).data() ?? {});
}

/**
 * What a folder or a zip keeps of the version it replaces: the document's
 * design, which only a restyle changes (§25), and its AGENTS.md, which no
 * update removes (§27). Named, for a stored version. A version from before
 * files were stored once has no design, and is read for its AGENTS.md alone.
 */
async function keptByArchive(docId: DocId, versionId: string, v: admin.firestore.DocumentData): Promise<NextFile[]> {
  if (isStoredLayout(v)) {
    return (await baseFilesOf(docId, versionId, v)).filter((f) => f.rel === AGENTS_FILE || f.rel.startsWith(`${DESIGN_DIR}/`));
  }
  if (Array.isArray(v.files) && !v.files.includes(AGENTS_FILE)) return [];
  const key = versionObjectKey(docId, versionId, v, AGENTS_FILE);
  if (!key) return [];
  try {
    const [data] = await admin.storage().bucket(bucketName()).file(key).download();
    return [{ rel: AGENTS_FILE, data }];
  } catch (e) {
    if ((e as { code?: unknown })?.code === 404) return [];
    throw e;
  }
}

/** Of what an archive keeps, what it does not bring itself: a design it brings, or an AGENTS.md, is its own. */
function leftOutOf(kept: readonly NextFile[], sent: ReadonlyArray<{ rel: string }>): NextFile[] {
  const bringsDesign = sent.some((f) => f.rel.startsWith(`${DESIGN_DIR}/`));
  const bringsAgents = sent.some((f) => f.rel === AGENTS_FILE);
  return kept.filter((f) => (f.rel === AGENTS_FILE ? !bringsAgents : f.rel.startsWith(`${DESIGN_DIR}/`) && !bringsDesign));
}

/** A design's next version: its files with these laid over them, compiled as a whole (§25). */
async function reviseDesign(docId: DocId, base: BaseBundle, overlay: readonly NextFile[], title: string): Promise<CompiledBundle | Refused> {
  const byRel = new Map<string, NextFile>();
  for (const f of base.files) byRel.set(f.rel, f);
  for (const f of overlay) byRel.set(f.rel, f);
  const made = await compileDesignBundle({ files: [...byRel.values()], fallbackTitle: title, docId });
  if ("error" in made) return { error: made.error };
  // `compiled` rides along so the result can carry the design's checks.
  return withinCap(made, MAX_VERSION_BYTES);
}

/**
 * Every reader's own trust grant on a document (`docs/{docId}/trust/{uid}`).
 *
 * Read inside the transaction that mints a version, because a transaction
 * reads before it writes, and so that the grants withdrawn are exactly the
 * ones that existed when the version became current.
 */
export async function readTrustGrants(
  tx: admin.firestore.Transaction,
  docRef: admin.firestore.DocumentReference,
): Promise<admin.firestore.DocumentReference[]> {
  const snap = await tx.get(docRef.collection("trust"));
  return snap.docs.map((d) => d.ref);
}

/**
 * Withdraw every vouch for a document's scripts: the owner's, for everyone or
 * for a team, and each reader's own. A reader trusted the scripts they had
 * seen, not whatever somebody publishes next, so personal trust goes with
 * global trust.
 *
 * The teams it ran for are remembered beside it, only so its owner can be
 * offered to run the new version for them too; nothing runs because of that
 * list. A second version before they choose finds no team on and leaves it.
 */
export function withdrawTrust(
  tx: admin.firestore.Transaction,
  docRef: admin.firestore.DocumentReference,
  grants: readonly admin.firestore.DocumentReference[],
  before: object | null | undefined,
): void {
  const teams = trustedTeamsOf(before);
  tx.set(
    docRef,
    { trusted: false, ...(teams.length > 0 ? { trustedTeams: FieldValue.delete(), trustedTeamsBefore: teams } : {}) },
    { merge: true },
  );
  for (const grant of grants) tx.delete(grant);
}

/**
 * Write options that refuse to replace an object that already exists.
 *
 * A new document's bytes go in before its record does, so `currentVersion` can
 * never point at nothing. That leaves a window in which two creates hold the
 * same id. Without this the second one overwrites the first one's v1, bytes the
 * version record promises never change, and only then fails. No test can stage
 * the race on demand, so `wiring.test.js` pins that every new-document write
 * uses this.
 */
export const CREATE_ONLY = { preconditionOpts: { ifGenerationMatch: 0 } };

/** Storage's refusal of a CREATE_ONLY write: the object is already there. */
export function isPreconditionFailure(e: unknown): boolean {
  return (e as { code?: unknown } | null)?.code === 412;
}

/**
 * Claim a new document's id in Storage: one empty object, `docs/{id}/claim`,
 * CREATE_ONLY. Stored files are shared by design, so writing them can never
 * tell two creates of one id apart; the claim can, and it comes first.
 */
export async function claimDocument(docId: DocId, bucket: StoreBucket = admin.storage().bucket(bucketName()) as unknown as StoreBucket): Promise<void> {
  await bucket.file(`docs/${docId}/claim`).save(Buffer.alloc(0), {
    contentType: "text/plain",
    resumable: false,
    ...CREATE_ONLY,
  });
}

/**
 * How long a claim must have stood before nothing can still be making the
 * document it claims. The slowest create is a GitHub pass bringing a page in,
 * which a function stops at 540 seconds (SPEC §27); a publish stops at 300.
 */
export const ABANDONED_CLAIM_MS = 15 * 60 * 1000;

/** The part of a Storage bucket that releasing an abandoned claim uses, so a test can stand in for it. */
export interface ClaimStore {
  file(name: string): {
    getMetadata(): Promise<[{ generation?: string | number; timeCreated?: string; metadata?: Record<string, unknown> | null } | undefined, ...unknown[]]>;
    delete(options: Record<string, unknown>): Promise<unknown>;
  };
}

function storageCode(e: unknown): unknown {
  return (e as { code?: unknown } | null)?.code;
}

/**
 * Release a new document's claim that the create which wrote it never
 * finished: a process killed between the claim and the record, as production
 * killed a publish for memory on 2026-12-18. Such a claim held the id for
 * good, so every later publish asking for it was given a suffix instead.
 *
 * It is released only when it is older than `ABANDONED_CLAIM_MS`, names no
 * document (an address change's claim names the one it is for), and neither a
 * record nor the address registry holds the id. A deleted document leaves a
 * tombstone record (SPEC §4), so its id stays retired. The delete is made
 * against the generation read, so a claim made meanwhile is never touched.
 * True when the id is free to claim again.
 */
export async function releaseAbandonedClaim(db: Db, docId: DocId, claims: ClaimStore, nowMs: number = Date.now()): Promise<boolean> {
  const file = claims.file(`docs/${docId}/claim`);
  let meta: Awaited<ReturnType<typeof file.getMetadata>>[0];
  try {
    [meta] = await file.getMetadata();
  } catch (e) {
    if (storageCode(e) === 404) return true;
    throw e;
  }
  const holder = meta?.metadata?.docId;
  if (typeof holder === "string" && holder !== "") return false;
  const made = Date.parse(meta?.timeCreated ?? "");
  if (meta?.generation === undefined || !Number.isFinite(made) || nowMs - made < ABANDONED_CLAIM_MS) return false;
  const [held, entry] = await Promise.all([docRefOf(db, docId).get(), addressRef(db, docId).get()]);
  if (held.exists || entry.exists) return false;
  try {
    await file.delete({ ifGenerationMatch: meta.generation });
  } catch (e) {
    if (storageCode(e) === 404) return true;
    if (storageCode(e) === 412) return false;
    throw e;
  }
  console.warn(`[publish] released an abandoned claim on ${docId}`);
  return true;
}

function defaultClaimStore(): ClaimStore {
  return admin.storage().bucket(bucketName()) as unknown as ClaimStore;
}

/** Thrown by `placeNewDocument` when an exact name was asked for and somebody holds it. */
export class NameTaken extends Error {
  constructor() {
    super("taken");
    this.name = "NameTaken";
  }
}

/**
 * Allocate an id for a NEW document and put its v1 bytes there.
 *
 * `put` claims the id it is given with `claimDocument`, then stores the files.
 * If the claim is refused, the id is in use even though no record says so
 * yet: a create racing this one, or a claim a failed create left behind. A
 * claim left long enough ago is released and the id claimed again
 * (`releaseAbandonedClaim`); otherwise the id is taken, so it gets a random
 * suffix and `put` runs once more.
 *
 * `exact` asks for `wanted` and nothing else, as a fork given an address is
 * (SPEC §21), and a document GitHub brought (SPEC §27): a name a record, a
 * registry entry or a claim holds throws `NameTaken` before anything is made,
 * rather than a surprise suffix.
 */
export async function placeNewDocument(
  db: Db,
  wanted: string,
  put: (docId: DocId) => Promise<void>,
  { exact = false, claims }: { exact?: boolean; claims?: ClaimStore } = {},
): Promise<{ docId: DocId }> {
  const released = (id: DocId) => releaseAbandonedClaim(db, id, claims ?? defaultClaimStore());
  /** `put`, and once more if the claim it was refused was abandoned and is released. */
  const putReclaiming = async (id: DocId) => {
    try {
      await put(id);
    } catch (e) {
      if (!isPreconditionFailure(e) || !(await released(id))) throw e;
      await put(id);
    }
  };
  if (exact) {
    const named = asDocId(wanted);
    const [held, entry] = await Promise.all([docRefOf(db, named).get(), addressRef(db, named).get()]);
    if (held.exists || entry.exists) throw new NameTaken();
    try {
      await putReclaiming(named);
    } catch (e) {
      if (isPreconditionFailure(e)) throw new NameTaken();
      throw e;
    }
    return { docId: named };
  }
  const docId = await uniqueDocId(db, wanted);
  try {
    await putReclaiming(docId);
    return { docId };
  } catch (e) {
    if (!isPreconditionFailure(e)) throw e;
  }
  const retryId = await uniqueDocId(db, wanted, true);
  await put(retryId);
  return { docId: retryId };
}

export interface PublishInput {
  db: Db;
  actor: Actor;
  ownerEmail: string;
  ownerUid: string;
  compiled: CompiledBundle;
  /** Large media sent through sessions, copied into the new document's stored files (SPEC §24). */
  staged?: { bucket: StagingBucket; files: StagedFile[] };
  title: string;
  folderId: string | null;
  parentMembership: Membership | null;
  /** The folder's GitHub sync marker, from the same resolved target as `parentMembership` (SPEC §27). Required, so no caller can forget it. */
  parentMarker: SyncMarker | null;
  marking?: unknown;
  /**
   * The id the publisher asked for, already checked with `isValidDocId`. If it
   * is taken the document still gets made, under a suffixed id, unless
   * `exact`; absent, the id comes from the title.
   */
  docId?: string;
  /** What the first version says about itself, from `versionNote` (§2). */
  note?: string;
  /** A design's compiled files, stored in its own document: copied into the new one before it is minted (§25). */
  copies?: VersionFile[];
  /** Which design the new document wears and why, kept where no reader can read it (§26). */
  binding?: DesignBinding | null;
  /** The template it was made from, kept beside the design, for its owner alone (§26). */
  template?: { id: string; version: string; title: string };
  /**
   * A copy of a template its owner fills in before anyone else can read it
   * (§26): minted at version 0, its sets its owner alone, until its first
   * publish makes version 1 and takes version 0 away.
   */
  unpublished?: { template: string };
  /** What kind of item it is, when the caller says (a template); a design system is one by its compiled version. */
  kind?: "template";
  /**
   * With `docId`: that id and nothing else, as a document GitHub brought is
   * made under the id reserved for it (SPEC §27). A taken id, or one a racing
   * publish claims first in Storage, throws `NameTaken` before anything of
   * this one is stored, instead of being given a suffix.
   */
  exact?: true;
  /** Its file's name, as GitHub has it, kept as it came (SPEC §27). */
  fileName?: string;
  /** Recorded on its first version, as `reviseDocument`'s are on the version it mints (SPEC §27). */
  versionFields?: VersionFields;
  /**
   * Writes that join the document's own batch, so they land with the
   * document and its first version or not at all: what GitHub brought and
   * the record of its agreement, never one without the other (SPEC §27).
   */
  together?: (batch: WriteBatch, versionId: string) => void;
}

export interface PublishResult {
  docId: DocId;
  versionId: string;
  title: string;
  fileCount: number;
  bytes: number;
  format: "html" | "markdown";
  changes: FileChanges;
  /** The `AGENTS.md` it was made with, when it has one (§26). */
  instructions?: { path: string; version: string };
}

/**
 * Create a NEW document at v1.
 *
 * `trusted: false` unconditionally: the publisher is not necessarily the author,
 * so the viewer sandboxes the bundle's scripts until somebody with standing says
 * otherwise. The OPERATOR script (`scripts/publish.mjs`) raises it separately
 * and deliberately, with Admin credentials (SPEC §6c).
 *
 * A document GitHub brought (SPEC §27) is made under its reserved id
 * (`exact`), with its file's name and its version's fields, and the record of
 * its agreement written in its own batch (`together`). Without them a publish
 * makes the same Firestore operations it always has (O3).
 */
export async function publishNewDocument(
  input: PublishInput,
): Promise<PublishResult> {
  const { db, compiled } = input;
  if (input.exact && input.docId === undefined) throw new Error("an exact publish names its id");
  const slug = slugify(input.title);
  const versionId = input.unpublished ? "v0" : "v1";
  const placed = withExtra(compiled, input.staged?.files ?? []);
  if ("error" in placed) throw counted(input.actor, new PublishRefusal(placed.error));
  const bounded = withinCap(placed, MAX_VERSION_BYTES);
  if ("error" in bounded) throw counted(input.actor, new PublishRefusal(bounded.error, bounded.code));
  const listing = listingOf(bounded.files);
  const stored = storedRecord(listing, randomUUID());
  const { fileCount, bytes } = stored;

  // Bytes first, then Firestore, so `currentVersion` can never point at a
  // version whose objects are missing.
  const { docId } = await placeNewDocument(
    db,
    input.docId ?? slug,
    async (id) => {
      await claimDocument(id);
      await storeFiles(id, compiled.files);
      if (input.copies?.length) await copyFilesInto(id, input.copies, admin.storage().bucket(bucketName()) as unknown as ForkBucket);
      if (input.staged) await storeStaged(input.staged.bucket, id, input.staged.files);
    },
    // The claim comes first in `put`, so of two racing for one exact id the
    // loser is refused there, having stored nothing.
    { exact: input.exact === true },
  );

  const membership = computeDocMembership(
    input.ownerEmail,
    emptyGrants(),
    input.parentMembership,
    undefined,
    // A copy nobody has published yet is its owner's alone, wherever it is filed.
    !!input.unpublished,
  );
  const account = input.marking === undefined && input.ownerUid
    ? await db.collection("users").doc(input.ownerUid).get() : null;
  const marking: Marking = resolveMarking(input.marking === undefined ? account?.get("defaultMarking") : input.marking);
  const docRef = docRefOf(db, docId);

  const batch = db.batch();
  batch.create(docRef, {
    docId,
    title: input.title,
    slug,
    ownerUid: input.ownerUid,
    ownerEmail: input.ownerEmail,
    currentVersion: versionId,
    ...emptyGrants(),
    ...membership,
    folderId: input.folderId,
    ...(input.fileName !== undefined ? { fileName: input.fileName } : {}),
    // Filed inside a synced tree, it is part of it from its first version (SPEC §27).
    ...inheritedMarker(docId, { sync: input.parentMarker }, null),
    visibility: "private",
    publicEdit: false,
    trusted: false,
    marking,
    // A design system is one from its first version and never stops being one (§25).
    ...(compiled.design ? { kind: "design" } : input.kind ? { kind: input.kind } : {}),
    // A template made since its AGENTS.md's parts were tagged is told when they are not (§26, ADR 0049).
    ...(input.kind === "template" && !compiled.design ? { agentsTagged: true } : {}),
    ...(input.unpublished ? { unpublished: { at: now(), template: input.unpublished.template } } : {}),
    createdAt: now(),
    updatedAt: now(),
    // Its first version is one of the versions published (SPEC §17); a copy's
    // version 0 is not, and its first publish counts its version 1.
    stats: { commits: input.unpublished ? 0 : 1 },
  });
  if (input.binding || input.template) {
    batch.set(db.collection("bindings").doc(docId), {
      ...(input.binding ? { design: input.binding } : {}),
      ...(input.template ? { template: input.template } : {}),
      updatedAt: now(),
    });
  }
  batch.create(docRef.collection("versions").doc(versionId), {
    versionId,
    label: versionId,
    entry: compiled.entry,
    format: compiled.format,
    ...(compiled.sourceEntry ? { sourceEntry: compiled.sourceEntry } : {}),
    ...(compiled.rendererVersion ? { rendererVersion: compiled.rendererVersion } : {}),
    ...(compiled.design ? { design: compiled.design } : {}),
    ...(compiled.description ? { description: compiled.description } : {}),
    ...(input.note ? { note: input.note } : {}),
    // The copy before its first publish: the change log leaves it out (lib/events.ts).
    ...(input.unpublished ? { unpublished: true } : {}),
    ...versionFieldsOf(input.versionFields),
    ...stored,
    parentVersion: null,
    origin: "upload",
    publishedVia: publishedViaOf("upload", input.actor),
    publishedByEmail: input.ownerEmail,
    publishedBy: input.actor,
    publishedAt: now(),
  });
  input.together?.(batch, versionId);
  await batch.commit();
  // A design chosen for it, not inherited from its folder or template, is one its publisher applied (§25).
  if (input.binding?.reason === "chosen" && input.ownerUid) await rememberDesign(db, input.ownerUid, input.binding.id);

  await syncPresenceAccess(docId, membership.members, membership.editorMembers);
  // Private on its own, but filed under a public folder it is public through
  // that folder, and must be listed the moment it exists (SPEC §13, §17).
  if (input.folderId) await syncPublicProjection(db, docId);

  recordPublish("new-document", input.actor.channel, { bytes });
  return {
    docId,
    versionId,
    title: input.title,
    fileCount,
    bytes,
    format: compiled.format,
    changes: { changed: fileCount, unchanged: 0, removed: 0 },
    ...instructionsOf(compiled.files, versionId),
  };
}

export interface UpdateResult {
  versionId: string;
  contentHash: string;
  fileCount: number;
  bytes: number;
  deduped: boolean;
  /** Against the version it replaces, when that version's list is known without reading it. */
  changes?: FileChanges;
  /** For loose files laid over by name: where each one went. */
  placed?: Array<{ sent: string; at: string; added?: true }>;
  /** For a design system: how its checks came out, so whoever sent it can fix and send again (§25). */
  checks?: ReturnType<typeof designResult>["checks"];
  /** The `AGENTS.md` the version holds, the one the next change is made under (§26). */
  instructions?: { path: string; version: string };
}

/** What a settle tells the history of the draft it let go (`draft.dropped`, SPEC §27): the pull request, how it ended, whose connection, and who closed it. */
export type DroppedDraft = { pr: number; merged: boolean; conn: string; login: string | null };

/** The editors' entry for a dropped draft, in the transaction that deletes it. It mints no version and emails nobody. */
function addDroppedDraft(tx: admin.firestore.Transaction, docRef: admin.firestore.DocumentReference, actor: Actor, d: DroppedDraft): void {
  addEvent(tx, docRef, {
    type: "draft.dropped",
    audience: "editors",
    actor: eventActor(actor),
    data: { pr: d.pr, merged: d.merged, conn: d.conn, ...(d.login ? { login: d.login } : {}) },
  });
}

/** Whether the document's draft is the one a revise was told to let go of (`dropDraft`, SPEC §27). */
function dropsDraft(prefix: string | undefined, doc: admin.firestore.DocumentData | undefined): boolean {
  const draft = doc?.draft as { storagePrefix?: unknown } | null | undefined;
  return prefix !== undefined && draft != null && draft.storagePrefix === prefix;
}

/**
 * A deduplicated revise told to let go of a draft (SPEC §27): that draft goes, as a commit of a draft identical to the head lets its
 * own go, the live session retired with it, while the document is still at `base`, nobody is in the editor, and the caller may still
 * write it, as the mint asks in its transaction (a document in the Trash included). Any other draft refuses as `noDraft` does, and a
 * newer version as stale. Nothing when there is no draft.
 */
async function dropDraftAlone(
  db: Db,
  docRef: admin.firestore.DocumentReference,
  base: string,
  prefix: string,
  who: { actor: Actor; authorEmail: string; k?: string | null; editorsOnly?: boolean; dropped?: DroppedDraft },
): Promise<StaleRefusal | EditingRefusal | AuthorityRefusal | null> {
  const docId = asDocId(docRef.id);
  if ((await docRef.get()).data()?.draft == null) return null;
  const editing = await editorsRefusal(docId, "published");
  if ("refusal" in editing) return editing.refusal;
  let dropped: unknown;
  let retiredEpoch = "initial";
  let outcome: "stale" | "none" | "drafted" | "dropped";
  try {
    outcome = await db.runTransaction(async (tx) => {
      dropped = undefined;
      const cur = (await tx.get(docRef)).data();
      if (cur?.currentVersion !== base) return "stale" as const;
      if (cur?.draft == null) return "none" as const;
      if (!dropsDraft(prefix, cur)) return "drafted" as const;
      await assertWriteAuthority(tx, docRef, cur, { uid: who.actor.uid ?? "", emailLower: who.authorEmail }, { k: who.k, editorsOnly: who.editorsOnly });
      dropped = cur.draft;
      retiredEpoch = String(cur.liveEpoch ?? "initial");
      tx.update(docRef, { draft: FieldValue.delete(), liveEpoch: randomUUID(), updatedAt: now() });
      if (who.dropped) addDroppedDraft(tx, docRef, who.actor, who.dropped);
      return "dropped" as const;
    });
  } catch (e) {
    if (e instanceof WriteAuthorityError) return { ...e.detail, status: e.status, error: e.message } as AuthorityRefusal;
    throw e;
  }
  if (outcome === "stale" || outcome === "drafted") {
    const currentVersion = String((await docRef.get()).data()?.currentVersion ?? "");
    return outcome === "stale"
      ? { error: "Somebody published a newer version while this one was uploading. Read it, then update it again.", status: 409, currentVersion }
      : { error: "Somebody saved a draft of this document while this one was uploading. Read it, then update it again.", status: 409, currentVersion };
  }
  if (outcome === "dropped") {
    await removeDraftSnapshot(docId, dropped);
    await retireLiveSession(db, docId, retiredEpoch);
  }
  return null;
}

/**
 * Mint a new version of an existing document from supplied content.
 *
 * Used by every update that sends a whole new document rather than editing a
 * draft: `update_document`, the CLI and a file uploaded in the app. The dedup
 * rule is the same one the in-app commit uses, which is what makes "publish
 * the same thing twice" safe for an agent that cannot remember whether it
 * already did.
 *
 * A new version through here is an upload, so it is never trusted: the owner's
 * trust and every reader's own are withdrawn with the same write that makes it
 * current (SPEC §6c). A deduplicated update changes nothing and keeps them.
 *
 * It replaces the draft, so it is refused while anybody is in the editor, and
 * once it is current it drops what the draft left behind (SPEC §6a, §6b).
 */
/** What a caller reads in the transaction that mints a version, answering what it writes there (`commitNewVersion`). */
export type Alongside = (tx: admin.firestore.Transaction, versionId: string) => Promise<((tx: admin.firestore.Transaction) => void) | null>;

export async function commitNewVersion(args: {
  db: Db;
  docRef: admin.firestore.DocumentReference;
  compiled: CompiledBundle;
  actor: Actor;
  authorEmail: string;
  k?: string | null;
  editorsOnly?: boolean;
  baseVersion: string | null;
  note?: string;
  /** Written on the version this mints, never on a deduplicated one (SPEC §27). */
  versionFields?: VersionFields;
  /**
   * A document holding a draft refuses this as stale, read where the version
   * becomes current: what GitHub sends comes in only over what was agreed,
   * never over a draft somebody saved meanwhile (SPEC §27). No other caller
   * asks it, so every other update replaces a draft as it always has.
   */
  noDraft?: boolean;
  /**
   * The storage prefix of the one draft this may replace, accepted suggestions and all: any other refuses as `noDraft` does. Settling a
   * pull request asks it, for the draft the pull request carried (SPEC §27).
   */
  dropDraft?: string;
  /** The `draft.dropped` entry written with the drop; see `reviseDocument`. */
  dropped?: DroppedDraft;
  /**
   * Read in the transaction that makes the version current, after its own
   * checks, and what it answers written there with the version: what GitHub
   * sends and the record of its agreement land together or not at all, so no
   * crash between them ever reads the import as Bikeshed's change (SPEC §27).
   * What it throws refuses the version. No other caller asks it.
   */
  alongside?: Alongside;
}): Promise<UpdateResult | PendingRefusal | AcceptedRefusal | StaleRefusal | EditingRefusal | AuthorityRefusal> {
  const { db, docRef, compiled } = args;
  const docId = asDocId(docRef.id);
  const listing = listingOf(compiled.files);
  const attempt = randomUUID();
  const stored = storedRecord(listing, attempt);
  const { contentHash, fileCount, bytes } = stored;
  const versionsRef = docRef.collection("versions");

  const currentVersion = args.baseVersion ?? (await docRef.get()).data()?.currentVersion;
  const dup = typeof currentVersion === "string" && currentVersion ? await versionsRef.doc(currentVersion).get() : null;
  const changes = changesFrom(headListing(docId, dup?.data()), listing);
  if (dup?.exists && sameAsHead(dup.data(), compiled.files, listing)) {
    recordPublish("identical", args.actor.channel);
    // The head's own hash, in whichever framing it was minted with.
    return {
      versionId: dup.id,
      contentHash: String(dup.data()?.contentHash),
      fileCount,
      bytes,
      // No `changes`: an identical update changes nothing, and `deduped` says so.
      deduped: true,
      ...instructionsOf(compiled.files, dup.id),
    };
  }

  // After the dedup above, so an identical update stays a no-op whatever is
  // pending, and before anything is uploaded, so a refusal leaves no bytes.
  // Whoever is in the editor would lose their typing to this version, and the
  // next save of theirs would be refused as stale.
  const refuse = <T>(reason: PublishRefusalReason, refusal: T): T => {
    recordPublish("refused", args.actor.channel, { reason });
    return refusal;
  };
  const editing = await editorsRefusal(docId, "published");
  if ("refusal" in editing) return refuse("editing", editing.refusal);
  const refused = await refuseIfPending(docRef, args.baseVersion ?? "");
  if (refused) return refuse("pending", refused);
  // This path deletes the draft; changes accepted into it would go with it.
  const held = await refuseIfAcceptedInDraft(docRef, args.baseVersion ?? "");
  if (held && (args.dropDraft === undefined || !dropsDraft(args.dropDraft, (await docRef.get()).data()))) return refuse("accepted", held);

  const allVersions = await versionsRef.get();
  let maxN = 0;
  for (const d of allVersions.docs) {
    const m = /^v(\d+)$/.exec(d.id);
    if (m) maxN = Math.max(maxN, Number(m[1]));
  }
  const versionId = `v${maxN + 1}`;
  // Only what this version brings is written; what it carries is already stored,
  // and so is anything it brings that the head already names (a design's
  // stylesheet a revision wrote again unchanged), so neither is sent twice.
  await storeFiles(docId, compiled.files, undefined, new Set((headListing(docId, dup?.data()) ?? []).map((f) => f.sha256)));

  const base = args.baseVersion ?? "";
  let replacedDraft: unknown;
  let retiredEpoch = "initial";
  let candidateMayHaveCommitted = false;
  try {
    await db.runTransaction(async (tx) => {
      // Both asked again here, where the version becomes current: the checks
      // above ran before the upload, and either may have changed during it.
      const cur = await tx.get(docRef);
      const candidate = await tx.get(versionsRef.doc(versionId));
      if (candidateMayHaveCommitted && candidate.data()?.attempt === attempt) return;
      if (base && cur.data()?.currentVersion !== base) throw new Error("STALE");
      assertNotWithdrawing(cur.data(), listing);
      await assertWriteAuthority(tx, docRef, cur.data() ?? {}, { uid: args.actor.uid ?? "", emailLower: args.authorEmail }, { k: args.k, editorsOnly: args.editorsOnly });
      if (await anyOpenThread(tx, docRef, base, "suggestions")) throw new Error("PENDING");
      if (!dropsDraft(args.dropDraft, cur.data()) && (await anyAcceptedInDraft(tx, docRef, base, cur.data()))) throw new Error("ACCEPTED");
      if ((args.noDraft || args.dropDraft !== undefined) && cur.data()?.draft != null && !dropsDraft(args.dropDraft, cur.data())) throw new Error("DRAFTED");
      replacedDraft = cur.data()?.draft;
      retiredEpoch = String(cur.data()?.liveEpoch ?? "initial");
      // Its reads come before any write, as a transaction's must.
      const along = args.alongside ? await args.alongside(tx, versionId) : null;
      await mintVersion(tx, cur.data());
      along?.(tx);
      // After every read, as a transaction's writes must be; only for the draft this revise was told to let go of.
      if (args.dropped && dropsDraft(args.dropDraft, cur.data())) addDroppedDraft(tx, docRef, args.actor, args.dropped);
      candidateMayHaveCommitted = true;
    });
  } catch (e) {
    // Nothing written above is removed on a refusal: stored files are shared,
    // with older versions and with any concurrent publish of the same bytes,
    // and a retry of this one reuses them.
    if (e instanceof WriteAuthorityError) return refuse("authority", { ...e.detail, status: e.status, error: e.message });
    const reason = (e as Error).message;
    if (reason === "WITHDRAWING") return refuse("withdrawing", { error: WITHDRAWING_MESSAGE, status: 409 as const, currentVersion: String((await docRef.get()).data()?.currentVersion ?? "") });
    if (reason === "PENDING") {
      const pending = await refuseIfPending(docRef, base);
      if (pending) return refuse("pending", pending);
    }
    if (reason === "ACCEPTED") {
      const held = await refuseIfAcceptedInDraft(docRef, base);
      if (held) return refuse("accepted", held);
    }
    if (reason === "DRAFTED") {
      return refuse("drafted", {
        error: "Somebody saved a draft of this document while this one was uploading. Read it, then update it again.",
        status: 409 as const,
        currentVersion: String((await docRef.get()).data()?.currentVersion ?? ""),
      });
    }
    if (reason === "STALE" || reason === "CONFLICT" || reason === "PENDING" || reason === "ACCEPTED") {
      const fresh = await docRef.get();
      return refuse("stale", {
        error: "Somebody published a newer version while this one was uploading. Read it, then update it again.",
        status: 409 as const,
        currentVersion: String(fresh.data()?.currentVersion ?? ""),
      });
    }
    throw e;
  }

  // Only once the version is current, so a refused or stale update leaves the
  // draft and its log to the people editing them.
  await removeDraftSnapshot(docId, replacedDraft);
  await retireLiveSession(db, docId, retiredEpoch);

  recordPublish("new-version", args.actor.channel, { bytes });
  return { versionId, contentHash, fileCount, bytes, deduped: false, ...(changes ? { changes } : {}), ...instructionsOf(compiled.files, versionId) };

  async function mintVersion(tx: admin.firestore.Transaction, before: object | undefined): Promise<void> {
    const vRef = versionsRef.doc(versionId);
    if ((await tx.get(vRef)).exists) throw new Error("CONFLICT");
    const grants = await readTrustGrants(tx, docRef);
    tx.set(vRef, {
      versionId,
      label: versionId,
      entry: compiled.entry,
      format: compiled.format,
      ...(compiled.sourceEntry ? { sourceEntry: compiled.sourceEntry } : {}),
      ...(compiled.rendererVersion
        ? { rendererVersion: compiled.rendererVersion }
        : {}),
      ...(compiled.design ? { design: compiled.design } : {}),
      ...(compiled.description ? { description: compiled.description } : {}),
      ...(args.note ? { note: args.note } : {}),
      ...versionFieldsOf(args.versionFields),
      ...stored,
      parentVersion: args.baseVersion,
      origin: "upload",
      publishedVia: publishedViaOf("upload", args.actor),
      publishedByEmail: args.authorEmail,
      publishedBy: args.actor,
      publishedAt: now(),
    });
    tx.set(
      docRef,
      {
        currentVersion: versionId,
        liveEpoch: randomUUID(),
        draft: FieldValue.delete(),
        updatedAt: now(),
        stats: {
          commits: FieldValue.increment(1),
          lastEditedAt: now(),
          lastEditedByEmail: args.authorEmail,
        },
      },
      { merge: true },
    );
    withdrawTrust(tx, docRef, grants, before);
  }
}
