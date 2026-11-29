// SPDX-License-Identifier: Apache-2.0
// Pictures in the built-in content, and the catalogue's folders at any depth (SPEC §26).

import { strict as assert } from "node:assert";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

import { IMAGE_MAX_SIDE, creditedFiles, imageInfo, imageProblems } from "../scripts/lib/images.mjs";
import { catalogueCategories, strays } from "../scripts/lib/catalogue-tree.mjs";

function png(width, height, { exif = false } = {}) {
  const chunk = (type, data) => {
    const b = Buffer.alloc(12 + data.length);
    b.writeUInt32BE(data.length, 0);
    b.write(type, 4, "latin1");
    data.copy(b, 8);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), ...(exif ? [chunk("eXIf", Buffer.from("MM"))] : []), chunk("IEND", Buffer.alloc(0))]);
}

function jpeg(width, height, { exif = false } = {}) {
  const app1 = Buffer.concat([Buffer.from([0xff, 0xe1, 0x00, 0x08]), Buffer.from("Exif\0\0", "latin1")]);
  const sof = Buffer.from([0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
  return Buffer.concat([Buffer.from([0xff, 0xd8]), ...(exif ? [app1] : []), sof, Buffer.from([0xff, 0xd9])]);
}

function webp(width, height) {
  const b = Buffer.alloc(30 + 4);
  b.write("RIFF", 0, "latin1");
  b.writeUInt32LE(b.length - 8, 4);
  b.write("WEBPVP8X", 8, "latin1");
  b.writeUInt32LE(10, 16);
  b.writeUIntLE(width - 1, 24, 3);
  b.writeUIntLE(height - 1, 27, 3);
  return b;
}

test("an image's size and metadata come from its own bytes", () => {
  assert.deepEqual(imageInfo(png(1080, 1350)), { format: "png", width: 1080, height: 1350, metadata: false });
  assert.equal(imageInfo(png(10, 10, { exif: true })).metadata, true);
  assert.deepEqual(imageInfo(jpeg(1200, 628)), { format: "jpeg", width: 1200, height: 628, metadata: false });
  assert.equal(imageInfo(jpeg(10, 10, { exif: true })).metadata, true);
  assert.deepEqual(imageInfo(webp(2400, 1600)), { format: "webp", width: 2400, height: 1600, metadata: false });
  assert.equal(imageInfo(Buffer.from("<svg/>")), null);
});

test("each image is sized, stripped, credited and within its share; each <img> has alt", () => {
  const files = [
    { rel: "images/hero.webp", data: webp(2400, 1600) },
    { rel: "images/too-big.png", data: png(IMAGE_MAX_SIDE + 1, 900) },
    { rel: "images/camera.jpg", data: jpeg(800, 600, { exif: true }) },
    { rel: "images/nobody.png", data: png(100, 100) },
  ];
  const credits = "# Credits\n\n- images/hero.webp: our own render, Apache-2.0\n- images/too-big.png: our own render\n- camera.jpg: public domain photograph\n";
  const pages = [{ rel: "index.html", text: '<img src="images/hero.webp" alt="A bakery counter"><img src="images/nobody.png" alt=""><img src="images/camera.jpg">' }];
  const { problems, bytes } = imageProblems({ item: "templates/market/landing", files, credits, pages, budget: 100 });
  assert.deepEqual(problems, [
    `templates/market/landing/images/too-big.png: ${IMAGE_MAX_SIDE + 1} × 900, over ${IMAGE_MAX_SIDE} pixels on its longest side`,
    "templates/market/landing/images/camera.jpg: carries camera metadata (EXIF); strip it",
    "templates/market/landing/images/nobody.png: not credited in CREDITS.md with its source and licence",
    `templates/market/landing: ${(bytes / 1048576).toFixed(2)} MB of images, over 0.00 MB`,
    'templates/market/landing/index.html: an <img> with no alt (<img src="images/camera.jpg">)',
  ]);
  assert.deepEqual([...creditedFiles(credits)], ["images/hero.webp", "images/too-big.png", "camera.jpg"]);
  assert.deepEqual(imageProblems({ item: "x", files: [{ rel: "a.png", data: png(10, 10) }], credits: "a.png: own render", budget: 10_000 }).problems, []);
});

test("categories nest at any depth, each with its own items, and anything else under a space is a stray", () => {
  const root = mkdtempSync(join(tmpdir(), "catalogue-"));
  try {
    const mk = (rel, file, body) => {
      mkdirSync(join(root, rel), { recursive: true });
      writeFileSync(join(root, rel, file), body);
    };
    mk("templates/pitch", "folder.json", '{"name":"Pitch and present"}');
    mk("templates/pitch/fundraising", "folder.json", '{"name":"Fundraising"}');
    mk("templates/pitch/fundraising/seed-deck", "manifest.json", "{}");
    mk("templates/pitch/keynote", "manifest.json", "{}");
    mk("templates/career", "folder.json", '{"name":"Career"}');
    mk("templates/career/cv", "manifest.json", "{}");
    mk("templates/loose/thing", "notes.txt", "x");
    const cats = catalogueCategories(root, "templates");
    assert.deepEqual(cats.map((c) => [c.key, c.items.map((d) => d.slice(root.length + 1))]), [
      ["Career", ["templates/career/cv"]],
      ["Pitch and present", ["templates/pitch/keynote"]],
      ["Pitch and present ▸ Fundraising", ["templates/pitch/fundraising/seed-deck"]],
    ]);
    assert.deepEqual(strays(root, "templates"), ["templates/loose"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
