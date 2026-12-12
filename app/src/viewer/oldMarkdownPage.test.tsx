// SPDX-License-Identifier: Apache-2.0
// A Markdown page an earlier renderer drew, edited through the real shared document and editor over as many sessions as people open, saves only what was edited (SPEC §6b, §11).

import { act, renderHook, waitFor } from "@testing-library/react";
import { afterAll, afterEach, beforeAll, beforeEach, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { webcrypto } from "node:crypto";
import type { UpdateLog } from "../crdt/log";
import { captureAssetTags } from "../annotation/highlighter";
import { useInlineEditor } from "./useInlineEditor";
import { useSharedDocument } from "./useSharedDocument";

/**
 * Why this reaches into functions/lib: the damage these cases are about was
 * invisible to either side alone. A draft is drawn by today's renderer, the
 * live log puts the old page's body back into it when an editor opens it, and
 * only the server's splice then reads the two together. So the server half is
 * the built one (`npm run build` comes before the tests in `verify` and CI).
 */
const require = createRequire(import.meta.url);
const { draftContent } = require("../../../functions/lib/lib/draftcontent.js") as {
  draftContent: (args: Record<string, unknown>) => Promise<{ html: string; markdown: string }>;
};
const { renderMarkdown } = require("../../../functions/lib/lib/markdown/render.js") as { renderMarkdown: (md: string, opts: object) => { html: string; rendererVersion: string } };
const drawnBefore = require("../../../functions/test/fixtures/drawn-before.json") as {
  rendererVersion: string;
  theme: string;
  pages: Record<string, { source: string; html: string }>;
};

beforeAll(() => vi.stubGlobal("crypto", webcrypto));
afterAll(() => vi.unstubAllGlobals());

const wire = vi.hoisted(() => ({ log: null as unknown as UpdateLog, save: null as unknown as (html: string) => Promise<void> }));
vi.mock("../crdt/rtdb", () => ({ rtdbLog: () => wire.log }));
vi.mock("../edit", () => ({
  StaleVersionError: class extends Error {},
  saveDraft: async (_docId: string, _base: string, html: string) => {
    await wire.save(html);
    return {};
  },
}));

/** A live log every editor of one epoch reads and writes. */
function liveLog(): UpdateLog {
  const entries = new Map<string, string>();
  const listeners = new Set<(key: string, payload: string) => void>();
  let n = 0;
  const deliver = (key: string, payload: string) => { entries.set(key, payload); for (const l of [...listeners]) l(key, payload); };
  return {
    ready: async () => {},
    subscribe(receive) { for (const [k, v] of entries) receive(k, v); listeners.add(receive); return () => listeners.delete(receive); },
    async append(payload) { const key = `entry-${n++}`; deliver(key, payload); return key; },
    async remove(keys) { for (const key of keys) entries.delete(key); },
    async initialize(payload) { if (!entries.has("_seed")) deliver("_seed", payload); return entries.get("_seed")!; },
  };
}

/** The deployment: a published version, its draft, and the page a browser is served for editing. */
let version: { source: string; html: string; rendererVersion: string; n: number };
let draft: { markdown: string; html: string } | null;

beforeEach(() => {
  draft = null;
  wire.log = liveLog();
  wire.save = async (html) => {
    draft = await draftContent({
      version: { versionId: `v${version.n}`, format: "markdown", entry: "index.html", sourceEntry: "index.md", record: { rendererVersion: version.rendererVersion } },
      docId: "d1",
      html,
      title: "Plan",
      read: async () => version.source,
      readEnds: async () => null,
    });
  };
});

function published(name: string): void {
  const page = drawnBefore.pages[name];
  version = {
    source: page.source,
    html: page.html.replace("{theme}", () => `<style id="bshd-md-theme">\n${drawnBefore.theme}\n</style>`),
    rendererVersion: drawnBefore.rendererVersion,
    n: 1,
  };
}

function publishDraft(): void {
  const { html, rendererVersion } = renderMarkdown(draft!.markdown, { title: "Plan" });
  version = { source: draft!.markdown, html, rendererVersion, n: version.n + 1 };
  draft = null;
  // A publish retires the log's epoch, so the next editor seeds a new one.
  wire.log = liveLog();
}

const open: Array<{ unmount: () => void }> = [];
afterEach(() => { for (const v of open.splice(0)) v.unmount(); });

/** Somebody opens the editor on what is served now: the draft if there is one. */
async function join() {
  const doc = new DOMParser().parseFromString(draft?.html ?? version.html, "text/html");
  const mode = { kind: "editing" as const, baseVersion: `v${version.n}` };
  const assets = { current: captureAssetTags(doc) };
  const view = renderHook(() => {
    const shared = useSharedDocument({ mode, doc, epoch: 1, docId: "d1", enabled: true });
    const editor = useInlineEditor({
      mode, doc, epoch: 1, docId: "d1", ready: shared.bound, causalStamp: shared.causalStamp, flushShared: shared.flush,
      authoredAssets: assets, onStale: () => {}, sharedBound: shared.bound, markdown: true,
    });
    return { shared, editor };
  });
  const handle = { unmount: () => view.unmount() };
  open.push(handle);
  await waitFor(() => expect(view.result.current.shared.state).toBe("shared"));
  return {
    doc,
    /** Replace words in the one text node that holds them, as typing does. */
    async type(from: string, to: string) {
      await act(async () => {
        const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode()) && !(node as Text).data.includes(from)) /* keep looking */;
        if (!node) throw new Error(`"${from}" is not on the page`);
        (node as Text).data = (node as Text).data.replace(from, to);
        doc.dispatchEvent(new Event("input", { bubbles: true }));
      });
    },
    /** Type a paragraph of its own at the foot of the page. */
    async addParagraph(text: string) {
      await act(async () => {
        const p = doc.createElement("p");
        p.textContent = text;
        doc.querySelector("main")!.append(p);
        doc.dispatchEvent(new Event("input", { bubbles: true }));
      });
    },
    /** Send what was typed to the live log alone. */
    async share() { await act(async () => { await view.result.current.shared.flush(); }); },
    async save() { await act(async () => { expect(await view.result.current.editor.flushNow()).toBe(true); }); },
    leave() { open.splice(open.indexOf(handle), 1); view.unmount(); },
  };
}

const PAGES = ["yaml", "toml", "toml-tight", "toml-tight-notes", "same-twice", "alerts", "footnotes", "alerts-and-yaml", "everything", "notes-shown-bare", "marker-real-and-literal", "markup-of-ours"];
const swap = (s: string, ...pairs: Array<[string, string]>) => pairs.reduce((out, [a, b]) => out.replace(a, b), s);

const first: [string, string] = ["Some words here.", "Other words here."];
const second: [string, string] = ["words here.", "words there."];

for (const name of PAGES) {
  it(`${name}: edit, Done, reopen, edit changes the two words and no more`, async () => {
    published(name);
    const { source } = version;
    const one = await join();
    await one.type(...first);
    await one.save();
    expect(draft!.markdown).toBe(swap(source, first));
    one.leave();
    // The draft is drawn by today's renderer, and the log puts the old body back into it.
    const two = await join();
    await two.type(...second);
    await two.save();
    expect(draft!.markdown).toBe(swap(source, first, second));
  });

  it(`${name}: a reload mid-session, with words in the log that no save has sent, keeps the file`, async () => {
    published(name);
    const { source } = version;
    const one = await join();
    await one.type(...first);
    await one.save();
    await one.type(...second);
    await one.share();
    // The tab goes with its last save unsent: the draft is behind the log.
    const save = wire.save;
    wire.save = async () => { throw new Error("the tab is gone"); };
    one.leave();
    wire.save = save;
    expect(draft!.markdown).toBe(swap(source, first));
    const again = await join();
    expect(again.doc.body.textContent).toContain("Other words there.");
    await again.save();
    expect(draft!.markdown).toBe(swap(source, first, second));
  });

  it(`${name}: a second person joining mid-session saves the same file`, async () => {
    published(name);
    const { source } = version;
    const one = await join();
    await one.type(...first);
    await one.save();
    const two = await join();
    await two.type(...second);
    await two.save();
    expect(draft!.markdown).toBe(swap(source, first, second));
    await one.save();
    expect(draft!.markdown).toBe(swap(source, first, second));
  });

  it(`${name}: publish, then edit again, changes only those words`, async () => {
    published(name);
    const { source } = version;
    const one = await join();
    await one.type(...first);
    await one.save();
    one.leave();
    publishDraft();
    const two = await join();
    await two.save();
    expect(draft!.markdown).toBe(swap(source, first));
    await two.type(...second);
    await two.save();
    expect(draft!.markdown).toBe(swap(source, first, second));
    two.leave();
    const three = await join();
    await three.save();
    expect(draft!.markdown).toBe(swap(source, first, second));
  });
}

it("a footnote the old page hides, typed again at its foot, is the note over three sessions, and the front matter stays out of the page", async () => {
  published("everything");
  const { source } = version;
  const cited: [string, string] = ["Some words here.", "Some words here[^1]."];
  const one = await join();
  await one.type(...cited);
  await one.addParagraph("[^src]: https://example.com/a_b");
  await one.addParagraph("[^1]: Source.");
  await one.save();
  const saved = draft!.markdown;
  // The note typed stands where it was typed, and the one the page never showed is gone.
  const want = `${swap(source, cited, ["[^1]: Source.\n[^src]: https://example.com/a_b\n", ""])}[^src]: https://example.com/a\\_b\n\n[^1]: Source.\n`;
  expect(saved).toBe(want);
  one.leave();
  for (let session = 2; session <= 3; session++) {
    const again = await join();
    await again.save();
    expect(draft!.markdown).toBe(saved);
    again.leave();
  }
});

it("a log whose body today's renderer drew, over a version the old one did, is read as today's", async () => {
  published("toml-tight-notes");
  const { source } = version;
  // An agent's draft, drawn by today's renderer, is there before anybody opens the editor.
  draft = { markdown: source, html: renderMarkdown(source, { title: "Plan" }).html };
  const one = await join();
  await one.type("Mind the gap.", "Mind the step.");
  await one.save();
  expect(draft!.markdown).toBe(source.replace("Mind the gap.", "Mind the step."));
  one.leave();
  const two = await join();
  await two.type("[^1]: Source", "[^1]: Origin");
  await two.save();
  expect(draft!.markdown).toBe(swap(source, ["Mind the gap.", "Mind the step."], ["[^1]: Source", "[^1]: Origin"]));
});
