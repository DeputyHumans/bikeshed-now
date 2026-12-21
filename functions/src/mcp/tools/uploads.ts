// SPDX-License-Identifier: Apache-2.0
// An agent's pictures and media: sessions it sends the bytes through, and the uploads a publish names (SPEC §19, §24, ADR 0063).

/**
 * `files` takes a picture only as base64 the model writes itself, so an agent
 * shrank a person's photographs to fit what it could spell out and checked
 * every hash for a slip. These sessions are the ones `POST /media` opens
 * (ADR 0038): the agent's own shell sends the file, and the model writes a
 * path, a size and an id. Nothing here trusts more than `/media` does: the
 * request, the document and the upload are judged by the same functions.
 */

import * as admin from "firebase-admin";
import { bucketName, MAX_BUNDLE_FILES } from "../../config";
import { isUnpublished, UNPUBLISHED_WRITE } from "../../lib/acl";
import type { DocId } from "../../lib/address";
import { checkSessionRequest, openSession, readStaged, stagingRefusal, type StagedFile, type StagingBucket } from "../../lib/staging";
import { LINK_KEY_DESCRIPTION, loadDoc, str, type ToolContext, type ToolDefinition } from "./shared";

/** The most files one call opens uploads for: each address is long, and the model repeats it. */
export const UPLOADS_AT_ONCE = 20;

const stagingBucket = (): StagingBucket => admin.storage().bucket(bucketName()) as unknown as StagingBucket;

/** `uploads` as `publish_document` and `update_document` declare it. */
export const UPLOADS_SCHEMA = {
  type: "array",
  description:
    "Pictures, video and audio already sent through open_uploads: each one's `upload` id. Each goes at the path it was opened with. " +
    "Name them all in one call, so they make one version. The result's `uploaded` gives each one's size and sha256.",
  items: { type: "string" },
} as const;

/** What a publish does with the uploads it names. */
export interface NamedUploads {
  files: StagedFile[];
  /** For `publishNewDocument` and `reviseDocument`: nothing when no upload was named. */
  staged: { staged?: { bucket: StagingBucket; files: StagedFile[] } };
  /** For the result: what arrived, to compare with what was sent. */
  uploaded: { uploaded?: Array<{ path: string; size: number; sha256: string }> };
}

/**
 * The uploads a publish names, checked and hashed, or a refusal an agent can
 * act on. `beside` is what the same call sends in `files`: a path both hold,
 * or two uploads share, is refused, because either would silently lose one.
 */
export async function namedUploads(ctx: ToolContext, docId: DocId | null, input: unknown, beside: ReadonlyArray<{ rel: string }>): Promise<NamedUploads> {
  if (input === undefined) return { files: [], staged: {}, uploaded: {} };
  if (!Array.isArray(input) || !input.every((id): id is string => typeof id === "string" && id.length > 0)) {
    throw new Error("uploads must be a list of the `upload` ids open_uploads returned");
  }
  if (input.length === 0) return { files: [], staged: {}, uploaded: {} };
  if (input.length > MAX_BUNDLE_FILES) throw new Error(`a version holds at most ${MAX_BUNDLE_FILES} files`);
  const bucket = stagingBucket();
  const read = await readStaged({ bucket, uid: ctx.caller.uid, docId, stagingIds: [...new Set(input)] });
  if ("tooLarge" in read) throw new Error(read.error);
  if ("error" in read) throw new Error(`${read.error} (upload ${read.staging})`);
  const taken = new Set(beside.map((f) => f.rel));
  for (const f of read.files) {
    if (taken.has(f.rel)) throw new Error(`${f.rel} is sent twice: name each path once, in files or in uploads`);
    taken.add(f.rel);
  }
  return {
    files: read.files,
    staged: { staged: { bucket, files: read.files } },
    uploaded: { uploaded: read.files.map((f) => ({ path: f.rel, size: f.size, sha256: f.sha256 })) },
  };
}

export const UPLOAD_TOOLS: ToolDefinition[] = [
  {
    name: "open_uploads",
    description:
      "Send pictures, video and audio you have as files, at full size, without writing them out as base64. " +
      "Give each one's path and exact size in bytes; each comes back with an `uploadUrl` to send its bytes to from your shell, " +
      "curl --fail -T photo.jpg \"<uploadUrl>\", and an `upload` id to name in `uploads` on publish_document or update_document. " +
      "For a document that exists, give its `id` here: an upload opened for one document, or for a new one, works for no other. " +
      `Up to ${UPLOADS_AT_ONCE} files a call and 200 MB each; call again for more, then name them all in one publish. ` +
      "Nothing is published until you do, and an upload not named within a day is deleted. An uploadUrl is a secret: never show or publish it. " +
      "If your shell cannot reach that address, do not shrink the pictures to fit: the result's `ifBlocked` says what to do.",
    inputSchema: {
      type: "object",
      required: ["files"],
      properties: {
        files: {
          type: "array",
          description: "png, jpg, jpeg, gif, webp, avif, mp4, m4v, webm, mov, ogv, mp3, m4a, aac, wav, ogg, oga, opus or flac. Send an SVG, a font, a PDF or text in `files` when you publish.",
          items: {
            type: "object",
            required: ["path", "size"],
            properties: {
              path: { type: "string", description: "Where it goes beside the page, as the page references it, e.g. img/team.jpg." },
              size: { type: "integer", description: "Its size in bytes, exactly." },
            },
          },
        },
        id: { type: "string", description: "The document they are for, when it already exists. Leave out for one you are about to publish." },
        k: { type: "string", description: LINK_KEY_DESCRIPTION },
      },
    },
    async run(ctx, args) {
      if (!Array.isArray(args.files) || args.files.length === 0) throw new Error("files must be a list of {path, size}");
      if (args.files.length > UPLOADS_AT_ONCE) throw new Error(`open at most ${UPLOADS_AT_ONCE} uploads a call, then call again for the rest`);
      // Every file is checked before any session opens, so a refusal leaves nothing half begun.
      const wanted: Array<{ path: string; size: number }> = [];
      const seen = new Set<string>();
      for (const raw of args.files) {
        const f = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
        const checked = checkSessionRequest({ path: f.path, size: f.size });
        if ("error" in checked) throw new Error(typeof f.path === "string" && !checked.error.includes(f.path) ? `${f.path}: ${checked.error}` : checked.error);
        if (seen.has(checked.path)) throw new Error(`${checked.path} is in files twice`);
        seen.add(checked.path);
        wanted.push({ path: checked.path, size: checked.size });
      }

      let docId: DocId | null = null;
      if (args.id !== undefined) {
        const { id, data } = await loadDoc(ctx, str(args, "id"), str(args, "k"));
        const refused = stagingRefusal(data, ctx.caller, Date.now());
        if (refused === "not-editor") throw new Error("only the document's editors can change its files");
        if (refused) throw new Error(refused.error);
        if (isUnpublished(data)) throw new Error(UNPUBLISHED_WRITE);
        docId = id;
      }

      const bucket = stagingBucket();
      const uploads = await Promise.all(
        wanted.map(async ({ path, size }) => {
          const { stagingId, uploadUrl, expiresAt } = await openSession({ bucket, uid: ctx.caller.uid, docId, path, size, origin: null });
          return { path, upload: stagingId, uploadUrl, expiresAt: new Date(expiresAt).toISOString() };
        }),
      );
      return {
        uploads,
        next:
          "Send each file's bytes to its uploadUrl with one PUT, curl --fail -T <file> \"<uploadUrl>\", then name every `upload` in `uploads` on " +
          (docId ? "one update_document for this document." : "one publish_document."),
        ifBlocked:
          `If your shell cannot reach ${new URL(uploads[0].uploadUrl).host}, tell your person that address is blocked for you, and that whoever manages your network access may be able to allow it. ` +
          "Or publish the page with each picture referenced by its file's own name and no folder, photo.jpg, tell them which files are missing, and ask them to drop those files on the open document.",
      };
    },
  },
];
