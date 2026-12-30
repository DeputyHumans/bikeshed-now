// SPDX-License-Identifier: Apache-2.0
// The document tools: listing, reading, publishing, forking and revising (SPEC §19, §21).

import { isStoredLayout, storedFiles, versionFiles, versionObjectKey, versionStorageIdentity, type StoredVersionFields } from "../../lib/storage";
import { AGENTS_FILE, readInstructions, templateAgentsWarnings } from "../../lib/instructions";
import { AGENTS_RULE, AGENTS_RULE_CREATE, AGENTS_RULE_FOLLOW } from "../../lib/agentsRule";
import { ASSETS_CONVENTION_SHORT, FILES_CONVENTION_SHORT, PLACEHOLDER_CONVENTION_SHORT, PORTABLE_CONVENTION_SHORT, SLIDES_CONVENTION_SHORT, UPDATE_CONVENTION_SHORT, WATCH_CONVENTION_SHORT } from "../../lib/conventions";
import * as admin from "firebase-admin";
import { FieldPath } from "firebase-admin/firestore";
import { mutationVersion, originOf, selectedVersion } from "../../lib/versions";
import { bucketName, publicOrigin } from "../../config";
import { actedThrough, isAutomated, type Actor } from "../../lib/actor";
import {
  canEdit,
  canManageSharing,
  canSuggest,
  isDocEditor,
  expiryMs,
  isFrozen,
  isTrashed,
  isUnpublished,
  UNPUBLISHED_WRITE,
  isMember,
  visibilityOf,
  type DocAclData,
} from "../../lib/acl";
import { readBinding } from "../../lib/design/apply";
import { filedIn, listedIn } from "../../lib/audience";
import { extractBundle, type ExtractedBundle } from "../../lib/bundle";
import type { NextFile } from "../../lib/blobs";
import { AGENT_PICTURE_BYTES, decodeAgentFiles, PICTURE_EXTENSIONS, pictureType, TEXT_EXTENSIONS, type PageSlots } from "../../lib/files";
import { BAD_DOC_ID, isValidDocId, kindOf, resolveFolderTarget, slugify, SPACE_NAME } from "../../lib/folders";
import { forkDocument, lineageFor } from "../../lib/fork";
import { pagePath, publishNewDocument, reviseDocument, versionNote } from "../../lib/publish";
import { compileUpload, designResult, isDesignVersion } from "../../lib/design/bundle";
import { designForNew, restyleDocument } from "../../lib/design/restyle";
import { publishFirst, templateRefusal, useTemplate } from "../../lib/templates";
import { capCatalogue, listCatalogue, pageCatalogue, readSource, sourceCounts, type CatalogueItem } from "../../lib/catalogue";
import { ENERGIES, HUES, TYPES, parseFacetFilter } from "../../lib/design/facets";
import { externalFetches } from "../../lib/design/fetches";
import {
  composeReading,
  contentAddress,
  readerAddress,
  readingPreamble,
} from "../../lib/markdown/reading";
import { opensWithOwnFrontMatter } from "../../lib/markdown/source";
import { storedReading } from "../../lib/markdown/stored";
import { commitDraft } from "../../lib/draft";
import { editorsRefusal } from "../../lib/presence";
import { MAX_BUNDLE_BYTES } from "../../config";
import { safeRelPath, safeSegment } from "../../lib/http";
import { addressOf, asDocId, bornRecord, docRef, recordAddress, resolveDocById, type DocId } from "../../lib/address";
import { documentGithub } from "../../lib/github/agents";
import { DESIGN_WRITTEN } from "../../lib/github/layout";
import {
  LIST_LIMIT,
  SOURCE_LIMIT,
  LOOKS_LIKE_HTML,
  pageEnd,
  offsetOf,
  str,
  whereAndWho,
  startingCursor,
  LINK_KEY_DESCRIPTION,
  READ_KEY_DESCRIPTION,
  loadDoc,
  loadDocForRead,
  refuseIfFrozen,
  recordApiRead,
  withContent,
  withReaderAddress,
  lineageForAgent,
  designChoice,
} from "./shared";
import type { ToolDefinition } from "./shared";
import { namedUploads, UPLOADS_SCHEMA } from "./uploads";

const FILES_SCHEMA = {
  type: "array",
  description:
    "Files beside the page, at the relative paths it references them by: every picture, stylesheet, script and font it uses, never inlined in it as data: or base64. " +
    "Text files (css, js, mjs, json, svg, vtt, txt, csv, md, html, xml) go as text, as you would write them inline. " +
    "A small binary (an icon, a font, a pdf) goes as base64, without a data: prefix. " +
    "A picture, video or audio you have as a file goes through open_uploads instead, at full size: never shrink one to write it out here. " +
    "Up to 10 MB in all; anything else is a folder for bikeshed publish.",
  items: {
    type: "object",
    required: ["path", "content"],
    properties: {
      path: { type: "string", description: "Relative path, e.g. style.css or img/chart.png." },
      content: { type: "string" },
      encoding: { type: "string", enum: ["utf8", "base64"], description: "Default utf8." },
    },
  },
} as const;

export const DOCUMENT_TOOLS: ToolDefinition[] = [
  {
    name: "list_documents",
    description:
      "Your documents and those shared with you, newest first: metadata only, so read one with get_document. A public document nobody shared with you is not listed.",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", description: `Maximum rows (default 20, max ${LIST_LIMIT}).` },
        cursor: { type: "string", description: "The `nextCursor` from a previous call." },
      },
    },
    async run(ctx, args) {
      const limit = Math.min(Number(args.limit) || 20, LIST_LIMIT);
      let q = ctx.db
        .collection("docs")
        .where("members", "array-contains", ctx.caller.emailLower)
        .orderBy("createdAt", "desc")
        .limit(limit + 1);
      const cursor = str(args, "cursor");
      if (cursor) {
        // The last row of the page before, as nextCursor named it.
        const after = await resolveDocById(ctx.db, cursor);
        if (after) q = q.startAfter(after.snap);
      }
      const snap = await q.get();
      // The Trash is list_trash's (SPEC §4): a trashed document is its owner's
      // and frozen, not something to work on. A page may come back short; its
      // cursor is still the last row read, so nothing is skipped or repeated.
      const page = snap.docs.slice(0, limit).filter((d) => !isTrashed(d.data()));

      /**
       * `format` lives on the VERSION, not on the document — a document's
       * format is whatever its current version is. Reading it off the document
       * record returned "html" for every row, including Markdown documents,
       * which is one of only seven fields this tool returns and the one an
       * agent uses to decide what it is about to receive.
       *
       * Fetched with a single getAll rather than N sequential gets, and
       * deliberately NOT denormalized onto the document: that would add a field
       * three separate paths have to keep in step, including version
       * withdrawal, to save one batched round trip.
       */
      const versionRefs = page
        .map((d) => {
          const current = d.data().currentVersion;
          return typeof current === "string" && current
            ? d.ref.collection("versions").doc(current)
            : null;
        })
        .filter((r): r is admin.firestore.DocumentReference => r !== null);
      const versions = versionRefs.length > 0 ? await ctx.db.getAll(...versionRefs) : [];
      const formatOf = new Map(
        versions.map((v) => [v.ref.parent.parent!.id, v.data()?.format === "markdown" ? "markdown" : "html"]),
      );
      const paths = await filedIn(ctx.db, ctx.caller, page.map((d) => d.data().folderId));
      // Where other people filed it, among folders the caller can open (SPEC §13).
      const listings = await Promise.all(page.map((d) => listedIn(ctx.db, ctx.caller, Array.isArray(d.data().placedIn) ? d.data().placedIn : [])));

      const rows = page.map((d, i) => {
        const v = d.data();
        return {
          id: d.id,
          // Where a person reaches it now; `id` never changes (SPEC §4).
          address: addressOf(asDocId(d.id), v),
          title: v.title,
          // Which space it lives in (§26): templates and design systems are listed with documents.
          space: SPACE_NAME[kindOf(v)],
          version: v.currentVersion,
          format: formatOf.get(d.id) ?? "html",
          visibility: visibilityOf(v as DocAclData),
          // Reported, never settable here: narrowing a document's reach is
          // still a decision about who may read it, and this surface does not
          // make those (SPEC §19).
          expiresAt: expiryMs(v as DocAclData),
          owner: v.ownerEmail,
          // Off the record, so free: whether it is a fork, and how many forks it
          // has. Where they came from is get_lineage's, per caller (SPEC §21).
          forked: v.forked === true,
          forks: typeof v.stats?.forks === "number" ? v.stats.forks : 0,
          // Where it lives, which is also who else can read it; null at the root.
          filedIn: (typeof v.folderId === "string" && paths.get(v.folderId)) || null,
          ...(listings[i].length > 0 ? { alsoIn: listings[i] } : {}),
          updatedAt: (v.updatedAt as admin.firestore.Timestamp)?.toDate?.().toISOString(),
        };
      });
      return {
        documents: rows,
        nextCursor: snap.docs.length > limit ? snap.docs[limit - 1].id : null,
      };
    },
  },

  {
    name: "list_templates",
    description:
      "The templates and design systems your person can start from: `yours`, `shared` with them, `usedBefore` and `builtIn`, each with its kind, " +
      "description and folder's path, and a template with its own design; `recent` holds the designs they applied last. " +
      "Prefer their own and shared templates to built-in ones, pick by description and folder, and write without one rather than force a poor fit. " +
      "Read a template's brief with get_document, then publish_document with `template`. " +
      "Built in holds up to 500 and every other list 50; `sources` says how many each has in all, and `source` with `cursor` pages one list, 25 at a time.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Words that must all appear, e.g. \"invoice\" or \"weekly update\". Optional." },
        space: {
          type: "string",
          enum: ["templates", "designs"],
          description: "Only templates, or only design systems. Default both.",
        },
        facets: {
          type: "object",
          description: "Design systems only, each optional: the ground they are drawn on, their main colour's hue, their headings' face, how much they commit to colour and effect.",
          properties: {
            ground: { type: "string", enum: ["light", "dark"] },
            hue: { type: "string", enum: [...HUES] },
            type: { type: "string", enum: [...TYPES] },
            energy: { type: "string", enum: [...ENERGIES] },
          },
        },
        source: {
          type: "string",
          description: 'One list to page through: "recent", "team" (shared with your person), "yours", "builtin", "builtin:<folderId>" (a Built in folder and those under it) or "all". Optional.',
        },
        cursor: { type: "string", description: "With source: the `next` a previous page returned." },
      },
    },
    async run(ctx, args) {
      const space = str(args, "space");
      if (space && space !== "templates" && space !== "designs") throw new Error('space is "templates" or "designs"');
      const kinds: Array<"template" | "design"> = space === "templates" ? ["template"] : space === "designs" ? ["design"] : ["template", "design"];
      const raw = args.facets && typeof args.facets === "object" ? (args.facets as Record<string, unknown>) : {};
      const facets = parseFacetFilter(Object.entries(raw).map(([k, v]) => `${k}:${String(v)}`).join(","));
      const whole = await listCatalogue(ctx.db, ctx.caller, { kinds, query: str(args, "query"), facets, whole: true });
      const withUrl = (items: CatalogueItem[]) => items.map((i) => withReaderAddress(i, i));
      const source = args.source === undefined ? null : readSource(args.source);
      if (args.source !== undefined && !source) throw new Error('source is "recent", "team", "yours", "builtin", "builtin:<folderId>" or "all"');
      if (source) {
        const page = pageCatalogue(whole, source, args.cursor);
        return { items: withUrl(page.items), next: page.next, total: page.total, sources: sourceCounts(whole) };
      }
      const listed = capCatalogue(whole);
      return {
        yours: withUrl(listed.yours),
        shared: withUrl(listed.shared),
        usedBefore: withUrl(listed.usedBefore),
        builtIn: withUrl(listed.builtIn),
        ...(kinds.includes("design") ? { recent: withUrl(listed.recent) } : {}),
        sources: sourceCounts(whole),
      };
    },
  },

  {
    name: "list_versions",
    description: "List a document's published versions, newest first. Historical content and feedback remain readable but cannot be changed. Use get_document or get_comments with a returned version.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string" },
        k: { type: "string", description: READ_KEY_DESCRIPTION },
        limit: { type: "integer", description: "Maximum rows (default 20, max 50)." },
        cursor: { type: "string", description: "The nextCursor from the preceding page." },
      },
    },
    async run(ctx, args) {
      const { id, ref, data } = await loadDocForRead(ctx, str(args, "id"), str(args, "k"));
      const limit = args.limit === undefined ? 20 : args.limit;
      if (typeof limit !== "number" || !Number.isInteger(limit) || limit < 1 || limit > LIST_LIMIT) {
        throw new Error("limit must be an integer from 1 to 50");
      }
      let q = ref.collection("versions").orderBy("publishedAt", "desc").orderBy(FieldPath.documentId(), "desc").limit(limit + 1);
      if (args.cursor !== undefined) {
        if (typeof args.cursor !== "string" || !safeSegment(args.cursor)) throw new Error("cursor must be the nextCursor a previous list_versions call returned");
        const cursor = await ref.collection("versions").doc(args.cursor).get();
        if (!cursor.exists || !cursor.data()?.publishedAt) throw new Error("the version that cursor names is gone: call list_versions again without cursor");
        q = q.startAfter(cursor.data()!.publishedAt, cursor.id);
      }
      const snap = await q.get();
      // Who published, and through which credential, is a member's to know:
      // a link holder learns how each version arrived and whether a person
      // did it, never an address or a token's name (SPEC §17).
      const member = isMember(data as DocAclData, ctx.caller.uid, ctx.caller.emailLower);
      return {
        id: ref.id,
        currentVersion: data.currentVersion,
        versions: snap.docs.slice(0, limit).map((v) => {
          const row = v.data();
          const by = row.publishedBy as Actor | undefined;
          return withReaderAddress({
            version: v.id,
            label: row.label ?? v.id,
            publishedAt: row.publishedAt?.toDate?.().toISOString() ?? null,
            format: row.format === "markdown" ? "markdown" : "html",
            contentHash: row.contentHash ?? null,
            isCurrent: v.id === data.currentVersion,
            origin: originOf(row),
            ...(typeof row.note === "string" && row.note ? { note: row.note } : {}),
            automated: by ? isAutomated(by) : null,
            ...(member ? { publishedBy: row.publishedByEmail ?? null, ...(by?.channel ? actedThrough(by) : {}) } : {}),
          }, { id, data }, v.id, str(args, "k") || undefined);
        }),
        nextCursor: snap.docs.length > limit ? snap.docs[limit - 1].id : null,
      };
    },
  },

  {
    name: "get_document",
    description:
      "Read a document, template or design system. `agents`, first when it has one, is its AGENTS.md with the rule for following it: read it before you act on the item. " +
      "An HTML document comes, by default, as a Markdown READING made for agents, under `markdown`: " +
      "it opens with front matter saying it is a reading, what it left out (styling, scripts, figures drawn in code) and where the original is. " +
      "Read it to understand or comment on the document; never send it back through update_document. " +
      'To revise an HTML document, read its source with as: "source", which returns the HTML exactly as published, under `source`. ' +
      "A Markdown-authored document always returns its Markdown source under `source`, and a design system its DESIGN.md. " +
      "A design system or template lists its `files`, each path and size; read one with `path`. " +
      `Content comes in pages of ${SOURCE_LIMIT.toLocaleString("en-US")} characters: \`truncated\` says there is more, ` +
      "and you read the rest by calling again with `offset` set to `nextOffset` and the same `version`. " +
      "Never send a cut source back through update_document: the new version would lose everything after the cut. " +
      "In a folder synced with GitHub it also tells a member its file name and where it stands there (`github`), and names the repository when you can read the folder that syncs.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document's id, from list_documents, or the part of its link after /d/." },
        version: {
          type: "string",
          description: "A specific version, e.g. v3. Defaults to current. Required with offset, so every page comes from one version.",
        },
        as: {
          type: "string",
          enum: ["markdown", "source"],
          description:
            'For an HTML document: "markdown" (the default) for a reading made for agents, "source" for the HTML as published, which is what you revise. A Markdown document returns its source either way.',
        },
        offset: {
          type: "integer",
          minimum: 0,
          description: "Where to start reading, in characters: the nextOffset a previous call returned. Defaults to 0.",
        },
        path: {
          type: "string",
          description:
            "One file of the version instead of its page, by its path, e.g. VOICE.md, fonts/fonts.css or img/chart.svg: " +
            `a text file comes back as text under \`file\`, paged like a source; a PNG, JPEG, GIF or WebP up to ${AGENT_PICTURE_BYTES / 1024 / 1024} MB as an image you can look at; any other file as its size and hash.`,
        },
        k: {
          type: "string",
          description: READ_KEY_DESCRIPTION,
        },
      },
    },
    async run(ctx, args) {
      const asked = str(args, "as");
      const path = str(args, "path");
      if (path && asked) throw new Error("ask for a file by path, or for the page as markdown or source, not both");
      if (path && !safeRelPath(path)) throw new Error("invalid path: give a file's path inside the document, such as img/chart.png");
      if (asked && asked !== "markdown" && asked !== "source") {
        throw new Error('as must be "markdown" or "source"');
      }
      const offset = offsetOf(args);
      if (offset > 0 && args.version === undefined) {
        throw new Error(
          "pass the version you read first, e.g. v3, together with offset: every page has to come from the same version",
        );
      }
      const { id, ref, data, proof, viaFolder, basis } = await loadDocForRead(ctx, str(args, "id"), str(args, "k"));
      const versionId = selectedVersion(args.version, data.currentVersion);
      const isCurrent = versionId === data.currentVersion;
      // Read through a folder's key: the reader may do nothing but read.
      const writable = isCurrent && !viaFolder && !isFrozen(data, Date.now());
      const vSnap = await ref.collection("versions").doc(versionId).get();
      if (!vSnap.exists) throw new Error(`no version "${versionId}"`);
      const v = vSnap.data() || {};
      const format = v.format === "markdown" ? "markdown" : "html";
      // A Markdown document's source is already what an agent should read, and so is a design
      // system's DESIGN.md: read as a page, its Markdown collapsed into one paragraph (§25).
      const as = format === "html" && asked !== "source" && !isDesignVersion(v) ? "markdown" : "source";

      const sourceRel =
        typeof v.sourceEntry === "string" ? v.sourceEntry : String(v.entry ?? "index.html");
      if (!safeRelPath(sourceRel)) throw new Error("invalid source path");
      const storagePrefix = versionStorageIdentity(id, versionId, v);
      const sourceKey = versionObjectKey(id, versionId, v, sourceRel);
      const bucket = admin.storage().bucket(bucketName());
      // The document's instructions for agents come before anything else it says (§26).
      const instructions = offset === 0 && path !== AGENTS_FILE ? await readInstructions(id, versionId, v, bucket) : null;
      const agents = instructions
        ? { agents: { path: instructions.path, version: instructions.version, rule: AGENTS_RULE, instructions: instructions.text, ...(instructions.truncated ? { truncated: true } : {}) } }
        : {};
      const fileKey = path ? versionObjectKey(id, versionId, v, path) : null;
      if (path && !fileKey) throw new Error(`version "${versionId}" has no file at ${path}`);
      const extension = path ? (path.split(".").pop() ?? "").toLowerCase() : "";
      if (path && !TEXT_EXTENSIONS.has(extension)) {
        const listed = isStoredLayout(v) ? storedFiles(id, v).find((f) => f.rel === path) : undefined;
        const meta = {
          id: id,
          ...agents,
          ...withReaderAddress({}, { id, data }, args.version === undefined ? undefined : versionId, str(args, "k") || undefined),
          version: versionId,
          path,
          binary: true,
          ...(listed ? { size: listed.size, sha256: listed.sha256 } : {}),
        };
        // A picture comes back as one too, so an agent can look at a reference
        // or a sample it was given (ADR 0058); anything else is named by its size.
        const mb = `${AGENT_PICTURE_BYTES / 1024 / 1024} MB`;
        if (!PICTURE_EXTENSIONS.has(extension)) {
          return { ...meta, note: "Only a PNG, JPEG, GIF or WebP comes back as an image. From a shell, bikeshed get with --file and --out saves any file." };
        }
        const tooLarge = { ...meta, note: `Larger than ${mb}, so not shown as an image. From a shell, bikeshed get with --file and --out saves it.` };
        if ((listed?.size ?? 0) > AGENT_PICTURE_BYTES) return tooLarge;
        let bytes: Buffer;
        try {
          [bytes] = await bucket.file(fileKey as string).download();
        } catch {
          throw new Error(`could not read ${path} of version "${versionId}"`);
        }
        if (bytes.length > AGENT_PICTURE_BYTES) return { ...tooLarge, size: bytes.length };
        const mimeType = pictureType(bytes);
        if (!mimeType) return { ...meta, size: bytes.length, note: `${path} is not a PNG, JPEG, GIF or WebP by its bytes, whatever its name says, so it is not shown as an image.` };
        return withContent({ ...meta, size: bytes.length, image: mimeType }, [{ type: "image", data: bytes.toString("base64"), mimeType }]);
      }
      const loadSource = async () => {
        try {
          if (path) {
            const [bytes] = await bucket.file(fileKey as string).download();
            return bytes.toString("utf8");
          }
          if (!sourceKey) throw new Error("not listed");
          const [bytes] = await bucket.file(sourceKey).download();
          return bytes.toString("utf8");
        } catch {
          throw new Error(`could not read source for version "${versionId}"`);
        }
      };

      // The version's own addresses carry the key only when a key is what
      // opened the document: a member's reading must not hand one out.
      const keyed = basis === "link" || basis === "folder-link" ? str(args, "k") || null : null;
      let body: string;
      let original: Record<string, unknown> | null = null;
      if (path) {
        body = await loadSource();
      } else if (as === "markdown") {
        const origin = publicOrigin();
        const place = { origin, docId: id, versionId, entry: sourceRel, k: keyed };
        // Made once for this version's bytes and kept, so a later page is a
        // read and a slice, not the whole page converted again (ADR 0033).
        const reading = await storedReading({ store: bucket, place, version: v, storagePrefix, source: loadSource });
        const files = Array.isArray(v.files) ? v.files.length : 1;
        const url = contentAddress(place, sourceRel);
        body = composeReading(
          readingPreamble({
            title: String(data.title ?? id),
            document: readerAddress(origin, recordAddress({ id, data }), args.version === undefined ? null : versionId, keyed),
            version: versionId,
            original: url,
            leftOut: reading.leftOut,
            warnings: reading.warnings,
          }),
          reading,
        );
        original = {
          as: "source",
          url,
          files,
          ...(files > 1
            ? { download: `${origin}/download/${id}/${versionId}${keyed ? `?k=${encodeURIComponent(keyed)}` : ""}` }
            : {}),
        };
      } else {
        body = await loadSource();
      }
      const total = body.length;
      if (offset > 0 && offset >= total) {
        throw new Error(`offset ${offset} is past the end: this ${as === "markdown" ? "reading" : "source"} is ${total} characters`);
      }
      const end = pageEnd(body, offset);
      const truncated = end < total;

      // A walk through the pages is one read, not one per page.
      if (offset === 0) await recordApiRead(ctx, ref, versionId);
      const folderId = typeof data.folderId === "string" ? data.folderId : null;
      const paths = await filedIn(ctx.db, ctx.caller, [folderId]);
      const alsoIn = await listedIn(ctx.db, ctx.caller, Array.isArray(data.placedIn) ? data.placedIn : []);
      // Only inside a synced tree: nothing, and no read, for any other document (SPEC §27, O4).
      const synced = await documentGithub(ctx, data);

      return {
        id: id,
        // Its rules first, for the reason the address and `truncated` come early:
        // an agent reads this in key order, and must not reach the content first.
        ...agents,
        // The address, ahead of the source for the same reason `truncated` is.
        ...withReaderAddress({}, { id, data }, args.version === undefined ? undefined : versionId, str(args, "k") || undefined),
        title: data.title,
        version: versionId,
        currentVersion: data.currentVersion,
        isCurrent,
        format: v.format ?? "html",
        sourceFile: sourceRel,
        visibility: visibilityOf(data),
        expiresAt: expiryMs(data),
        canComment: writable,
        canEdit: writable && canEdit(data, ctx.caller, proof),
        canSuggest: writable && canSuggest(data, ctx.caller, proof),
        ...(viaFolder ? { viaFolder: true } : {}),
        forked: data.forked === true,
        filedIn: (folderId && paths.get(folderId)) || null,
        ...(alsoIn.length > 0 ? { alsoIn } : {}),
        ...synced,
        // Where get_changes starts, for watching a document you did not
        // publish. Saved as "last" only if this credential has none for it.
        // Not for a folder's reader: get_changes reads threads, which are not theirs.
        cursor: viaFolder ? null : await startingCursor(ctx, ref, "ifNone"),
        // Ahead of the content, not after it: an agent reads this result as
        // JSON text in key order, and a flag after 200,000 characters of
        // content is a flag it may never reach.
        as,
        ...(original ? { original } : {}),
        ...(offset === 0 && !path ? ownFiles(kindOf(data), id, v) : {}),
        truncated,
        total,
        ...(truncated ? { nextOffset: end } : {}),
        ...(path ? { path } : {}),
        // A reading and a source never share a key, so neither can be
        // mistaken for the other on the way back to update_document.
        [path ? "file" : as === "markdown" ? "markdown" : "source"]: body.slice(offset, end),
      };
    },
  },

  {
    name: "publish_document",
    description:
      "Create a new document from content you supply. Markdown is rendered server-side; HTML is stored as authored. " +
      FILES_CONVENTION_SHORT + " " +
      PORTABLE_CONVENTION_SHORT + " " +
      ASSETS_CONVENTION_SHORT + " " +
      SLIDES_CONVENTION_SHORT + " " +
      AGENTS_RULE_CREATE + " " +
      "Tell your person the `url`, where it is filed and who can read it there (`filedIn`, `access`); its `cursor` is where get_changes starts. " +
      "Filed in a folder synced with GitHub it goes to that repository too: `access.github` says so, and names the repository when you can read the folder that syncs. " +
      WATCH_CONVENTION_SHORT,
    inputSchema: {
      type: "object",
      required: ["title"],
      properties: {
        title: { type: "string" },
        content: {
          type: "string",
          description: "The document source: the page. Required, except with `template`, where leaving it out makes a copy for your person to fill in.",
        },
        template: {
          type: "string",
          description:
            "A template's id, from list_templates, to make this document from. Ask your person what it needs, and never invent a figure, name or quote. With `content`: a document whose first version is the template's files " +
            "with your page in place of its own (write the page as the template's AGENTS.md says). Without: a copy only your person can open, to fill in " +
            "and publish; their first publish is its version 1. Either way it starts with the template's instructions for documents made from it, " +
            "and wears the design the rules choose.",
        },
        kind: {
          type: "string",
          enum: ["template"],
          description:
            "template: publish this as a template, into the Templates space (a folder of templates, or its root). It may load nothing from another site. " +
            "Give it an AGENTS.md in two parts, each between its tags on lines of their own: <making-a-document> (what to ask, what never to invent, " +
            "the shape to keep; it stays with the template) and <working-on-the-document> (the lean AGENTS.md every document made from it starts with). " +
            "Without them it is still made, and the result's `warnings` say what is missing. Every file but its page, AGENTS.md, METHOD.md and _design/ is copied into each document made from it. " +
            PLACEHOLDER_CONVENTION_SHORT,
        },
        format: {
          type: "string",
          enum: ["markdown", "html", "design"],
          description:
            "Default markdown. design: content is a DESIGN.md with tokens in its front matter, and `files` may add VOICE.md, AGENTS.md, effects.css, specimen.json, " +
            "fonts/ with fonts/fonts.css, logo/, the graphics effects.css names, and any other file, which is kept and reaches no document. " +
            "Bikeshed compiles it and writes its page; the result's `checks` are what its checks found, to fix and publish again.",
        },
        files: FILES_SCHEMA,
        uploads: UPLOADS_SCHEMA,
        folder: {
          type: "string",
          description: "Destination folder id. Filing shares it with the folder's people, so ask first unless your person named the folder. Omitted, it goes to your root, where only you can read it.",
        },
        note: { type: "string", description: "One line on what this version is, shown in its history. Optional, up to 200 characters." },
        design: {
          type: "string",
          description:
            "A design system's id to dress the document in, or \"none\". Omitted, it takes its folder's design, else its template's, " +
            "and the result's `design` says which and why. A Markdown page always can; an HTML page only when it links _design/design.css.",
        },
        id: {
          type: "string",
          description:
            "The id to publish at, and so its first address, the part after /d/: pass a specific one, starting with the date for a time-bound document, " +
            "because ids are one namespace for the whole deployment and never change. Omitted, it comes from the title. " +
            "If it is taken, a random suffix is added and `idTaken` says so: use the docId this returns.",
        },
      },
    },
    async run(ctx, args) {
      const title = str(args, "title");
      const content = String(args.content ?? "");
      const wantedId = str(args, "id");
      if (!title) throw new Error("title is required");
      if (wantedId && !isValidDocId(wantedId)) throw new Error(BAD_DOC_ID);
      if (args.template !== undefined) {
        if (args.kind !== undefined || args.format === "design") throw new Error("a document made from a template is a document: leave kind and format out");
        if (args.uploads !== undefined && !(Array.isArray(args.uploads) && args.uploads.length === 0)) {
          throw new Error("a document made from a template takes no uploads in the same call: make it first, then open_uploads with its id and name them in update_document");
        }
        const note = versionNote(args.note);
        if (typeof note === "object") throw new Error(note.error);
        // The template decides where its page is, so no path is held back here; useTemplate keeps a sent page out.
        const tplFiles = decodeAgentFiles(args.files, { entry: "", format: "html", sourceEntry: "" });
        if ("error" in tplFiles) throw new Error(tplFiles.error);
        const made = await useTemplate({
          db: ctx.db,
          caller: ctx.caller,
          actor: ctx.actor,
          template: args.template,
          ...(args.content === undefined ? {} : { content }),
          files: tplFiles.files,
          title,
          folderId: args.folder,
          design: designChoice(args.design),
          ...(note ? { note } : {}),
          ...(wantedId ? { docId: wantedId } : {}),
        });
        if ("status" in made) throw new Error(made.error);
        return withReaderAddress({ ...made, ...(await whereAndWho(ctx, made.docId)) }, bornRecord(made.docId));
      }
      if (!content.trim()) throw new Error("content is empty");
      const format = args.format === "html" ? "html" : args.format === "design" ? "design" : "markdown";
      const filename = format === "html" ? "index.html" : format === "design" ? "DESIGN.md" : "index.md";
      const note = versionNote(args.note);
      if (typeof note === "object") throw new Error(note.error);

      const page = extractBundle(Buffer.from(content, "utf8"), filename, MAX_BUNDLE_BYTES);
      if ("error" in page) throw new Error(page.error);
      // The page and the files beside it make the bundle (SPEC §19).
      const slots: PageSlots = format === "design" ? { entry: "index.html", format: "html", sourceEntry: "DESIGN.md" } : { entry: "index.html", format, ...(format === "markdown" ? { sourceEntry: "index.md" } : {}) };
      const sent = decodeAgentFiles(args.files, slots);
      if ("error" in sent) throw new Error(sent.error);
      const extracted = { ...page, files: [...page.files, ...sent.files] };
      if (extracted.files.reduce((n, f) => n + f.data.length, 0) > MAX_BUNDLE_BYTES) throw new Error(`the page and its files come to more than ${MAX_BUNDLE_BYTES / 1024 / 1024} MB; publish a folder with bikeshed publish instead`);

      const compiled = await compileUpload(extracted, title, { asDesign: format === "design" });
      if ("error" in compiled) throw new Error(compiled.error);
      const asTemplate = args.kind === "template";
      if (args.kind !== undefined && !asTemplate) throw new Error('kind is "template", or left out');
      if (asTemplate && compiled.design) throw new Error("a design system is not a template: leave kind out");
      if (asTemplate) {
        const loads = templateRefusal(compiled.files, externalFetches);
        if (loads) throw new Error(loads);
      }
      // Compiled first: what it turned out to be decides which space's folders may hold it (§26).
      const target = await resolveFolderTarget(ctx.db, args.folder, ctx.caller, compiled.design ? "design" : asTemplate ? "template" : "document");
      if (!target.ok) throw new Error(target.error);
      // Provenance is the actor's, from the credential, not anything the
      // caller sent (SPEC §17).
      // Which design it wears: the one asked for, else its folder's (§25).
      const dressed = await designForNew(ctx.db, ctx.caller, compiled, { chosen: designChoice(args.design), folderId: target.id, title });
      if ("status" in dressed) throw new Error(dressed.error);
      // A template whose AGENTS.md lacks its tagged parts is made, and told (§26).
      const warnings = asTemplate ? templateAgentsWarnings(compiled.files, { kind: "template", agentsTagged: true }) : [];
      // Read last, because each is read whole to hash it.
      const uploads = await namedUploads(ctx, null, args.uploads, extracted.files);
      const published = await publishNewDocument({
        db: ctx.db,
        actor: ctx.actor,
        ownerEmail: ctx.caller.emailLower,
        ownerUid: ctx.caller.uid,
        compiled: dressed.compiled,
        copies: dressed.copies,
        binding: dressed.binding,
        ...uploads.staged,
        ...(asTemplate ? { kind: "template" as const } : {}),
        title,
        folderId: target.id,
        parentMembership: target.membership,
        parentMarker: target.marker,
        ...(wantedId ? { docId: wantedId } : {}),
        ...(note ? { note } : {}),
      });
      const requestedId = wantedId || slugify(title);
      return withReaderAddress(
        {
          ...published,
          ...uploads.uploaded,
          ...(dressed.binding ? { design: dressed.binding } : {}),
          ...(dressed.passedOver ? { designPassedOver: dressed.passedOver } : {}),
          ...(dressed.missing ? { designMissing: dressed.missing } : {}),
          ...designResult(compiled),
          ...(warnings.length ? { warnings } : {}),
          requestedId,
          idTaken: published.docId !== requestedId,
          ...(await whereAndWho(ctx, published.docId)),
          // Where get_changes starts: nothing that happens from now on is missed.
          cursor: await startingCursor(ctx, docRef(ctx.db, published.docId), "always"),
        },
        bornRecord(published.docId),
      );
    },
  },

  {
    name: "fork_document",
    description:
      "Copy a document you can read into a new one you own, at your root unless `folder`, which shares it with that folder's people (`access` says who), and record which document it came from. " +
      "Its author sees that it was forked, not by whom. Comments, highlights and older versions are not copied.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document to fork." },
        version: { type: "string", description: "A specific version, e.g. v3. Defaults to current." },
        folder: {
          type: "string",
          description: "Destination folder id, from list_folders. Optional; default is the workspace root.",
        },
        title: { type: "string", description: "Optional; default is the original's title." },
        k: {
          type: "string",
          description: READ_KEY_DESCRIPTION,
        },
      },
    },
    async run(ctx, args) {
      const id = str(args, "id");
      const out = await forkDocument({
        db: ctx.db,
        bucket: admin.storage().bucket(bucketName()),
        caller: ctx.caller,
        actor: ctx.actor,
        sourceId: id,
        k: str(args, "k") || null,
        versionId: str(args, "version") || null,
        folderId: args.folder,
        title: str(args, "title") || undefined,
      });
      if (!out.ok) {
        // A refused read answers exactly as an id that does not exist (SPEC §17).
        throw new Error(out.unreadable ? `no document with id "${id}"` : out.error);
      }
      return withReaderAddress(
        {
          docId: out.docId,
          versionId: out.versionId,
          title: out.title,
          ...(await whereAndWho(ctx, out.docId)),
          cursor: await startingCursor(ctx, docRef(ctx.db, out.docId), "always"),
        },
        bornRecord(out.docId),
      );
    },
  },

  {
    name: "get_lineage",
    description:
      "Where a document came from and, for its owner, its forks. Each original you can open is listed nearest first, " +
      "with `changedSince` on the nearest: whether it has changed since the fork was made. The list stops at the first " +
      "document you cannot open. Forks you cannot open are counted, never named.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document id." },
        k: {
          type: "string",
          description: READ_KEY_DESCRIPTION,
        },
      },
    },
    async run(ctx, args) {
      const asked = str(args, "id");
      const out = await lineageFor({ db: ctx.db, caller: ctx.caller, docId: asked, k: str(args, "k") || null });
      if (!out.ok) throw new Error(`no document with id "${asked}"`);
      const id = out.id;
      // What it was made from, said as the browser's Details says it (§25, §26): the design it
      // wears to its editors, the template it came from and a template's uses to its owner alone.
      const data = ((await docRef(ctx.db, id).get()).data() ?? {}) as DocAclData & { stats?: { uses?: unknown } };
      const editor = isDocEditor(data, ctx.caller.uid, ctx.caller.emailLower);
      const owner = canManageSharing(data, ctx.caller.emailLower);
      const binding = editor ? await readBinding(ctx.db, id) : null;
      const uses = owner && kindOf(data) === "template" && typeof data.stats?.uses === "number" ? data.stats.uses : undefined;
      return {
        ...lineageForAgent(id, out.lineage),
        ...(binding?.design ? { design: binding.design } : {}),
        ...(owner && binding?.template ? { madeFrom: binding.template } : {}),
        ...(uses !== undefined ? { uses } : {}),
      };
    },
  },

  {
    name: "update_document",
    description:
      "Publish a new version of an existing document. Identical content is a no-op, so this is safe to retry. " +
      "Send `content` to replace the page, `files` or `uploads` to replace or add files beside it at their paths, or any of them together. " +
      UPDATE_CONVENTION_SHORT + " " +
      FILES_CONVENTION_SHORT + " " +
      PORTABLE_CONVENTION_SHORT + " " +
      SLIDES_CONVENTION_SHORT + " " +
      AGENTS_RULE_FOLLOW + " " +
      "Pass the `baseVersion` you read and revised: if somebody has published since, the update is refused and names the current version, " +
      "instead of replacing their work. Refused too while a suggestion is undecided. " +
      "Reply in and resolve the threads you dealt with first: once the new version is current they can no longer be answered (`threadsLeftBehind` counts those left open). " +
      WATCH_CONVENTION_SHORT,
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string" },
        content: {
          type: "string",
          description: 'The page\'s new source, revised from what get_document returns with as: "source", never its Markdown reading; for a design system, its DESIGN.md. Optional when files or uploads are sent.',
        },
        files: FILES_SCHEMA,
        uploads: UPLOADS_SCHEMA,
        name: {
          type: "string",
          description:
            "With content alone: the name of the file it came from, e.g. policies.html. When the version holds a file of that name beside its page, " +
            "the content replaces that file instead of the page, as a file laid over by its name does; any other name leaves the content the page.",
        },
        baseVersion: {
          type: "string",
          description: "The version your content was revised from, e.g. v3, as get_document reported it.",
        },
        note: { type: "string", description: "One line on what changed, shown in the version history. Optional, up to 200 characters." },
        design: {
          type: "string",
          description:
            "Restyle instead: a design system's id to put this document in, or \"none\" to take a Markdown document's design off. " +
            "Sent alone, without content, files or uploads: a new version with only its design changed. It waits for the review: refused while any thread is open or suggestion undecided.",
        },
        k: {
          type: "string",
          description: LINK_KEY_DESCRIPTION,
        },
      },
    },
    async run(ctx, args) {
      const { id, ref, data, proof } = await loadDoc(ctx, str(args, "id"), str(args, "k"));
      if (!canEdit(data, ctx.caller, proof)) {
        throw new Error(
          canSuggest(data, ctx.caller, proof)
            ? "you cannot edit that document, but you can suggest an edit to it with suggest_edit; its owner or an approver accepts or rejects it"
            : "you cannot edit that document",
        );
      }
      refuseIfFrozen(data);
      if (isUnpublished(data)) throw new Error(UNPUBLISHED_WRITE);
      const content = args.content === undefined ? null : String(args.content);
      const sendsUploads = args.uploads !== undefined && !(Array.isArray(args.uploads) && args.uploads.length === 0);
      const sendsFiles = sendsUploads || (Array.isArray(args.files) && args.files.length > 0);
      if (args.design !== undefined) {
        if (content !== null || sendsFiles) throw new Error("a restyle changes only the design: send design alone, and content, files or uploads in an update of their own");
        const current = String(data.currentVersion ?? "");
        const from = args.baseVersion === undefined ? current : selectedVersion(args.baseVersion, data.currentVersion);
        if (from !== current) throw new Error(`the document is at ${current} now, not ${from}: read it again, then restyle`);
        const restyleNote = versionNote(args.note);
        if (typeof restyleNote === "object") throw new Error(restyleNote.error);
        const restyled = await restyleDocument({
          db: ctx.db,
          docRef: ref,
          caller: ctx.caller,
          actor: ctx.actor,
          authorEmail: ctx.caller.emailLower,
          baseVersion: current,
          design: designChoice(args.design) ?? null,
          ...(restyleNote ? { note: restyleNote } : {}),
          k: str(args, "k") || null,
        });
        if ("error" in restyled) throw new Error(restyled.error);
        return withReaderAddress(restyled, { id, data });
      }
      if (content === null && !sendsFiles) throw new Error("send content, files, uploads, or any of them together");
      if (content !== null && !content.trim()) throw new Error("content is empty");
      // A picture, a film or a font read as text has NUL bytes, and no page
      // does. Up to 0.23.0, bikeshed sent any file but a .zip here as the
      // page, so `bikeshed update <id> chart.png` replaced the page with the
      // picture: a screenshot often holds a tag's worth of bytes somewhere,
      // which is all the HTML check below asks for.
      if (content !== null && content.includes("\u0000")) {
        throw new Error(
          "that content has a NUL byte in it, which no page has, so it looks like a picture or another binary file read as text. " +
            "To replace or add a file beside the page, send it in files. " +
            "From a shell, bikeshed update <id> <file> does that with bikeshed-now 0.24.0 or later; an older one sends every file but a .zip as the page",
        );
      }
      // Changing what a document is made of is its editors' own (SPEC §19), as
      // a bundle upload is: open editing exists for correcting text in place.
      if (sendsFiles && !isDocEditor(data, ctx.caller.uid, ctx.caller.emailLower)) {
        throw new Error("only the document's editors can change its files; you can change its text by sending content alone");
      }

      const baseVersion = String(data.currentVersion ?? "");
      // Optional, so an older client keeps working; absent, the update replaces
      // whatever is current, as it always has.
      const revisedFrom = args.baseVersion === undefined ? null : selectedVersion(args.baseVersion, data.currentVersion);
      if (revisedFrom && revisedFrom !== baseVersion) {
        throw new Error(
          `the document is at ${baseVersion} now, not ${revisedFrom}: somebody published since you read it. ` +
            "Read it again with get_document, then update that",
        );
      }
      const vSnap = await ref.collection("versions").doc(baseVersion).get();
      const format = vSnap.data()?.format === "markdown" ? "markdown" : "html";
      // A design system's page is written from its DESIGN.md, so content sent to one is its DESIGN.md (§25).
      const design = isDesignVersion(vSnap.data());
      const filename = design ? "DESIGN.md" : format === "html" ? "index.html" : "index.md";
      const note = versionNote(args.note);
      if (typeof note === "object") throw new Error(note.error);
      const v = vSnap.data() ?? {};
      const slots = {
        entry: String(v.entry ?? "index.html"),
        format,
        ...(typeof v.sourceEntry === "string" ? { sourceEntry: v.sourceEntry } : format === "markdown" ? { sourceEntry: "index.md" } : {}),
      } as const;
      // Content named after a file the version holds beside its page is that file, as a loose file is laid over by its name
      // (SPEC §19): bikeshed update <id> policies.html once replaced the page with the policies.
      const beside = content !== null && !sendsFiles ? await fileBesidePage(id, baseVersion, v, slots, args.name) : null;
      if (beside && !isDocEditor(data, ctx.caller.uid, ctx.caller.emailLower)) {
        throw new Error(`only the document's editors can change its files, and ${beside} is one beside its page; you can change its text by sending content alone, without name`);
      }
      // The reading get_document hands out by default is Markdown. Sent back
      // here it would be published AS index.html, the document's whole page
      // replaced by its own summary, so text without a tag is refused.
      if (content !== null && !beside && format === "html" && !design && !LOOKS_LIKE_HTML.test(content)) {
        throw new Error(
          "this is an HTML document and that content has no HTML in it, so it looks like the Markdown reading get_document returns, which is not the source. " +
            'Read the source with get_document and as: "source" (or bikeshed get --source), revise that, and send it back',
        );
      }
      // A Markdown document's `.md` address answers its Markdown under front
      // matter that is not part of it, and a reading opens with front matter
      // too. Sent back whole, either would become the document's first lines
      // (ADR 0042). An author's own front matter is not ours and passes.
      if (content !== null && !beside && (format === "markdown" || design) && opensWithOwnFrontMatter(content)) {
        throw new Error(
          "that content opens with the front matter Bikeshed puts on a document's .md address, which is not part of the document. " +
            "Send only the Markdown that follows it, or read the source with get_document (or bikeshed get), revise that, and send it back",
        );
      }

      const sent = decodeAgentFiles(args.files, slots);
      if ("error" in sent) throw new Error(sent.error);
      const uploads = await namedUploads(ctx, id, args.uploads, sent.files);
      let input: { extracted: ExtractedBundle } | { overlay: { files: NextFile[] } };
      if (beside) {
        input = { overlay: { files: [{ rel: beside, data: Buffer.from(content ?? "", "utf8") }] } };
      } else if (sendsFiles) {
        // The page, when sent, and the files, each at its path; every other
        // file is carried as it is (SPEC §19).
        const pageFile = content === null ? [] : [{ rel: pagePath(slots), data: Buffer.from(content, "utf8") }];
        const listed = uploads.files.map((f) => ({ rel: f.rel, size: f.size, sha256: f.sha256 }));
        input = { overlay: { files: [...pageFile, ...sent.files, ...listed] } };
      } else {
        const extracted = extractBundle(Buffer.from(content ?? "", "utf8"), filename, MAX_BUNDLE_BYTES);
        if ("error" in extracted) throw new Error(extracted.error);
        // The sent file replaces the entry; the files beside it are carried
        // forward, exactly as an in-app commit does (SPEC §19).
        input = { extracted };
      }
      const committed = await reviseDocument({
        db: ctx.db,
        docRef: ref,
        baseVersion,
        title: String(data.title ?? ref.id),
        ...input,
        ...uploads.staged,
        actor: ctx.actor,
        authorEmail: ctx.caller.emailLower,
        ...(note ? { note } : {}),
        k: proof.k,
        ...(sendsFiles || beside ? { editorsOnly: true } : {}),
      });
      if ("error" in committed) throw new Error(committed.error);
      // A comment thread stays on the version it was opened on, and this path
      // does not refuse to leave one behind (only the in-app commit does, by
      // decision, SPEC §19), so the caller is told how many it left.
      const threadsLeftBehind = committed.deduped
        ? 0
        : (
            await ref.collection("versions").doc(baseVersion).collection("annotations")
              .where("resolved", "==", false).count().get()
          ).data().count;
      // The id comes from the document, not from the result: an update result is
      // about a version and does not name the document it belongs to.
      return withReaderAddress({ ...committed, ...uploads.uploaded, threadsLeftBehind, ...(beside ? { replaced: beside } : {}) }, { id, data });
    },
  },

  {
    name: "commit_draft",
    description:
      "Publish a document's draft as its new version: the changes accepted into it, and any a person made in the app. " +
      "As \"Save as new version\" in the app, every thread on the current version must be resolved and every suggestion decided first. " +
      "A template's copy is published for the first time this way, which opens it to its folder's people: tell your person who can read it (`access`). " +
      AGENTS_RULE_FOLLOW,
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        baseVersion: { type: "string", description: "The current version on which the draft is based. Refused if another version is current." },
        id: { type: "string", description: "The document id." },
        note: { type: "string", description: "One line on what this version is, shown in its history. Optional, up to 200 characters." },
      },
    },
    async run(ctx, args) {
      // Whoever may edit, as for the app's own commit, which takes no link key either.
      const { id, ref, data, proof } = await loadDoc(ctx, str(args, "id"));
      if (!canEdit(data, ctx.caller, proof)) throw new Error("you cannot publish that document's draft");
      refuseIfFrozen(data);
      const baseVersion = mutationVersion(args.baseVersion, data);
      const note = versionNote(args.note);
      if (typeof note === "object") throw new Error(note.error);
      const editors = await editorsRefusal(id, "published");
      if ("refusal" in editors) throw new Error(editors.refusal.error);
      // A template's copy: its first publish makes version 1, and opens it to its folder (§26).
      if (data.unpublished) {
        const first = await publishFirst({ db: ctx.db, docRef: ref, caller: ctx.caller, actor: ctx.actor, ...(note ? { note } : {}) });
        if (first.status !== 200) throw new Error(String(first.body.error));
        return withReaderAddress({ ...first.body, ...(await whereAndWho(ctx, id)) }, { id, data });
      }
      const outcome = await commitDraft({
        db: ctx.db,
        docRef: ref,
        baseVersion,
        draft: data.draft as { entry?: unknown; editSessions?: unknown } | undefined,
        emailLower: ctx.caller.emailLower,
        actor: ctx.actor,
        ...(note ? { note } : {}),
      });
      if (outcome.status !== 200) throw new Error(String(outcome.body.error));
      // As the app does once it has published: the log was the draft's, and
      // the next editor seeds from the new version.
      return withReaderAddress(outcome.body, { id, data });
    },
  },
];

/** A name a page could have, and so one sent as content: what else is a file sent by its own name. */
/** The most files of a design system or template `get_document` lists: more than any but the largest has. */
const LISTED_FILES = 200;

/**
 * The files a design system or template holds beside its page, so an agent
 * with no shell finds a component's stylesheet, script and pictures by path
 * rather than guessing (SPEC §19, ADR 0064). What Bikeshed writes is left out.
 */
function ownFiles(kind: string, id: DocId, v: StoredVersionFields): { files?: Array<{ path: string; size: number }>; filesTotal?: number } {
  if ((kind !== "design" && kind !== "template") || !isStoredLayout(v)) return {};
  const own = storedFiles(id, v).filter((f) => (kind === "design" ? !DESIGN_WRITTEN(f.rel) : !f.rel.startsWith("_design/")));
  return {
    files: own.slice(0, LISTED_FILES).map((f) => ({ path: f.rel, size: f.size ?? 0 })),
    ...(own.length > LISTED_FILES ? { filesTotal: own.length } : {}),
  };
}

const PAGE_NAME = /\.(html?|md|markdown)$/i;

/**
 * The one file of the version called `name` that is not its page, when content sent under that name is that file (SPEC §19), as
 * a loose file is laid over by its name: a bare name a page could have. None, the page's own name, or a name nothing has leaves
 * the content the page; a name two files share is refused, naming both, because guessing would replace the wrong one.
 */
async function fileBesidePage(docId: DocId, versionId: string, record: StoredVersionFields, slots: PageSlots, name: unknown): Promise<string | null> {
  if (typeof name !== "string") return null;
  const bare = name.trim();
  if (!bare || /[\\/]/.test(bare) || !PAGE_NAME.test(bare)) return null;
  const files = await versionFiles(docId, versionId, record, admin.storage().bucket(bucketName()));
  const found = files.map((f) => f.rel).filter((rel) => rel.slice(rel.lastIndexOf("/") + 1) === bare);
  const page = new Set([pagePath(slots), slots.entry]);
  if (found.length === 0 || found.some((rel) => page.has(rel))) return null;
  if (found.length > 1) throw new Error(`${found.length} files are called ${bare}: ${found.join(", ")}. Send it in files, at its path`);
  return found[0];
}
