// SPDX-License-Identifier: Apache-2.0
// Every guide section the app links to exists in the guide itself, so a window never sends anybody to a section that is gone (SPEC §2).

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GUIDES } from "./guides";

const CONTENT = join(__dirname, "..", "..", "content");

describe("the guides the app links to", () => {
  it.each(Object.entries(GUIDES))("%s lands on a section its guide has", (_name, { to }) => {
    const [, id, section] = /^\/d\/([a-z-]+)(?:#([a-z-]+))?$/.exec(to) ?? [];
    const file = join(CONTENT, String(id), "bundle", "index.html");
    expect(existsSync(file), `${to}: no such guide in content/`).toBe(true);
    if (!section) return;
    const page = readFileSync(file, "utf8");
    // A chapter, with a heading to land on: an empty anchor kept for an old link is not where a window should send somebody.
    expect(page, `${to}: no such section`).toMatch(new RegExp(`<div class="chapter" id="${section}">\\s*<h2>`));
  });
});
