// SPDX-License-Identifier: Apache-2.0
// The name git gives a file's bytes, and whether those bytes are text GitHub can be sent inline (SPEC §27).

import { createHash } from "node:crypto";

/**
 * How a repository names its objects: SHA-1, git's default, or SHA-256, which
 * GitHub offers when a repository is made. A name's length says which: 40 hex
 * characters or 64.
 */
export type GitFormat = "sha1" | "sha256";

/**
 * The SHA git gives a blob: the format's hash over `blob <byte length>\0` and
 * the bytes, as lower-case hex. It is upstream git's behaviour, which GitHub
 * does not document; a test pins each format to what `git hash-object` prints.
 * The length is of bytes, never characters.
 */
export function gitBlobSha(bytes: Uint8Array, format: GitFormat): string {
  return createHash(format === "sha256" ? "sha256" : "sha1").update(`blob ${bytes.byteLength}\0`).update(bytes).digest("hex");
}

/** The format a full object name is in, by its length, or null for anything that isn't one. */
export function formatOf(sha: unknown): GitFormat | null {
  if (typeof sha !== "string") return null;
  if (/^[0-9a-f]{40}$/.test(sha)) return "sha1";
  if (/^[0-9a-f]{64}$/.test(sha)) return "sha256";
  return null;
}

/** A full object name, in either format. */
export const isGitSha = (sha: unknown): sha is string => formatOf(sha) !== null;

/** Whether `bytes` are the blob GitHub named `sha`, hashed in the format the name itself is in. */
export const isBlob = (bytes: Uint8Array, sha: string): boolean => {
  const format = formatOf(sha);
  return format !== null && gitBlobSha(bytes, format) === sha;
};

/** A connection's format as its record keeps it: SHA-1 unless it says SHA-256 (lib/github/reconcile.ts learns it). */
export const formatOfConnection = (conn: { objectFormat?: unknown } | undefined): GitFormat => (conn?.objectFormat === "sha256" ? "sha256" : "sha1");

const strict = new TextDecoder("utf-8", { fatal: true });

/**
 * Text, as sync means it: valid UTF-8 with no NUL byte and no byte order mark.
 * A NUL is what git itself reads as binary, so a file with one goes up as a
 * blob and is never sent inline, even when it would decode. A BOM would be
 * dropped on the way through a string, so the file's SHA could never match
 * the head's and every pass would send it again; as bytes it stays exact.
 */
export function isUtf8Text(bytes: Uint8Array): boolean {
  if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return false;
  if (bytes.indexOf(0) !== -1) return false;
  try {
    strict.decode(bytes);
    return true;
  } catch {
    return false;
  }
}
