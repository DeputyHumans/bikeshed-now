// SPDX-License-Identifier: Apache-2.0
// The stored zip several images download in: every reader's layout, every CRC right (SPEC §20).

import { crc32 as nodeCrc32 } from "node:zlib";
import { describe, expect, it } from "vitest";
import { crc32, storedZip } from "./zip";

/** A minimal, independent reader: the central directory's entries, and each one's local bytes. */
function read(zip: Uint8Array): { name: string; data: Uint8Array; crc: number; flags: number; method: number }[] {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.byteLength - 22;
  expect(v.getUint32(end, true)).toBe(0x06054b50);
  const count = v.getUint16(end + 10, true);
  let at = v.getUint32(end + 16, true);
  const out = [];
  for (let i = 0; i < count; i++) {
    expect(v.getUint32(at, true)).toBe(0x02014b50);
    const method = v.getUint16(at + 10, true);
    const flags = v.getUint16(at + 8, true);
    const crc = v.getUint32(at + 16, true);
    const size = v.getUint32(at + 20, true);
    const nameLen = v.getUint16(at + 28, true);
    const local = v.getUint32(at + 42, true);
    const name = new TextDecoder().decode(zip.subarray(at + 46, at + 46 + nameLen));
    expect(v.getUint32(local, true)).toBe(0x04034b50);
    const localName = v.getUint16(local + 26, true);
    const extra = v.getUint16(local + 28, true);
    const start = local + 30 + localName + extra;
    out.push({ name, data: zip.subarray(start, start + size), crc, flags, method });
    at += 46 + nameLen;
  }
  return out;
}

describe("stored zip", () => {
  it("CRC-32 is the standard one", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
    const bytes = new Uint8Array(4096).map((_, i) => (i * 31 + 7) & 0xff);
    expect(crc32(bytes)).toBe(nodeCrc32(bytes) >>> 0);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it("holds each file stored, in order, with its CRC and a UTF-8 name, and the same files make the same bytes", () => {
    const a = new Uint8Array([137, 80, 78, 71, 1, 2, 3]);
    const b = new Uint8Array(70_000).fill(9);
    const zip = storedZip([{ name: "01-Spring-sale-1080x1350.png", data: a }, { name: "02-Café-1200x628.png", data: b }]);
    const entries = read(zip);
    expect(entries.map((e) => e.name)).toEqual(["01-Spring-sale-1080x1350.png", "02-Café-1200x628.png"]);
    expect(entries.every((e) => e.method === 0 && e.flags === 0x0800)).toBe(true);
    expect([...entries[0].data]).toEqual([...a]);
    expect(entries[1].data.length).toBe(70_000);
    expect(entries.map((e) => e.crc)).toEqual([nodeCrc32(a) >>> 0, nodeCrc32(b) >>> 0]);
    expect(storedZip([{ name: "x.png", data: a }])).toEqual(storedZip([{ name: "x.png", data: a }]));
  });
});
