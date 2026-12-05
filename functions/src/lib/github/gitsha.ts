// SPDX-License-Identifier: Apache-2.0
// The name git gives a file's bytes, and whether those bytes are text GitHub can be sent inline (SPEC §27).

import { createHash } from "node:crypto";

/**
 * The SHA git gives a blob: SHA-1 over `blob <byte length>\0` and the bytes,
 * as lower-case hex. It is upstream git's behaviour, which GitHub does not
 * document; a test pins it to what `git hash-object` prints. The length is of
 * bytes, never characters.
 */
export function gitBlobSha(bytes: Uint8Array): string {
  return createHash("sha1").update(`blob ${bytes.byteLength}\0`).update(bytes).digest("hex");
}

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
