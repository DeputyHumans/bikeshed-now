// SPDX-License-Identifier: Apache-2.0
// The operator's capture page: a published document's cover, made by the app's own capture (SPEC §6d).

import { THUMB_REVISION } from "../thumbs";
import { captureCover, createCapturer } from "../viewer/capture";

/*
 * Built on its own (`npm run build:capture`, into app/dist-capture/, which
 * Hosting never serves) and loaded by `scripts/capture-covers.mjs` in a
 * headless browser, on a loopback origin that proxies the deployment's
 * /content/. It makes a cover exactly as an editor's workspace does, with
 * `captureCover`, and hands the JPEG back; the script uploads it through
 * POST /thumb like any editor's browser, so the server stays the only writer.
 */

export interface CoverResult {
  /** The JPEG, base64, or null when nothing was drawn or the document is not captured (`captureCover`). */
  jpeg: string | null;
  bytes: number;
}

declare global {
  interface Window {
    bshdCapture: (html: string, baseHref: string, trusted: boolean) => Promise<CoverResult>;
    bshdThumbRevision: number;
  }
}

const capturer = createCapturer();

window.bshdThumbRevision = THUMB_REVISION;
window.bshdCapture = async (html, baseHref, trusted) => {
  const shot = await captureCover(capturer, html, baseHref, trusted);
  if (!shot) return { jpeg: null, bytes: 0 };
  const bytes = new Uint8Array(await shot.blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return { jpeg: btoa(binary), bytes: bytes.length };
};
