// SPDX-License-Identifier: Apache-2.0
// The GitHub cases' own helpers: a folder's menu is read once the item a case expects is there (e2e/lib/github-case.mjs).

import { test } from "node:test";
import assert from "node:assert/strict";
import { CONNECT_ITEM, folderMenu } from "../lib/github-case.mjs";

/** A page whose folder menu gains `late` only when something waits for it; with `never`, that wait runs out. */
function page({ late, never = false }) {
  const labels = ["Rename…"];
  const menu = {
    waitFor: async () => {},
    getByRole: (_role, opts) => ({
      allTextContents: async () => [...labels],
      waitFor: async () => {
        assert.equal(opts.name, late);
        if (never) throw new Error("Timeout");
        labels.push(late);
      },
    }),
  };
  return { page: { getByRole: (role) => (role === "menu" ? menu : { click: async () => {} }) } };
}

test("a menu's labels are read after the item the case expects has arrived", async () => {
  const { labels } = await folderMenu(page({ late: CONNECT_ITEM }), "Notes", CONNECT_ITEM);
  assert.deepEqual(labels, ["Rename…", CONNECT_ITEM]);
});

test("an item that never arrives leaves the labels that were offered, for the caller's check to print", async () => {
  const { labels } = await folderMenu(page({ late: CONNECT_ITEM, never: true }), "Notes", CONNECT_ITEM);
  assert.deepEqual(labels, ["Rename…"]);
});

test("with no item named, nothing is waited for", async () => {
  const { labels } = await folderMenu(page({ late: CONNECT_ITEM }), "Notes");
  assert.deepEqual(labels, ["Rename…"]);
});
