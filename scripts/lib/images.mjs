// SPDX-License-Identifier: Apache-2.0
// What a raster image in the built-in content must be: a file of the bundle, sized, without metadata, credited (SPEC §26).

/**
 * A built-in template, design, sample or guide may carry photographs and
 * screenshots as files of its bundle, referenced by a relative path, never
 * fetched from another site and never inlined as `data:`, because a picture
 * is a file stored once, not text repeated in every version. Each image:
 *
 *   - is PNG, JPEG or WebP, its pixels read from its own header;
 *   - is at most IMAGE_MAX_SIDE on its longest side;
 *   - carries no camera metadata (EXIF, which can hold a place and a time);
 *   - is credited by file name in the bundle's CREDITS.md, with its source
 *     and licence, own renders included;
 *   - is held to its item's share of the budget.
 *
 * Every `<img>` in an HTML page has `alt` (empty for decoration). The bytes
 * of a new image also have to be added to scripts/check-secrets.sh's
 * EXPECTED_BINARIES, where somebody looks at them.
 */

export const IMAGE_FILE = /\.(?:png|jpe?g|webp)$/i;
export const IMAGE_MAX_SIDE = 2400;
export const IMAGE_BUDGET = Object.freeze({ template: 1.5 * 1024 * 1024, design: 1024 * 1024, sample: 1.5 * 1024 * 1024, total: 40 * 1024 * 1024 });

/** {format, width, height, metadata} from an image's own bytes, or null when they are not a PNG, JPEG or WebP. */
export function imageInfo(buf) {
  const b = Buffer.from(buf);
  // PNG: the signature, then IHDR's width and height; an eXIf chunk is metadata.
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47 && b.readUInt32BE(4) === 0x0d0a1a0a) {
    let metadata = false;
    for (let at = 8; at + 8 <= b.length; ) {
      const len = b.readUInt32BE(at);
      const type = b.toString("latin1", at + 4, at + 8);
      if (type === "eXIf") metadata = true;
      if (type === "IEND") break;
      at += 12 + len;
    }
    return { format: "png", width: b.readUInt32BE(16), height: b.readUInt32BE(20), metadata };
  }
  // JPEG: walk the markers to the frame header; an APP1 Exif segment is metadata.
  if (b.length > 4 && b[0] === 0xff && b[1] === 0xd8) {
    let metadata = false;
    let at = 2;
    while (at + 4 <= b.length && b[at] === 0xff) {
      const marker = b[at + 1];
      const len = b.readUInt16BE(at + 2);
      if (marker === 0xe1 && b.toString("latin1", at + 4, at + 8) === "Exif") metadata = true;
      if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
        return { format: "jpeg", width: b.readUInt16BE(at + 7), height: b.readUInt16BE(at + 5), metadata };
      }
      if (marker === 0xda) break;
      at += 2 + len;
    }
    return null;
  }
  // WebP: RIFF, then VP8, VP8L or VP8X; an EXIF chunk is metadata.
  if (b.length > 30 && b.toString("latin1", 0, 4) === "RIFF" && b.toString("latin1", 8, 12) === "WEBP") {
    const metadata = b.includes(Buffer.from("EXIF", "latin1"));
    const chunk = b.toString("latin1", 12, 16);
    if (chunk === "VP8X") return { format: "webp", width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3), metadata };
    if (chunk === "VP8L") {
      const bits = b.readUInt32LE(21);
      return { format: "webp", width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff), metadata };
    }
    if (chunk === "VP8 ") return { format: "webp", width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, metadata };
  }
  return null;
}

/** The file names CREDITS.md credits: each a line or list item that names the file, followed by its source. */
export function creditedFiles(text) {
  const out = new Set();
  for (const m of String(text ?? "").matchAll(/[\w./-]+\.(?:png|jpe?g|webp)\b/gi)) out.add(m[0].replace(/^\.\//, ""));
  return out;
}

/**
 * Problems with the images of one bundle: `files` is [{rel, data}] for its
 * images, `credits` its CREDITS.md text or null, `pages` its HTML pages'
 * text, `budget` its kind's share. Each problem is one plain sentence.
 */
export function imageProblems({ item, files, credits, pages = [], budget }) {
  const problems = [];
  let total = 0;
  const credited = creditedFiles(credits);
  for (const f of files) {
    total += f.data.length;
    const info = imageInfo(f.data);
    if (!info) {
      problems.push(`${item}/${f.rel}: not a PNG, JPEG or WebP its bytes can show`);
      continue;
    }
    if (Math.max(info.width, info.height) > IMAGE_MAX_SIDE) problems.push(`${item}/${f.rel}: ${info.width} × ${info.height}, over ${IMAGE_MAX_SIDE} pixels on its longest side`);
    if (info.metadata) problems.push(`${item}/${f.rel}: carries camera metadata (EXIF); strip it`);
    if (![...credited].some((c) => c === f.rel || c.endsWith(`/${f.rel}`) || f.rel.endsWith(`/${c}`) || c === f.rel.split("/").pop())) {
      problems.push(`${item}/${f.rel}: not credited in CREDITS.md with its source and licence`);
    }
  }
  if (total > budget) problems.push(`${item}: ${(total / 1048576).toFixed(2)} MB of images, over ${(budget / 1048576).toFixed(2)} MB`);
  for (const page of pages) {
    for (const m of page.text.matchAll(/<img\b[^>]*>/gi)) {
      if (!/\salt\s*=/.test(m[0])) problems.push(`${item}/${page.rel}: an <img> with no alt (${m[0].slice(0, 60)})`);
    }
  }
  return { problems, bytes: total };
}
