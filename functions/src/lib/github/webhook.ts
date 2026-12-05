// SPDX-License-Identifier: Apache-2.0
// Verifying that a webhook delivery was signed by GitHub with the App's secret (SPEC §27).

import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Is `header` (`X-Hub-Signature-256`, `sha256=<hex>`) the HMAC-SHA256 of
 * exactly these bytes under `secret`? The bytes must be the ones that arrived:
 * re-serialising a parsed body changes whitespace and key order, and a
 * signature over something else proves nothing about what was received. The
 * comparison is constant time, after a length check, because `timingSafeEqual`
 * throws on unequal lengths.
 */
export function verifySignature(rawBody: Buffer, header: string | undefined, secret: string): boolean {
  if (typeof header !== "string" || secret === "" || !header.startsWith("sha256=")) return false;
  const given = Buffer.from(header.slice(7), "utf8");
  const expected = Buffer.from(createHmac("sha256", secret).update(rawBody).digest("hex"), "utf8");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
